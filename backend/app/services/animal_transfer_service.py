"""Casos de uso seguros para venta, reclamación y continuidad del historial (fachada).

La implementación cohesiva reside en ``app.services.animal_transfer_parts``; este
módulo preserva 100 % las clases, métodos, firmas y exports públicos.
"""

from __future__ import annotations

from datetime import date
from typing import Any

from app.models.animals import Animals, Sex
from app.models.animal_transfers import (
    AnimalIdentity,
    AnimalIdentityStatus,
    AnimalTransfer,
    AnimalTransferClaim,
)
from app.services.animal_transfer_parts.common import (
    MANAGER_ROLES,
    OWNER_ROLES,
    AnimalTransferError,
    as_date as _as_date,
    as_int as _as_int,
    assert_manager,
    assert_owner_or_admin,
    claim_matches_animal,
    ensure_identity,
    find_open_transfer,
    get_membership,
    invalidate_animal_cache,
    sex_value as _sex_value,
)
from app.services.animal_transfer_parts.decision_and_history import (
    claims_for_user,
    decide_claim,
    portable_history,
)
from app.services.animal_transfer_parts.notifications import (
    notify_claim,
    notify_decision,
    serialize_decision,
)
from app.services.animal_transfer_parts.registration_ops import register_or_claim
from app.services.animal_transfer_parts.sale_ops import mark_sold


class AnimalTransferService:
    """Servicio transaccional; ningún método cambia de finca fuera de aquí."""

    @staticmethod
    def _invalidate_animal_cache() -> None:
        invalidate_animal_cache()

    @staticmethod
    def ensure_identity(
        animal: Animals,
        *,
        origin_type: str = "LOCAL",
        due_at: date | None = None,
        status: AnimalIdentityStatus = AnimalIdentityStatus.PROVISIONAL,
    ) -> AnimalIdentity:
        return ensure_identity(
            animal, origin_type=origin_type, due_at=due_at, status=status
        )

    @staticmethod
    def _membership(user_id: int, finca_id: int):
        return get_membership(user_id, finca_id)

    @classmethod
    def _assert_manager(cls, user_id: int, finca_id: int):
        return assert_manager(user_id, finca_id)

    @classmethod
    def _assert_owner_or_admin(cls, user_id: int, transfer: AnimalTransfer):
        return assert_owner_or_admin(user_id, transfer)

    @staticmethod
    def _open_transfer(animal_id: int) -> AnimalTransfer | None:
        return find_open_transfer(animal_id)

    @classmethod
    def mark_sold(
        cls,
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
        return mark_sold(
            animal_id=animal_id,
            finca_id=finca_id,
            user_id=user_id,
            sale_date=sale_date,
            buyer_name=buyer_name,
            destination_finca_id=destination_finca_id,
            notes=notes,
            expires_days=expires_days,
        )

    @classmethod
    def register_or_claim(
        cls, *, user_id: int, finca_id: int, data: dict[str, Any]
    ) -> dict[str, Any]:
        """Registra un animal nuevo o crea una solicitud sobre una venta abierta."""
        return register_or_claim(user_id=user_id, finca_id=finca_id, data=data)

    @staticmethod
    def _claim_matches_animal(
        animal: Animals,
        *,
        birth_date: date,
        sex: Sex,
        breeds_id: int,
        nfc_uid: Any = None,
        lf_tag_code: Any = None,
    ) -> bool:
        return claim_matches_animal(
            animal,
            birth_date=birth_date,
            sex=sex,
            breeds_id=breeds_id,
            nfc_uid=nfc_uid,
            lf_tag_code=lf_tag_code,
        )

    @classmethod
    def decide_claim(
        cls, *, claim_id: int, user_id: int, approve: bool, note: str | None = None
    ) -> dict[str, Any]:
        """El propietario acepta/rechaza; aprobar siempre comparte el historial."""
        return decide_claim(
            claim_id=claim_id, user_id=user_id, approve=approve, note=note
        )

    @staticmethod
    def _serialize_decision(
        claim: AnimalTransferClaim, transfer: AnimalTransfer
    ) -> dict[str, Any]:
        return serialize_decision(claim, transfer)

    @classmethod
    def _notify_claim(cls, transfer: AnimalTransfer, claim: AnimalTransferClaim):
        return notify_claim(transfer, claim)

    @classmethod
    def _notify_decision(cls, claim: AnimalTransferClaim, approved: bool):
        return notify_decision(claim, approved)

    @staticmethod
    def claims_for_user(user_id: int) -> list[dict[str, Any]]:
        """Solicitudes que puede decidir el vendedor/propietario del origen."""
        return claims_for_user(user_id)

    @staticmethod
    def portable_history(
        *, animal_id: int, user_id: int, finca_id: int, limit: int = 100
    ) -> dict[str, Any]:
        """Historial seguro visible al tenedor actual del animal."""
        return portable_history(
            animal_id=animal_id, user_id=user_id, finca_id=finca_id, limit=limit
        )


__all__ = [
    "AnimalTransferError",
    "AnimalTransferService",
    "MANAGER_ROLES",
    "OWNER_ROLES",
    "_as_date",
    "_as_int",
    "_sex_value",
]
