"""Limitador de cupos SSE compartido entre workers con respaldo en memoria.

Usa Redis (claves con TTL y operaciones atómicas mediante pipeline) cuando
``app.extensions["redis"]`` está disponible, y cae de forma segura a un estado
en memoria protegido con ``threading.Lock`` en desarrollo, pruebas o ante
indisponibilidad transitoria de Redis.
"""

from __future__ import annotations

import logging
import threading
import time

logger = logging.getLogger(__name__)

_SLOT_KEY_PREFIX = "villaluz:sse:slots:"
_COOLDOWN_KEY_PREFIX = "villaluz:sse:cooldown:"
_DEFAULT_MAX_CONN = 3
_DEFAULT_COOLDOWN_SECONDS = 15
_DEFAULT_SLOT_TTL_SECONDS = 120


def init_sse_limiter(app) -> None:
    """Inicializa las estructuras de respaldo en memoria para cupos SSE."""
    app.extensions.setdefault("sse_ip_lock", threading.Lock())
    app.extensions.setdefault("sse_ip_counts", {})
    app.extensions.setdefault("sse_ip_cooldowns", {})


def _ensure_memory_state(app) -> tuple[threading.Lock, dict[str, int], dict[str, float]]:
    lock = app.extensions.get("sse_ip_lock")
    if lock is None:
        lock = threading.Lock()
        app.extensions["sse_ip_lock"] = lock
    counts = app.extensions.setdefault("sse_ip_counts", {})
    cooldowns = app.extensions.setdefault("sse_ip_cooldowns", {})
    return lock, counts, cooldowns


def _resolve_limits(app, key: str) -> tuple[int, int, int]:
    """Obtiene (max_conn, cooldown_s, slot_ttl_s) según configuración de la app."""
    default_ip_max = int(app.config.get("SSE_MAX_CONN_PER_IP", _DEFAULT_MAX_CONN))
    if key.startswith("user:"):
        max_conn = int(app.config.get("SSE_MAX_CONN_PER_USER", default_ip_max))
    else:
        max_conn = default_ip_max

    cooldown_s = int(app.config.get("SSE_COOLDOWN_SECONDS", _DEFAULT_COOLDOWN_SECONDS))
    slot_ttl_s = int(app.config.get("SSE_SLOT_TTL_SECONDS", _DEFAULT_SLOT_TTL_SECONDS))

    # Optimización para desarrollo (evitar bloqueos por HMR o recargas rápidas).
    if app.debug:
        max_conn = max(max_conn, 15)
        cooldown_s = min(cooldown_s, 2)

    return max(1, max_conn), max(1, cooldown_s), max(10, slot_ttl_s)


def _slot_redis_key(key: str) -> str:
    return f"{_SLOT_KEY_PREFIX}{key}"


def _cooldown_redis_key(key: str) -> str:
    return f"{_COOLDOWN_KEY_PREFIX}{key}"


def _acquire_in_redis(
    redis_client, key: str, max_conn: int, cooldown_s: int, slot_ttl_s: int
) -> tuple[bool, str]:
    slot_key = _slot_redis_key(key)
    cooldown_key = _cooldown_redis_key(key)

    cooldown_ttl = redis_client.ttl(cooldown_key)
    if isinstance(cooldown_ttl, int) and cooldown_ttl >= 0:
        wait_s = max(1, cooldown_ttl)
        return False, f"Demasiadas reconexiones. Espera {wait_s}s."

    pipe = redis_client.pipeline(transaction=True)
    pipe.incr(slot_key)
    pipe.expire(slot_key, slot_ttl_s)
    results = pipe.execute()
    new_count = int(results[0])

    if new_count > max_conn:
        rollback_pipe = redis_client.pipeline(transaction=True)
        rollback_pipe.decr(slot_key)
        rollback_pipe.expire(slot_key, slot_ttl_s)
        rollback_pipe.set(cooldown_key, "1", ex=cooldown_s)
        rollback_pipe.execute()
        return False, f"Límite de {max_conn} conexiones simultáneas alcanzado."

    return True, ""


def _release_in_redis(redis_client, key: str) -> None:
    slot_key = _slot_redis_key(key)
    raw_current = redis_client.get(slot_key)
    if raw_current is None:
        return
    if int(raw_current) <= 0:
        redis_client.delete(slot_key)
        return

    new_count = int(redis_client.decr(slot_key))
    if new_count <= 0:
        redis_client.delete(slot_key)


def _acquire_in_memory(
    app, key: str, max_conn: int, cooldown_s: int
) -> tuple[bool, str]:
    lock, counts, cooldowns = _ensure_memory_state(app)
    with lock:
        now = time.time()
        cooldown_until = cooldowns.get(key, 0.0)
        if now < cooldown_until:
            wait_s = max(1, int(cooldown_until - now))
            return False, f"Demasiadas reconexiones. Espera {wait_s}s."

        current = counts.get(key, 0)
        if current >= max_conn:
            cooldowns[key] = now + cooldown_s
            return False, f"Límite de {max_conn} conexiones simultáneas alcanzado."

        counts[key] = current + 1
    return True, ""


def _release_in_memory(app, key: str) -> None:
    lock, counts, _ = _ensure_memory_state(app)
    with lock:
        current = counts.get(key, 0)
        if current > 1:
            counts[key] = current - 1
        else:
            counts.pop(key, None)


def acquire_sse_slot(app, key: str) -> tuple[bool, str]:
    """Verifica y registra un cupo SSE para ``key`` (usuario o IP).

    Retorna ``(ok, motivo)``. Si ``ok`` es ``False``, ``motivo`` explica el
    rechazo para responder con HTTP 429.
    """
    max_conn, cooldown_s, slot_ttl_s = _resolve_limits(app, key)
    redis_client = app.extensions.get("redis")

    if redis_client is not None:
        try:
            return _acquire_in_redis(
                redis_client, key, max_conn, cooldown_s, slot_ttl_s
            )
        except Exception as exc:
            logger.warning(
                "[SSE] Redis no disponible al adquirir cupo (%s); usando memoria local.",
                exc,
            )

    return _acquire_in_memory(app, key, max_conn, cooldown_s)


def release_sse_slot(app, key: str) -> None:
    """Libera un cupo SSE previamente adquirido para ``key``."""
    redis_client = app.extensions.get("redis")

    if redis_client is not None:
        try:
            _release_in_redis(redis_client, key)
            return
        except Exception as exc:
            logger.warning(
                "[SSE] Redis no disponible al liberar cupo (%s); usando memoria local.",
                exc,
            )

    _release_in_memory(app, key)
