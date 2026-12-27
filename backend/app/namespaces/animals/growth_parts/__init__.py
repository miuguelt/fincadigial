"""Submódulos cohesivos para el namespace de curvas de crecimiento."""

from app.namespaces.animals.growth_parts.calculations import (
    _build_animal_growth,
    _expected_weight,
    _expected_weight_generic,
    _get_generic_ref_points,
    _get_growth_stage,
    _linear_trend,
)
from app.namespaces.animals.growth_parts.resources_bcs import AnimalBCS, HerdBCS
from app.namespaces.animals.growth_parts.resources_curves import (
    AnimalGrowthCurve,
    GrowthAlerts,
    GrowthProjection,
    GrowthSummary,
)
from app.namespaces.animals.growth_parts.resources_standards import (
    BreedStandardsList,
    SeasonalAdjustmentsList,
)

__all__ = [
    "AnimalBCS",
    "AnimalGrowthCurve",
    "BreedStandardsList",
    "GrowthAlerts",
    "GrowthProjection",
    "GrowthSummary",
    "HerdBCS",
    "SeasonalAdjustmentsList",
    "_build_animal_growth",
    "_expected_weight",
    "_expected_weight_generic",
    "_get_generic_ref_points",
    "_get_growth_stage",
    "_linear_trend",
]
