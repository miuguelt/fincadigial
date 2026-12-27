"""Submódulos cohesivos para la fachada ``animal_transfer_service``."""

from app.services.animal_transfer_parts.common import (
    MANAGER_ROLES,
    OWNER_ROLES,
    AnimalTransferError,
    as_date,
    as_int,
    assert_manager,
    assert_owner_or_admin,
    claim_matches_animal,
    ensure_identity,
    find_open_transfer,
    get_membership,
    invalidate_animal_cache,
    sex_value,
)

__all__ = [
    "AnimalTransferError",
    "MANAGER_ROLES",
    "OWNER_ROLES",
    "as_date",
    "as_int",
    "assert_manager",
    "assert_owner_or_admin",
    "claim_matches_animal",
    "ensure_identity",
    "find_open_transfer",
    "get_membership",
    "invalidate_animal_cache",
    "sex_value",
]
