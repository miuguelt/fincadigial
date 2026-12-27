"""Decisión de reclamaciones, bandeja pendiente e historial portable de ganado."""

from __future__ import annotations

from datetime import UTC, date, datetime
import logging
from typing import Any

from sqlalchemy import or_

from app import db
from app.models.animals import Animals, AnimalStatus
from app.models.animal_movements import AnimalMovement, MovementType
from app.models.animal_transfers import (
    AnimalTransfer,
    AnimalTransferClaim,
    TransferClaimStatus,
    TransferStatus,
)
from app.models.finca import Finca
from app.models.user_finca import UserFinca
from app.services.animal_transfer_parts.common import (
    OWNER_ROLES,
    AnimalTransferError,
    assert_owner_or_admin,
    get_membership,
    invalidate_animal_cache,
)
from app.services.animal_transfer_parts.notifications import (
    notify_decision,
    serialize_decision,
)

logger = logging.getLogger("app.services.animal_transfer_service")


def decide_claim(
    *, claim_id: int, user_id: int, approve: bool, note: str | None = None
) -> dict[str, Any]:
    """El propietario acepta o rechaza; aprobar siempre comparte el historial."""
    claim = (
        db.session.query(AnimalTransferClaim)
        .filter(AnimalTransferClaim.id == claim_id)
        .with_for_update()
        .first()
    )
    if not claim:
        raise AnimalTransferError(
            "Solicitud de transferencia no encontrada", 404, "CLAIM_NOT_FOUND"
        )
    transfer = (
        db.session.query(AnimalTransfer)
        .filter(AnimalTransfer.id == claim.transfer_id)
        .with_for_update()
        .first()
    )
    if not transfer:
        raise AnimalTransferError(
            "Transferencia no encontrada", 404, "TRANSFER_NOT_FOUND"
        )
    assert_owner_or_admin(user_id, transfer)

    if claim.status != TransferClaimStatus.PENDING:
        return serialize_decision(claim, transfer)
    if transfer.status != TransferStatus.OPEN or not transfer.is_open():
        if transfer.status == TransferStatus.OPEN:
            transfer.status = TransferStatus.EXPIRED
        claim.status = TransferClaimStatus.REJECTED
        claim.decided_by = user_id
        claim.decided_at = datetime.now(UTC)
        claim.decision_note = "La solicitud expiró antes de ser decidida"
        db.session.commit()
        notify_decision(claim, approved=False)
        return serialize_decision(claim, transfer)

    if not approve:
        claim.status = TransferClaimStatus.REJECTED
        claim.decided_by = user_id
        claim.decided_at = datetime.now(UTC)
        claim.decision_note = (
            note or "Solicitud rechazada por el propietario original"
        )[:500]
        db.session.commit()
        notify_decision(claim, approved=False)
        return serialize_decision(claim, transfer)

    animal = (
        db.session.query(Animals)
        .filter(Animals.id == transfer.animal_id)
        .with_for_update()
        .first()
    )
    destination = db.session.get(Finca, claim.destination_finca_id)
    if (
        not animal
        or animal.status != AnimalStatus.Vendido
        or animal.finca_id != transfer.origin_finca_id
    ):
        raise AnimalTransferError(
            "El animal ya no está disponible para transferir",
            409,
            "ANIMAL_TRANSFER_CONFLICT",
        )
    if not destination or not destination.is_active:
        raise AnimalTransferError(
            "La finca destino no está activa", 409, "INVALID_DESTINATION"
        )
    if Animals.query.filter(
        Animals.finca_id == destination.id,
        Animals.record == claim.submitted_record,
        Animals.id != animal.id,
    ).first():
        raise AnimalTransferError(
            "El registro ya existe en la finca destino",
            409,
            "DESTINATION_RECORD_CONFLICT",
        )

    old_finca_id = animal.finca_id
    animal.finca_id = destination.id
    animal.record = claim.submitted_record
    animal.status = AnimalStatus.Vivo
    animal.entry_date = date.today()
    animal.purchase_date = date.today()
    db.session.add(animal)

    AnimalMovement.create(
        commit=False,
        animal_id=animal.id,
        finca_origen_id=old_finca_id,
        finca_destino_id=destination.id,
        tipo_movimiento=MovementType.Traslado_Interno,
        fecha_movimiento=date.today(),
        notes="Transferencia aceptada por el propietario original; historial compartido",
    )
    claim.status = TransferClaimStatus.ACCEPTED
    claim.decided_by = user_id
    claim.decided_at = datetime.now(UTC)
    claim.decision_note = (
        note or "Transferencia aprobada y historial compartido"
    )[:500]
    transfer.status = TransferStatus.ACCEPTED
    transfer.destination_finca_id = destination.id
    transfer.accepted_at = datetime.now(UTC)
    transfer.accepted_by = user_id
    db.session.commit()
    invalidate_animal_cache()

    try:
        from app.models.livestock_summary import LivestockSummary

        LivestockSummary.get_for_finca(old_finca_id).recalculate()
        LivestockSummary.get_for_finca(destination.id).recalculate()
        db.session.commit()
    except Exception:
        logger.exception("No se pudo recalcular resumen tras aceptar transferencia")
    notify_decision(claim, approved=True)
    return serialize_decision(claim, transfer)


def claims_for_user(user_id: int) -> list[dict[str, Any]]:
    """Solicitudes que puede decidir el vendedor o propietario del origen."""
    memberships = UserFinca.query.filter_by(user_id=user_id, is_active=True).all()
    owner_fincas = [
        m.finca_id
        for m in memberships
        if getattr(m.role, "value", m.role) in OWNER_ROLES
    ]
    query = AnimalTransferClaim.query.join(AnimalTransfer).filter(
        AnimalTransferClaim.status == TransferClaimStatus.PENDING,
        or_(
            AnimalTransfer.seller_user_id == user_id,
            AnimalTransfer.origin_finca_id.in_(owner_fincas or [-1]),
        ),
    )
    return [
        claim.to_notification_dict()
        for claim in query.order_by(AnimalTransferClaim.created_at.desc()).all()
    ]


def portable_history(
    *, animal_id: int, user_id: int, finca_id: int, limit: int = 100
) -> dict[str, Any]:
    """Historial seguro visible al tenedor actual del animal."""
    get_membership(user_id, finca_id)
    animal = db.session.get(Animals, animal_id)
    if not animal or animal.finca_id != finca_id:
        raise AnimalTransferError(
            "Animal no encontrado en la finca activa", 404, "ANIMAL_NOT_FOUND"
        )
    limit = max(1, min(int(limit or 100), 250))
    from app.models.animal_health_history import AnimalHealthHistory

    health = (
        AnimalHealthHistory.query.filter_by(animal_id=animal_id)
        .order_by(AnimalHealthHistory.event_date.desc(), AnimalHealthHistory.id.desc())
        .limit(limit)
        .all()
    )
    movements = (
        AnimalMovement.query.filter_by(animal_id=animal_id)
        .order_by(AnimalMovement.fecha_movimiento.desc(), AnimalMovement.id.desc())
        .limit(limit)
        .all()
    )
    return {
        "animal_id": animal_id,
        "record": animal.record,
        "history_shared": True,
        "health_events": [
            {
                "id": item.id,
                "event_type": getattr(item.event_type, "value", item.event_type),
                "event_date": item.event_date.isoformat() if item.event_date else None,
                "weight": item.weight,
                "height": item.height,
                "temperature": item.temperature,
                "health_status": item.health_status,
                "description": item.description,
                "finca_id": item.finca_id,
            }
            for item in health
        ],
        "movements": [
            {
                "id": item.id,
                "type": getattr(item.tipo_movimiento, "value", item.tipo_movimiento),
                "date": item.fecha_movimiento.isoformat()
                if item.fecha_movimiento
                else None,
                "origin_finca_id": item.finca_origen_id,
                "destination_finca_id": item.finca_destino_id,
                "destination_name": item.finca_destino.name
                if item.finca_destino
                else item.finca_destino_externa,
                "official_guide": item.guia_movilizacion,
            }
            for item in movements
        ],
    }
