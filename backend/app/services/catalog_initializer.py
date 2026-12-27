"""Inicializador de catálogos ganaderos por finca (fachada compacta).

Los datos semilla y rutinas idempotentes residen en
``app.services.catalog_init_parts``; este módulo preserva exactamente la firma
y comportamiento de ``seed_catalogs_for_finca``.
"""

import logging

from app import db
from app.models.foodTypes import FoodTypes
from app.models.route_administration import RouteAdministration
from app.services.catalog_init_parts import (
    seed_diseases,
    seed_food_types_and_nutrition,
    seed_medications,
    seed_routes,
    seed_vaccines,
)

logger = logging.getLogger(__name__)


def seed_catalogs_for_finca(finca_id: int, force: bool = False):
    """Puebla los catálogos base (rutas, enfermedades, vacunas, medicamentos y forrajes).

    Operación idempotente por finca; usa ``force=True`` para verificar o
    completar entradas faltantes aunque ya existan alimentos y rutas.
    """
    if not force:
        has_food = FoodTypes.query.filter_by(finca_id=finca_id).first() is not None
        has_routes = (
            RouteAdministration.query.filter_by(finca_id=finca_id).first() is not None
        )
        if has_food and has_routes:
            logger.debug(f"Catálogos ya poblados para finca {finca_id}, omitiendo.")
            return

    logger.info(f"Poblando catálogos exhaustivos para la finca ID: {finca_id}...")

    route_map = seed_routes(finca_id)
    disease_map = seed_diseases(finca_id)
    seed_vaccines(finca_id, route_map, disease_map)
    seed_medications(finca_id, route_map)
    seed_food_types_and_nutrition(finca_id)

    try:
        db.session.commit()
        logger.info(
            f"✨ Catálogos exhaustivos poblados exitosamente para la finca {finca_id}."
        )
    except Exception as exc:
        logger.error(f"Error al poblar catálogos para finca {finca_id}: {exc}")
        db.session.rollback()


__all__ = ["seed_catalogs_for_finca"]
