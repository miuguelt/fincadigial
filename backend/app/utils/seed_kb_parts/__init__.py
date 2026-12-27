"""Submódulos cohesivos para el seed de la Base de Conocimiento."""

from app.utils.seed_kb_parts.calendar_data import CALENDAR_EVENTS
from app.utils.seed_kb_parts.persistence import (
    _cal,
    _purge_reglas_de,
    _rec,
    _regla,
    apply_calendar_seed,
    apply_recommendations_seed,
)
from app.utils.seed_kb_parts.recommendations_care import (
    GENETICS_SPECS,
    HEALTH_SPECS,
    MANAGEMENT_SPECS,
    WELFARE_SPECS,
)
from app.utils.seed_kb_parts.recommendations_prod import (
    NUTRITION_SPECS,
    REPRODUCTION_AND_PROD_SPECS,
)

RECOMMENDATION_SPECS = (
    *REPRODUCTION_AND_PROD_SPECS,
    *NUTRITION_SPECS,
    *MANAGEMENT_SPECS,
    *HEALTH_SPECS,
    *GENETICS_SPECS,
    *WELFARE_SPECS,
)

__all__ = [
    "CALENDAR_EVENTS",
    "RECOMMENDATION_SPECS",
    "_cal",
    "_purge_reglas_de",
    "_rec",
    "_regla",
    "apply_calendar_seed",
    "apply_recommendations_seed",
]
