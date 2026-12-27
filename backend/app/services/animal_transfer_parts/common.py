"""Constantes, excepciones, validaciones y permisos para transferencias de ganado."""

from __future__ import annotations

from datetime import UTC, date, datetime
import logging
from typing import Any

from app import db
from app.models.animals import Animals, Sex
from app.models.animal_transfers import (
    AnimalIdentity,
    AnimalIdentityStatus,
    AnimalTransfer,
    TransferStatus,
    normalize_identity_value,
)
from app.models.user import User
from app.models.user_finca import UserFinca

logger = logging.getLogger("app.services.animal_transfer_service")

MANAGER_ROLES = {"Administrador", "Propietario", "Capataz"}
OWNER_ROLES = {"Administrador", "Propietario"}


class AnimalTransferError(Exception):
    """Error controlado en operaciones de venta, reclamación o transferencia."""

    def __init__(self, message: str, status_code: int = 400, code: str = "TRANSFER_ERROR"):
        super().__init__(message)
        self.message = message
        self.status_code = status_code
        self.code = code


def as_int(value: Any) -> int | None:
    try:
        return int(value) if value is not None and value != "" else None
    except (TypeError, ValueError):
        return None


def as_date(value: Any, field: str = "date") -> date:
    if isinstance(value, date) and not isinstance(value, datetime):
        return value
    try:
        return date.fromisoformat(str(value))
    except (TypeError, ValueError):
        raise AnimalTransferError(
            f"{field} debe tener formato YYYY-MM-DD", 422, "INVALID_DATE"
        ) from None


def sex_value(value: Any) -> Sex:
    raw = getattr(value, "value", value)
    try:
        return Sex(raw)
    except (TypeError, ValueError):
        raise AnimalTransferError(
            "El sexo del animal no es válido", 422, "INVALID_SEX"
        ) from None


def invalidate_animal_cache() -> None:
    """Evita que una lista cacheada o un cliente SSE vea el estado previo."""
    try:
        from app.utils.namespace_helpers import _cache_clear

        _cache_clear("Animals")
    except Exception:
        logger.debug("No se pudo invalidar la caché de animales", exc_info=True)


def ensure_identity(
    animal: Animals,
    *,
    origin_type: str = "LOCAL",
    due_at: date | None = None,
    status: AnimalIdentityStatus = AnimalIdentityStatus.PROVISIONAL,
) -> AnimalIdentity:
    """Garantiza una fila de identidad local auditable para el animal."""
    identity = AnimalIdentity.query.filter_by(animal_id=animal.id).first()
    if identity is None:
        identity = AnimalIdentity(
            animal_id=animal.id,
            origin_type=origin_type,
            identification_due_at=due_at,
            status=status,
        )
        db.session.add(identity)
    else:
        if due_at is not None:
            identity.identification_due_at = due_at
        if origin_type:
            identity.origin_type = origin_type
    return identity


def get_membership(user_id: int, finca_id: int):
    """Valida membresía activa (o rol gestor heredado en ``user.finca_id``)."""
    membership = UserFinca.query.filter_by(
        user_id=user_id, finca_id=finca_id, is_active=True
    ).first()
    if membership:
        return membership
    user = db.session.get(User, user_id)
    if (
        user
        and user.finca_id == finca_id
        and getattr(user.role, "value", user.role) in MANAGER_ROLES
    ):
        return user
    raise AnimalTransferError(
        "No tienes acceso a la finca indicada", 403, "FARM_ACCESS_DENIED"
    )


def assert_manager(user_id: int, finca_id: int):
    """Exige rol propietario, administrador o capataz en la finca origen."""
    membership = get_membership(user_id, finca_id)
    role = getattr(getattr(membership, "role", None), "value", getattr(membership, "role", None))
    if role not in MANAGER_ROLES:
        raise AnimalTransferError(
            "Solo un propietario, administrador o capataz puede registrar una venta",
            403,
            "TRANSFER_PERMISSION_DENIED",
        )
    return membership


def assert_owner_or_admin(user_id: int, transfer: AnimalTransfer) -> None:
    """Exige rol propietario o administrador para decidir una reclamación."""
    if transfer.seller_user_id == user_id:
        seller = db.session.get(User, user_id)
        seller_role = getattr(
            getattr(seller, "role", None), "value", getattr(seller, "role", None)
        )
        if seller_role in OWNER_ROLES:
            return
    membership = get_membership(user_id, transfer.origin_finca_id)
    role = getattr(getattr(membership, "role", None), "value", getattr(membership, "role", None))
    if role not in OWNER_ROLES:
        raise AnimalTransferError(
            "No tienes permiso para decidir esta solicitud",
            403,
            "CLAIM_PERMISSION_DENIED",
        )


def find_open_transfer(animal_id: int) -> AnimalTransfer | None:
    """Retorna la transferencia abierta vigente y marca como vencidas las expiradas."""
    transfers = (
        AnimalTransfer.query.filter_by(animal_id=animal_id, status=TransferStatus.OPEN)
        .order_by(AnimalTransfer.id.desc())
        .all()
    )
    for transfer in transfers:
        if transfer.expires_at and datetime.now(UTC) >= transfer.expires_at:
            transfer.status = TransferStatus.EXPIRED
            continue
        return transfer
    return None


def claim_matches_animal(
    animal: Animals,
    *,
    birth_date: date,
    sex: Sex,
    breeds_id: int,
    nfc_uid: Any = None,
    lf_tag_code: Any = None,
) -> bool:
    """Compara los atributos físicos/registrales no mutables del animal."""
    if animal.birth_date != birth_date:
        return False
    if getattr(animal.sex, "value", animal.sex) != sex.value:
        return False
    if int(animal.breeds_id or 0) != int(breeds_id):
        return False
    for field, submitted in (("nfc_uid", nfc_uid), ("lf_tag_code", lf_tag_code)):
        stored = normalize_identity_value(getattr(animal, field, None))
        incoming = normalize_identity_value(submitted)
        if stored and incoming and stored != incoming:
            return False
    return True
