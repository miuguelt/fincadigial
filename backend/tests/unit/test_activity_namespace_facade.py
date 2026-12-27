"""Pruebas unitarias de contrato para la fachada activity_namespace y sus submódulos."""

from __future__ import annotations

from datetime import date, datetime, timedelta, UTC

import app.namespaces.core.activity_namespace as facade
from app.namespaces.core.activity_parts import (
    ActivityFilters,
    ActivityList,
    ActivityStats,
    MyActivityList,
    MyActivityStats,
    MyActivitySummary,
)
from app.namespaces.core.activity_parts.queries import _aggregate_summary_window


class FakeLimiter:
    """Doble tipado mínimo que simula Flask-Limiter."""

    def __init__(self) -> None:
        self.calls: list[tuple[str, tuple[str, ...]]] = []

    def limit(self, limit_str: str, key_func=None, methods=None):
        del key_func
        self.calls.append((limit_str, tuple(methods or ())))

        def decorator(fn):
            def wrapped(*args, **kwargs):
                return fn(*args, **kwargs)

            wrapped.__name__ = getattr(fn, "__name__", "wrapped")
            return wrapped

        return decorator


def test_activity_namespace_registers_expected_routes():
    resource_urls = {
        (tuple(sorted(resource.urls)), resource.resource.__name__)
        for resource in facade.activity_ns.resources
    }
    expected = {
        (("/me",), MyActivityList.__name__),
        (("/stats",), ActivityStats.__name__),
        (("/me/stats",), MyActivityStats.__name__),
        (("/me/summary",), MyActivitySummary.__name__),
        (("/filters",), ActivityFilters.__name__),
        (("",), ActivityList.__name__),
    }
    assert resource_urls == expected
    assert facade.activity_ns.path == "/activity"


def test_activity_namespace_preserves_swagger_models_and_reexports():
    assert set(facade.activity_ns.models.keys()) >= {
        "ActivityActor",
        "ActivityItem",
        "ActivityMeta",
        "ActivitySummary",
    }
    for name in (
        "_safe_int",
        "_iso",
        "_parse_csv",
        "_format_activity",
        "_encode_cursor",
        "_decode_cursor",
        "_activity_load_only",
        "_build_query",
        "_window_bounds",
        "_apply_bounds",
        "_stats_payload",
        "_window_date_bounds",
        "_can_use_daily_agg",
        "_agg_stats_payload",
        "_make_cached_response",
    ):
        assert hasattr(facade, name)


def test_set_limiter_applies_once_and_stores_limiter():
    originals = {
        cls: cls.get
        for cls in (MyActivitySummary, MyActivityStats, ActivityStats, ActivityFilters)
    }
    original_limiter = facade.limiter
    try:
        # El fixture global de pruebas inicializa la app y puede haber aplicado rate limits.
        for cls, fn in originals.items():
            raw = getattr(fn, "__wrapped__", fn)
            def _make_clean(target):
                def _clean(self, *args, **kwargs):
                    return target(self, *args, **kwargs)

                _clean.__name__ = getattr(target, "__name__", "get")
                return _clean

            cls.get = _make_clean(raw)

        fake = FakeLimiter()
        facade.set_limiter(fake)
        assert facade.limiter is fake
        assert len(fake.calls) == 4
        for cls in originals:
            assert getattr(cls.get, "_rate_limit_applied", False) is True

        # Idempotente: no vuelve a envolver métodos ya limitados.
        facade.set_limiter(fake)
        assert len(fake.calls) == 4
    finally:
        for cls, fn in originals.items():
            cls.get = fn
        facade.limiter = original_limiter


def test_set_limiter_none_is_safe_noop():
    facade.set_limiter(None)
    assert facade.limiter is None


def test_aggregate_summary_window_computes_totals_and_breakdowns():
    end = date(2026, 6, 10)
    start_7 = end - timedelta(days=7)
    rows = [
        (end, "animals", "create", "info", 10, 2),
        (start_7, "treatments", "update", "warning", 10, 1),
        (start_7 - timedelta(days=1), "animals", "delete", "critical", 11, 5),
        (end, "milk", "create", "info", 0, 3),
    ]

    result = _aggregate_summary_window(rows, start_7, end, 7)

    assert result["window"]["days"] == 7
    assert result["totals"] == {
        "events": 6,
        "distinct_entities": 3,
        "distinct_animals": 1,
    }
    assert result["by_entity"][0] == {"entity": "milk", "count": 3}
    assert result["by_action"][0] == {"action": "create", "count": 5}
    assert result["by_severity"][0] == {"severity": "info", "count": 5}
    assert result["daily"] == [
        {"date": start_7.isoformat(), "count": 1},
        {"date": end.isoformat(), "count": 5},
    ]
    assert isinstance(datetime.now(UTC), datetime)
