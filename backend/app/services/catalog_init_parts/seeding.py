"""Rutinas idempotentes de inserción y enriquecimiento nutricional de catálogos."""

from app import db
from app.models.diseases import Diseases
from app.models.foodTypes import FoodTypes
from app.models.medications import Medications
from app.models.route_administration import RouteAdministration
from app.models.vaccines import Vaccines
from app.services.catalog_init_parts.food_types_data import (
    FOOD_TYPES_DATA,
    NUTRITION_REFS,
)
from app.services.catalog_init_parts.routes_and_diseases_data import (
    DISEASES_DATA,
    ROUTES_DATA,
)
from app.services.catalog_init_parts.vaccines_and_meds_data import (
    build_medications_data,
    build_vaccines_data,
)

_REQUIRED_VACCINE_ROUTES = ("Intramuscular", "Subcutánea")
_REQUIRED_MED_ROUTES = (
    "Intramuscular",
    "Subcutánea",
    "Intravenosa",
    "Oral",
    "Tópica",
    "Intramamaria",
)


def seed_routes(finca_id: int) -> dict[str, RouteAdministration]:
    """Inserta rutas de administración faltantes y devuelve el mapa por nombre."""
    for item in ROUTES_DATA:
        if not RouteAdministration.query.filter_by(
            name=item["name"], finca_id=finca_id
        ).first():
            db.session.add(RouteAdministration(**item, finca_id=finca_id))
    db.session.flush()

    return {
        row.name: row
        for row in RouteAdministration.query.filter_by(finca_id=finca_id).all()
    }


def seed_diseases(finca_id: int) -> dict[str, Diseases]:
    """Inserta enfermedades base faltantes y devuelve el mapa por nombre."""
    for item in DISEASES_DATA:
        if not Diseases.query.filter_by(name=item["name"], finca_id=finca_id).first():
            db.session.add(Diseases(**item, finca_id=finca_id))
    db.session.flush()

    return {
        row.name: row
        for row in Diseases.query.filter_by(finca_id=finca_id).all()
    }


def seed_vaccines(
    finca_id: int,
    route_map: dict[str, RouteAdministration],
    disease_map: dict[str, Diseases],
) -> None:
    """Inserta vacunas faltantes cuando existen las rutas requeridas."""
    if not all(route_map.get(name) for name in _REQUIRED_VACCINE_ROUTES):
        return
    for item in build_vaccines_data(route_map, disease_map):
        if (
            item["target_disease_id"] is not None
            and not Vaccines.query.filter_by(
                name=item["name"], finca_id=finca_id
            ).first()
        ):
            db.session.add(Vaccines(**item, finca_id=finca_id))
    db.session.flush()


def seed_medications(
    finca_id: int, route_map: dict[str, RouteAdministration]
) -> None:
    """Inserta medicamentos faltantes cuando existen las rutas requeridas."""
    if not all(route_map.get(name) for name in _REQUIRED_MED_ROUTES):
        return
    for item in build_medications_data(route_map):
        if not Medications.query.filter_by(
            name=item["name"], finca_id=finca_id
        ).first():
            db.session.add(Medications(**item, finca_id=finca_id))
    db.session.flush()


def seed_food_types_and_nutrition(finca_id: int) -> None:
    """Inserta tipos de alimento faltantes y añade referencias MS/TDN de forma idempotente."""
    for item in FOOD_TYPES_DATA:
        if not FoodTypes.query.filter_by(
            food_type=item["food_type"], finca_id=finca_id
        ).first():
            db.session.add(FoodTypes(**item, finca_id=finca_id))
    db.session.flush()

    for item in FOOD_TYPES_DATA:
        name = item["food_type"]
        row = FoodTypes.query.filter_by(food_type=name, finca_id=finca_id).first()
        if not row or "TDN" in (row.gauges or ""):
            continue
        dm, tdn = NUTRITION_REFS.get(name, (0, 0))
        row.gauges = f"{row.gauges}. Materia seca: {dm}%. TDN: {tdn}%."
    db.session.flush()
