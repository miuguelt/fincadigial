"""Despacho desacoplado para tareas periódicas y operativas con Celery opcional.

Controla la ejecución mediante la bandera ``CELERY_ASYNC_DISPATCH``:
- ``False`` (default): ejecuta la función de forma síncrona en el proceso actual.
- ``True``: envía la tarea con ``.delay()`` al broker configurado; si falla,
  aplica fallback síncrono explícito (``strict=False``) o propaga el error
  (``strict=True``).
"""

from __future__ import annotations

import logging
import os
from collections.abc import Mapping
from dataclasses import dataclass
from typing import Any

logger = logging.getLogger(__name__)

SUPPORTED_TASKS: tuple[str, ...] = (
    "evaluate_all_alerts",
    "broadcast_live_kpis",
)

_TRUE_VALUES = frozenset({"1", "true", "yes", "si", "sí", "on"})
_FALSE_VALUES = frozenset({"0", "false", "no", "off", ""})


@dataclass(frozen=True)
class DispatchResult:
    """Resultado estructurado del despacho síncrono o asíncrono de una tarea."""

    task_name: str
    mode: str
    result: Any = None
    task_id: str | None = None
    fallback_reason: str | None = None


def _resolve_config_source(config: Mapping[str, Any] | None) -> Mapping[str, Any]:
    if config is not None:
        return config
    try:
        import flask

        if flask.has_app_context():
            return flask.current_app.config
    except ImportError:
        pass
    return os.environ


def _parse_bool_flag(value: Any, *, default: bool = False) -> bool:
    if value is None:
        return default
    if isinstance(value, bool):
        return value
    if isinstance(value, int):
        return value != 0
    text = str(value).strip().lower()
    if text in _TRUE_VALUES:
        return True
    if text in _FALSE_VALUES:
        return False
    raise ValueError(
        f"Valor inválido para CELERY_ASYNC_DISPATCH: '{value}'. "
        "Use booleano o cadena 'true'/'false'."
    )


def _validate_optional_finca_id(finca_id: int | None) -> int | None:
    if finca_id is None:
        return None
    if isinstance(finca_id, bool) or not isinstance(finca_id, int) or finca_id <= 0:
        raise ValueError("finca_id debe ser un entero positivo o None.")
    return finca_id


def is_celery_async_enabled(config: Mapping[str, Any] | None = None) -> bool:
    """Indica si el despacho asíncrono con Celery está habilitado."""
    source = _resolve_config_source(config)
    return _parse_bool_flag(source.get("CELERY_ASYNC_DISPATCH"), default=False)


def _default_task_registry() -> dict[str, Any]:
    from app.tasks import alert_tasks

    return {
        "evaluate_all_alerts": alert_tasks.evaluate_all_alerts,
        "broadcast_live_kpis": alert_tasks.broadcast_live_kpis,
    }


def dispatch_task(
    task_name: str,
    *,
    args: tuple[Any, ...] = (),
    kwargs: Mapping[str, Any] | None = None,
    config: Mapping[str, Any] | None = None,
    async_enabled: bool | None = None,
    strict: bool = False,
    task_registry: Mapping[str, Any] | None = None,
) -> DispatchResult:
    """Despacha una tarea soportada según la política síncrona/asíncrona."""
    if task_name not in SUPPORTED_TASKS:
        raise ValueError(
            f"Tarea no soportada para despacho: '{task_name}'. "
            f"Válidas: {', '.join(SUPPORTED_TASKS)}."
        )

    registry = task_registry if task_registry is not None else _default_task_registry()
    if task_name not in registry:
        raise KeyError(
            f"La tarea '{task_name}' no está registrada en task_registry."
        )

    task = registry[task_name]
    call_kwargs = dict(kwargs or {})
    use_async = (
        is_celery_async_enabled(config)
        if async_enabled is None
        else bool(async_enabled)
    )

    if not use_async:
        return DispatchResult(
            task_name=task_name,
            mode="sync",
            result=task(*args, **call_kwargs),
        )

    delay_fn = getattr(task, "delay", None)
    if not callable(delay_fn):
        exc = TypeError(
            f"La tarea '{task_name}' no expone un método invocable '.delay()'."
        )
        if strict:
            raise exc
        logger.warning(
            "Fallback síncrono para '%s': %s", task_name, exc
        )
        return DispatchResult(
            task_name=task_name,
            mode="sync_fallback",
            result=task(*args, **call_kwargs),
            fallback_reason=str(exc),
        )

    try:
        async_handle = delay_fn(*args, **call_kwargs)
    except Exception as exc:
        if strict:
            logger.error(
                "Error despachando '%s' vía Celery en modo estricto: %s",
                task_name,
                exc,
            )
            raise
        logger.warning(
            "Error despachando '%s' vía Celery; ejecutando fallback síncrono: %s",
            task_name,
            exc,
        )
        return DispatchResult(
            task_name=task_name,
            mode="sync_fallback",
            result=task(*args, **call_kwargs),
            fallback_reason=str(exc),
        )

    return DispatchResult(
        task_name=task_name,
        mode="async",
        result=async_handle,
        task_id=getattr(async_handle, "id", None),
    )


def dispatch_evaluate_all_alerts(
    finca_id: int | None = None,
    *,
    config: Mapping[str, Any] | None = None,
    async_enabled: bool | None = None,
    strict: bool = False,
    task_registry: Mapping[str, Any] | None = None,
) -> DispatchResult:
    """Despacha la evaluación global o por finca de ``evaluate_all_alerts``."""
    valid_finca_id = _validate_optional_finca_id(finca_id)
    return dispatch_task(
        "evaluate_all_alerts",
        kwargs={"finca_id": valid_finca_id},
        config=config,
        async_enabled=async_enabled,
        strict=strict,
        task_registry=task_registry,
    )


def dispatch_broadcast_live_kpis(
    *,
    config: Mapping[str, Any] | None = None,
    async_enabled: bool | None = None,
    strict: bool = False,
    task_registry: Mapping[str, Any] | None = None,
) -> DispatchResult:
    """Despacha la difusión periódica de KPIs live (``broadcast_live_kpis``)."""
    return dispatch_task(
        "broadcast_live_kpis",
        config=config,
        async_enabled=async_enabled,
        strict=strict,
        task_registry=task_registry,
    )
