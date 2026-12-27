"""Caso de uso ``mark_sold`` para marcar un animal vendido y emitir código privado."""

from __future__ import annotations

from datetime import UTC, date, datetime, timedelta
from typing import Any

from app import db
from app.models.animals import Animals, AnimalStatus
from app.models.animal_movements import AnimalMovement, MovementType
from app.models.animal_transfers import (
    AnimalIdentity,
    AnimalIdentityStatus,
    AnimalTransfer,
    build_identity_fingerprint,
    generate_transfer_code,
    hash_transfer_code,
)
from app.models.finca import Finca
from app.services.animal_transfer_parts.common import (
    AnimalTransferError,
    as_date,
    as_int,
    assert_manager,
    find_open_transfer,
    invalidate_animal_cache,
)


def mark_sold(
    *,
    animal_id: int,
    finca_id: int,
    user_id: int,
    sale_date: Any = None,
    buyer_name: str | None = None,
    destination_finca_id: int | None = None,
    notes: str | None = None,
    expires_days: int = 30,
) -> dict[str, Any]:
    """Marca vendido en origen y emite un código privado para reclamarlo."""
    assert_manager(user_id, finca_id)
    when = as_date(sale_date or date.today(), "sale_date")
    if when > date.today():
        raise AnimalTransferError(
            "La fecha de venta no puede ser futura", 422, "INVALID_SALE_DATE"
        )
    if destination_finca_id is not None:
        destination_finca_id = as_int(destination_finca_id)
        if destination_finca_id == finca_id:
            raise AnimalTransferError(
                "La finca destino debe ser diferente", 422, "SAME_FARM"
            )
        destination = db.session.get(Finca, destination_finca_id)
        if not destination or not destination.is_active:
            raise AnimalTransferError(
                "La finca destino no existe o está inactiva", 422, "INVALID_DESTINATION"
            )

    animal = (
        db.session.query(Animals)
        .filter(Animals.id == animal_id, Animals.finca_id == finca_id)
        .with_for_update()
        .first()
    )
    if not animal or animal.is_deleted:
        raise AnimalTransferError(
            "Animal no encontrado en la finca activa", 404, "ANIMAL_NOT_FOUND"
        )
    if animal.status != AnimalStatus.Vivo:
        raise AnimalTransferError(
            "Solo se puede vender un animal vivo", 422, "ANIMAL_NOT_SELLABLE"
        )
    identity = AnimalIdentity.query.filter_by(animal_id=animal.id).first()
    if (
        identity
        and identity.status == AnimalIdentityStatus.PROVISIONAL
        and identity.identification_due_at
        and identity.identification_due_at < date.today()
    ):
        raise AnimalTransferError(
            "El animal provisional superó el plazo operativo de identificación",
            423,
            "ANIMAL_IDENTIFICATION_OVERDUE",
        )
    if find_open_transfer(animal.id):
        raise AnimalTransferError(
            "El animal ya tiene una transferencia pendiente",
            409,
            "TRANSFER_ALREADY_OPEN",
        )

    fingerprint = build_identity_fingerprint(
        record=animal.record,
        birth_date=animal.birth_date,
        sex=animal.sex,
        breeds_id=animal.breeds_id,
        nfc_uid=getattr(animal, "nfc_uid", None),
        lf_tag_code=getattr(animal, "lf_tag_code", None),
    )
    claim_code = generate_transfer_code()
    transfer = AnimalTransfer(
        animal_id=animal.id,
        origin_finca_id=finca_id,
        destination_finca_id=destination_finca_id,
        seller_user_id=user_id,
        fingerprint_hash=fingerprint,
        claim_code_hash=hash_transfer_code(claim_code),
        original_record=animal.record,
        sale_date=when,
        buyer_name=(buyer_name or "").strip()[:150] or None,
        notes=(notes or "").strip()[:500] or None,
        expires_at=datetime.now(UTC)
        + timedelta(days=max(1, min(int(expires_days or 30), 90))),
    )

    animal.status = AnimalStatus.Vendido
    animal.sale_date = when
    animal.exit_date = when
    animal.exit_reason = (
        f"Venta registrada{f' a {transfer.buyer_name}' if transfer.buyer_name else ''}"
    )
    db.session.add(animal)
    db.session.add(transfer)

    AnimalMovement.create(
        commit=False,
        animal_id=animal.id,
        finca_origen_id=finca_id,
        finca_destino_id=destination_finca_id,
        tipo_movimiento=MovementType.Traslado_Interno
        if destination_finca_id
        else MovementType.Venta_Traslado_Externo,
        fecha_movimiento=when,
        comprador=transfer.buyer_name,
        notes="Venta pendiente de aceptación de la finca destino",
    )
    db.session.flush()
    transfer._claim_code = claim_code
    db.session.commit()
    invalidate_animal_cache()

    return {
        "registration_status": "SOLD_PENDING_TRANSFER",
        "transfer": transfer.to_dict(include_secret=True),
        "claim_code": claim_code,
        "animal": animal.to_namespace_dict(include_relations=False),
    }
