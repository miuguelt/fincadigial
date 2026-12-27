"""Pruebas de contrato de la fachada ``animal_transfer_service`` y sus submódulos."""

from datetime import date
import inspect

import pytest

from app.models.animals import Sex
from app.services import animal_transfer_service
from app.services.animal_transfer_service import (
    AnimalTransferError,
    AnimalTransferService,
    MANAGER_ROLES,
    OWNER_ROLES,
    _as_date,
    _as_int,
    _sex_value,
)


def test_animal_transfer_facade_exports_and_signatures():
    assert MANAGER_ROLES == {"Administrador", "Propietario", "Capataz"}
    assert OWNER_ROLES == {"Administrador", "Propietario"}
    for attr in (
        "_invalidate_animal_cache",
        "ensure_identity",
        "_membership",
        "_assert_manager",
        "_assert_owner_or_admin",
        "_open_transfer",
        "mark_sold",
        "register_or_claim",
        "_claim_matches_animal",
        "decide_claim",
        "_serialize_decision",
        "_notify_claim",
        "_notify_decision",
        "claims_for_user",
        "portable_history",
    ):
        assert hasattr(AnimalTransferService, attr), f"Falta método {attr}"

    sig_sold = inspect.signature(AnimalTransferService.mark_sold)
    assert {"animal_id", "finca_id", "user_id", "sale_date", "buyer_name"}.issubset(
        sig_sold.parameters
    )
    assert hasattr(animal_transfer_service, "AnimalTransferError")


def test_animal_transfer_coercion_helpers():
    assert _as_int("12") == 12
    assert _as_int("") is None
    assert _as_int("no-num") is None

    assert _as_date("2026-03-10") == date(2026, 3, 10)
    with pytest.raises(AnimalTransferError) as exc_date:
        _as_date("fecha-mala", "sale_date")
    assert exc_date.value.code == "INVALID_DATE"

    assert _sex_value(Sex.Hembra) == Sex.Hembra
    assert _sex_value("Macho") == Sex.Macho
    with pytest.raises(AnimalTransferError) as exc_sex:
        _sex_value("Desconocido")
    assert exc_sex.value.code == "INVALID_SEX"
