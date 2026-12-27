"""Fachada y registro de rutas para ``activity_ns``.

La lógica de modelos Swagger, rate limiting, consultas y recursos reside en
``app.namespaces.core.activity_parts`` preservando rutas, contratos HTTP y
símbolos públicos históricos.
"""

from __future__ import annotations

import logging

from flask_restx import Namespace

from app.namespaces.core.activity_parts import (
    ActivityFilters,
    ActivityList,
    ActivityStats,
    MyActivityList,
    MyActivityStats,
    MyActivitySummary,
    apply_activity_rate_limits,
    register_activity_models,
)

# Re-exports históricos usados por pruebas o consumidores directos.
from app.services.activity_service import (  # noqa: F401
    _activity_load_only,
    _agg_stats_payload,
    _apply_bounds,
    _build_query,
    _can_use_daily_agg,
    _decode_cursor,
    _encode_cursor,
    _format_activity,
    _iso,
    _make_cached_response,
    _parse_csv,
    _safe_int,
    _stats_payload,
    _window_bounds,
    _window_date_bounds,
)

activity_ns = Namespace(
    "activity", description="Activity feed endpoints", path="/activity"
)

logger = logging.getLogger(__name__)
limiter = None

_models = register_activity_models(activity_ns)
actor_model = _models["actor_model"]
activity_model = _models["activity_model"]
activity_meta_model = _models["activity_meta_model"]
activity_summary_model = _models["activity_summary_model"]


def set_limiter(app_limiter):
    """Aplicar rate limits específicos a endpoints caros de activity.

    Se llama desde ``app.api.register_api``.
    """
    global limiter
    limiter = app_limiter
    apply_activity_rate_limits(
        app_limiter,
        summary_cls=MyActivitySummary,
        my_stats_cls=MyActivityStats,
        stats_cls=ActivityStats,
        filters_cls=ActivityFilters,
    )


activity_ns.add_resource(MyActivityList, "/me")
activity_ns.add_resource(ActivityStats, "/stats")
activity_ns.add_resource(MyActivityStats, "/me/stats")
activity_ns.add_resource(MyActivitySummary, "/me/summary")
activity_ns.add_resource(ActivityFilters, "/filters")
activity_ns.add_resource(ActivityList, "")
