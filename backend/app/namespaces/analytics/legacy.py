"""Fachada compatible de ``app.namespaces.analytics.legacy``.

La implementación fue dividida en submódulos cohesivos bajo ``legacy_parts/``:
  - legacy_parts/math_helpers.py          (filtro tenant y utilidades matemáticas)
  - legacy_parts/kpi_cards.py             (build_kpi_cards)
  - legacy_parts/models.py                (modelos Swagger)
  - legacy_parts/animal_stats.py          (/animals/statistics)
  - legacy_parts/live_kpis.py             (calculate_live_kpis)
  - legacy_parts/predictive_and_fields.py (/predictive/* y /fields/health-map)
"""

from flask_restx import Namespace

from app.namespaces.analytics.legacy_parts.animal_stats import (
    register_animal_statistics_resource,
)
from app.namespaces.analytics.legacy_parts.kpi_cards import build_kpi_cards
from app.namespaces.analytics.legacy_parts.live_kpis import calculate_live_kpis
from app.namespaces.analytics.legacy_parts.math_helpers import (
    _round,
    _tf,
    calculate_percentage_change,
    percentage_point_delta,
    safe_percentage,
)
from app.namespaces.analytics.legacy_parts.models import register_swagger_models
from app.namespaces.analytics.legacy_parts.predictive_and_fields import (
    register_predictive_and_field_resources,
)

legacy_ns = Namespace(
    "analytics",
    description="📊 Analytics y Dashboard - Sistema de Gestión Integral",
    path="/analytics",
)

_models = register_swagger_models(legacy_ns)
dashboard_model = _models["dashboard_model"]
alerts_model = _models["alerts_model"]
custom_report_model = _models["custom_report_model"]
medical_history_model = _models["medical_history_model"]
production_stats_model = _models["production_stats_model"]
animal_stats_model = _models["animal_stats_model"]
health_stats_model = _models["health_stats_model"]
ai_insight_model = _models["ai_insight_model"]

# NOTA: /reports/custom está implementado en reports.py (namespace analítico moderno).
AnimalStatistics = register_animal_statistics_resource(legacy_ns, animal_stats_model)
RunPredictiveAnalysis, PredictiveInsights, FieldHealthMap = (
    register_predictive_and_field_resources(legacy_ns)
)

__all__ = [
    "legacy_ns",
    "_tf",
    "_round",
    "calculate_percentage_change",
    "safe_percentage",
    "percentage_point_delta",
    "build_kpi_cards",
    "calculate_live_kpis",
    "dashboard_model",
    "alerts_model",
    "custom_report_model",
    "medical_history_model",
    "production_stats_model",
    "animal_stats_model",
    "health_stats_model",
    "ai_insight_model",
    "AnimalStatistics",
    "RunPredictiveAnalysis",
    "PredictiveInsights",
    "FieldHealthMap",
]
