"""Pruebas de contrato e idempotencia para la fachada ``catalog_initializer``."""

import inspect

from app.models import FarmType, Finca
from app.models.diseases import Diseases
from app.models.foodTypes import FoodTypes
from app.models.medications import Medications
from app.models.route_administration import RouteAdministration
from app.models.vaccines import Vaccines
from app.services import catalog_initializer
from app.services.catalog_init_parts import (
    DISEASES_DATA,
    FOOD_TYPES_DATA,
    NUTRITION_REFS,
    ROUTES_DATA,
)


def test_catalog_initializer_signature_and_data_integrity():
    sig = inspect.signature(catalog_initializer.seed_catalogs_for_finca)
    assert list(sig.parameters.keys()) == ["finca_id", "force"]
    assert sig.parameters["force"].default is False

    assert len(ROUTES_DATA) == 10
    assert len(DISEASES_DATA) == 26
    assert len(FOOD_TYPES_DATA) == 14
    assert {item["food_type"] for item in FOOD_TYPES_DATA} == set(NUTRITION_REFS.keys())


def test_seed_catalogs_is_idempotent_and_isolated_per_finca(app, db_session):
    with app.app_context():
        finca = Finca.create(name="Finca Catálogo", type=FarmType.Tradicional, is_active=True)
        catalog_initializer.seed_catalogs_for_finca(finca.id, force=True)

        counts_first = {
            "routes": RouteAdministration.query.filter_by(finca_id=finca.id).count(),
            "diseases": Diseases.query.filter_by(finca_id=finca.id).count(),
            "vaccines": Vaccines.query.filter_by(finca_id=finca.id).count(),
            "meds": Medications.query.filter_by(finca_id=finca.id).count(),
            "foods": FoodTypes.query.filter_by(finca_id=finca.id).count(),
        }
        assert counts_first == {
            "routes": 10,
            "diseases": 26,
            "vaccines": 10,
            "meds": 23,
            "foods": 14,
        }

        # Ejecutar con force=True una segunda vez no debe duplicar ningún registro ni TDN
        catalog_initializer.seed_catalogs_for_finca(finca.id, force=True)
        assert RouteAdministration.query.filter_by(finca_id=finca.id).count() == 10
        assert Diseases.query.filter_by(finca_id=finca.id).count() == 26
        assert Vaccines.query.filter_by(finca_id=finca.id).count() == 10
        assert Medications.query.filter_by(finca_id=finca.id).count() == 23
        assert FoodTypes.query.filter_by(finca_id=finca.id).count() == 14

        for row in FoodTypes.query.filter_by(finca_id=finca.id).all():
            assert row.gauges.count("TDN:") == 1
