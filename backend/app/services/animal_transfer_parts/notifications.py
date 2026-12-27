"""Serialización de decisiones y notificaciones best-effort (push y SSE)."""

from __future__ import annotations

import logging
from typing import Any

from app.models.animal_transfers import (
    AnimalTransfer,
    AnimalTransferClaim,
    TransferClaimStatus,
)

logger = logging.getLogger("app.services.animal_transfer_service")


def serialize_decision(
    claim: AnimalTransferClaim, transfer: AnimalTransfer
) -> dict[str, Any]:
    """Serializa el resultado de aceptar o rechazar una reclamación."""
    return {
        "registration_status": "TRANSFER_ACCEPTED"
        if claim.status == TransferClaimStatus.ACCEPTED
        else "TRANSFER_REJECTED",
        "claim": claim.to_notification_dict(),
        "animal_id": transfer.animal_id,
        "history_shared": claim.status == TransferClaimStatus.ACCEPTED,
    }


def notify_claim(transfer: AnimalTransfer, claim: AnimalTransferClaim) -> None:
    """Envía notificación push/SSE al vendedor sin interrumpir la transacción."""
    try:
        from app.services.push_notification_service import PushNotificationService

        dest_name = (
            claim.destination_finca.name if claim.destination_finca else "destino"
        )
        PushNotificationService.send_to_user(
            transfer.seller_user_id,
            "Solicitud de historial de animal",
            f"La finca {dest_name} solicita registrar el animal {claim.submitted_record}. Decide si compartes su historial.",
            data={
                "type": "animal_transfer_request",
                "claim_id": claim.id,
                "url": "/alerts",
            },
            tag=f"animal-transfer-claim-{claim.id}",
        )
    except Exception:
        logger.warning("No se pudo enviar push de solicitud de animal", exc_info=True)
    try:
        from app.services.event_service import EventService

        EventService.emit_to_user(
            transfer.seller_user_id,
            "animal_transfer_request",
            {"claim_id": claim.id, "animal_id": transfer.animal_id},
        )
    except Exception:
        logger.debug("No se pudo emitir SSE de solicitud de animal", exc_info=True)


def notify_decision(claim: AnimalTransferClaim, approved: bool) -> None:
    """Notifica al solicitante la decisión del propietario original."""
    try:
        from app.services.push_notification_service import PushNotificationService

        PushNotificationService.send_to_user(
            claim.claimant_user_id,
            "Transferencia de animal actualizada",
            "El propietario original aprobó la transferencia y compartió el historial."
            if approved
            else "El propietario original rechazó la solicitud de transferencia.",
            data={
                "type": "animal_transfer_decision",
                "claim_id": claim.id,
                "url": "/admin/animals",
            },
            tag=f"animal-transfer-decision-{claim.id}",
        )
    except Exception:
        logger.warning(
            "No se pudo enviar push de decisión de transferencia", exc_info=True
        )
    try:
        from app.services.event_service import EventService

        EventService.emit_to_user(
            claim.claimant_user_id,
            "animal_transfer_decision",
            {
                "claim_id": claim.id,
                "animal_id": claim.transfer.animal_id if claim.transfer else None,
                "approved": approved,
            },
        )
    except Exception:
        logger.debug(
            "No se pudo emitir SSE de decisión de transferencia", exc_info=True
        )
