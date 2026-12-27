"""Submódulos cohesivos de datos semilla y rutinas idempotentes para catálogos."""

from app.services.catalog_init_parts.food_types_data import (
    FOOD_TYPES_DATA,
    NUTRITION_REFS,
)
from app.services.catalog_init_parts.routes_and_diseases_data import (
    DISEASES_DATA,
    ROUTES_DATA,
)
from app.services.catalog_init_parts.seeding import (
    seed_diseases,
    seed_food_types_and_nutrition,
    seed_medications,
    seed_routes,
    seed_vaccines,
)
from app.services.catalog_init_parts.vaccines_and_meds_data import (
    build_medications_data,
    build_vaccines_data,
)

__all__ = [
    "DISEASES_DATA",
    "FOOD_TYPES_DATA",
    "NUTRITION_REFS",
    "ROUTES_DATA",
    "build_medications_data",
    "build_vaccines_data",
    "seed_diseases",
    "seed_food_types_and_nutrition",
    "seed_medications",
    "seed_routes",
    "seed_vaccines",
]
