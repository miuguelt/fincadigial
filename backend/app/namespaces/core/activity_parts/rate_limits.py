"""Configuración de límites de tasa (rate limiting) para ``activity_ns``."""

from __future__ import annotations

import logging
from collections.abc import Iterable

logger = logging.getLogger(__name__)


def apply_activity_rate_limits(
    app_limiter,
    *,
    summary_cls,
    my_stats_cls,
    stats_cls,
    filters_cls,
) -> None:
    """Aplica límites específicos de lectura a los recursos costosos de actividad."""
    try:
        if not app_limiter:
            return
        from app.utils.rate_limiter import (
            RATE_LIMIT_CONFIG,
            get_remote_address_with_forwarded,
        )

        cfg = RATE_LIMIT_CONFIG.get("activity", {}) or {}
        default_read = RATE_LIMIT_CONFIG.get("general", {}).get("read", "500 per hour")
        summary_limit = cfg.get("summary", default_read)
        stats_limit = cfg.get("stats", default_read)
        filters_limit = cfg.get("filters", default_read)

        targets: Iterable[tuple[type, str]] = (
            (summary_cls, summary_limit),
            (my_stats_cls, stats_limit),
            (stats_cls, stats_limit),
            (filters_cls, filters_limit),
        )
        for cls, limit_str in targets:
            func_obj = getattr(cls, "get", None)
            if not func_obj or getattr(func_obj, "_rate_limit_applied", False):
                continue
            wrapped = app_limiter.limit(
                limit_str, key_func=get_remote_address_with_forwarded, methods=["GET"]
            )(func_obj)
            wrapped._rate_limit_applied = True
            cls.get = wrapped
        logger.info("Rate limits aplicados a activity endpoints")
    except Exception:
        logger.exception("No se pudo aplicar rate limiting a activity endpoints")
