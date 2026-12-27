"""Fachada y registro de rutas para curvas de crecimiento (``growth_ns``).

La lógica determinista de cálculos y los recursos por dominio residen en
``app.namespaces.animals.growth_parts`` preservando rutas, fórmulas de ADG,
aislamiento multi-tenant y símbolos públicos históricos.
"""

from __future__ import annotations

from flask_restx import Namespace

from app.namespaces.animals.growth_parts import (
    AnimalBCS,
    AnimalGrowthCurve,
    BreedStandardsList,
    GrowthAlerts,
    GrowthProjection,
    GrowthSummary,
    HerdBCS,
    SeasonalAdjustmentsList,
    _build_animal_growth,
    _expected_weight,
    _expected_weight_generic,
    _get_generic_ref_points,
    _get_growth_stage,
    _linear_trend,
)

growth_ns = Namespace(
    "growth", description="📈 Curvas de crecimiento y análisis de peso/talla"
)

growth_ns.add_resource(AnimalGrowthCurve, "/animal/<int:animal_id>")
growth_ns.add_resource(GrowthSummary, "/summary")
growth_ns.add_resource(GrowthAlerts, "/alerts")
growth_ns.add_resource(GrowthProjection, "/projection/<int:animal_id>")
growth_ns.add_resource(AnimalBCS, "/bcs/<int:animal_id>")
growth_ns.add_resource(HerdBCS, "/bcs")
growth_ns.add_resource(BreedStandardsList, "/breed-standards")
growth_ns.add_resource(SeasonalAdjustmentsList, "/seasonal-adjustments")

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
    "growth_ns",
]
