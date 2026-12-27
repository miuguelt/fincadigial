"""Pruebas unitarias para async_dispatch (Tier 1/3 con Fakes tipados)."""

from __future__ import annotations

from dataclasses import dataclass
from typing import Any

import pytest

from app.services.async_dispatch import (
    SUPPORTED_TASKS,
    dispatch_broadcast_live_kpis,
    dispatch_evaluate_all_alerts,
    dispatch_task,
    is_celery_async_enabled,
)


@dataclass
class FakeAsyncHandle:
    """Doble tipado del objeto AsyncResult retornado por Celery .delay()."""

    id: str


class FakeCeleryTask:
    """Doble tipado para tareas Celery con soporte configurable de fallo."""

    def __init__(
        self,
        return_value: Any = "sync-ok",
        *,
        task_id: str = "task-123",
        delay_error: Exception | None = None,
    ) -> None:
        self.return_value = return_value
        self.task_id = task_id
        self.delay_error = delay_error
        self.sync_calls: list[tuple[tuple[Any, ...], dict[str, Any]]] = []
        self.delay_calls: list[tuple[tuple[Any, ...], dict[str, Any]]] = []

    def __call__(self, *args: Any, **kwargs: Any) -> Any:
        self.sync_calls.append((args, kwargs))
        return self.return_value

    def delay(self, *args: Any, **kwargs: Any) -> FakeAsyncHandle:
        self.delay_calls.append((args, kwargs))
        if self.delay_error is not None:
            raise self.delay_error
        return FakeAsyncHandle(id=self.task_id)


class PlainCallableTask:
    """Doble tipado de función simple sin método .delay()."""

    def __init__(self, return_value: Any = "plain-ok") -> None:
        self.return_value = return_value
        self.calls: int = 0

    def __call__(self, *args: Any, **kwargs: Any) -> Any:
        self.calls += 1
        return self.return_value


# ---------------------------------------------------------------------------
# Tier 1: lectura de bandera CELERY_ASYNC_DISPATCH y validaciones
# ---------------------------------------------------------------------------


def test_supported_tasks_contract():
    assert SUPPORTED_TASKS == ("evaluate_all_alerts", "broadcast_live_kpis")


@pytest.mark.parametrize(
    ("raw", "expected"),
    [
        (None, False),
        (False, False),
        (True, True),
        (0, False),
        (1, True),
        ("true", True),
        ("YES", True),
        ("sí", True),
        ("on", True),
        ("false", False),
        ("0", False),
        ("", False),
    ],
)
def test_is_celery_async_enabled_parses_config_values(raw, expected):
    assert is_celery_async_enabled({"CELERY_ASYNC_DISPATCH": raw}) is expected


def test_is_celery_async_enabled_rejects_invalid_value():
    with pytest.raises(ValueError, match="CELERY_ASYNC_DISPATCH"):
        is_celery_async_enabled({"CELERY_ASYNC_DISPATCH": "tal-vez"})


def test_is_celery_async_enabled_reads_env_and_flask_context(monkeypatch):
    import flask

    monkeypatch.setenv("CELERY_ASYNC_DISPATCH", "true")
    monkeypatch.setattr(flask, "has_app_context", lambda: False)
    assert is_celery_async_enabled() is True

    monkeypatch.undo()
    app = flask.Flask(__name__)
    app.config["CELERY_ASYNC_DISPATCH"] = True
    with app.app_context():
        assert is_celery_async_enabled() is True


@pytest.mark.parametrize("bad_finca", [0, -2, True, False, "1"])
def test_dispatch_evaluate_all_alerts_rejects_invalid_finca_id(bad_finca):
    with pytest.raises(ValueError, match="finca_id"):
        dispatch_evaluate_all_alerts(finca_id=bad_finca)  # type: ignore[arg-type]


def test_dispatch_task_rejects_unsupported_or_missing_task():
    with pytest.raises(ValueError, match="Tarea no soportada"):
        dispatch_task("unknown_task", task_registry={})

    with pytest.raises(KeyError, match="no está registrada"):
        dispatch_task("evaluate_all_alerts", task_registry={})


# ---------------------------------------------------------------------------
# Tier 3: despacho síncrono, asíncrono, fallback y modo estricto
# ---------------------------------------------------------------------------


def test_dispatch_defaults_to_sync_mode():
    alerts_task = FakeCeleryTask(return_value={"created": 2})
    kpis_task = FakeCeleryTask(return_value=True)
    registry = {
        "evaluate_all_alerts": alerts_task,
        "broadcast_live_kpis": kpis_task,
    }

    r1 = dispatch_evaluate_all_alerts(
        finca_id=7, config={}, task_registry=registry
    )
    r2 = dispatch_broadcast_live_kpis(config={}, task_registry=registry)

    assert r1.mode == "sync"
    assert r1.result == {"created": 2}
    assert r1.task_id is None
    assert alerts_task.sync_calls == [((), {"finca_id": 7})]
    assert alerts_task.delay_calls == []

    assert r2.mode == "sync"
    assert r2.result is True
    assert kpis_task.sync_calls == [((), {})]
    assert kpis_task.delay_calls == []


def test_dispatch_uses_celery_delay_when_enabled():
    alerts_task = FakeCeleryTask(task_id="celery-abc")
    registry = {"evaluate_all_alerts": alerts_task}

    res = dispatch_evaluate_all_alerts(
        finca_id=None,
        config={"CELERY_ASYNC_DISPATCH": True},
        task_registry=registry,
    )

    assert res.mode == "async"
    assert res.task_id == "celery-abc"
    assert res.fallback_reason is None
    assert alerts_task.delay_calls == [((), {"finca_id": None})]
    assert alerts_task.sync_calls == []


def test_dispatch_falls_back_to_sync_when_broker_fails_and_strict_is_false():
    alerts_task = FakeCeleryTask(
        return_value={"created": 1},
        delay_error=ConnectionError("broker caído"),
    )
    res = dispatch_evaluate_all_alerts(
        finca_id=3,
        async_enabled=True,
        strict=False,
        task_registry={"evaluate_all_alerts": alerts_task},
    )

    assert res.mode == "sync_fallback"
    assert res.result == {"created": 1}
    assert "broker caído" in (res.fallback_reason or "")
    assert len(alerts_task.delay_calls) == 1
    assert len(alerts_task.sync_calls) == 1


def test_dispatch_propagates_broker_error_when_strict_is_true():
    alerts_task = FakeCeleryTask(delay_error=ConnectionError("redis down"))
    with pytest.raises(ConnectionError, match="redis down"):
        dispatch_evaluate_all_alerts(
            finca_id=3,
            async_enabled=True,
            strict=True,
            task_registry={"evaluate_all_alerts": alerts_task},
        )
    assert alerts_task.sync_calls == []


def test_dispatch_handles_task_without_delay_method():
    plain = PlainCallableTask(return_value="ok")
    res = dispatch_broadcast_live_kpis(
        async_enabled=True,
        strict=False,
        task_registry={"broadcast_live_kpis": plain},
    )
    assert res.mode == "sync_fallback"
    assert res.result == "ok"
    assert ".delay()" in (res.fallback_reason or "")
    assert plain.calls == 1

    with pytest.raises(TypeError, match="\\.delay\\(\\)"):
        dispatch_broadcast_live_kpis(
            async_enabled=True,
            strict=True,
            task_registry={"broadcast_live_kpis": plain},
        )
