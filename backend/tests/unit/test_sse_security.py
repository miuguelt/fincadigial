"""Pruebas de seguridad para limitador SSE (Redis + memoria) y validación CORS.

Política 5.0 Tier 3: usa dobles tipados (FakeRedis / FakePipeline / FailingRedis)
sin MagicMock global, e integra la ruta real /api/sse/events vía Flask test client.
"""

from concurrent.futures import ThreadPoolExecutor
import threading
import time
from typing import Any, Callable

import flask
from flask_jwt_extended import create_access_token
import pytest

from app.api import sse as sse_module
from app.utils.redis_bus import InMemoryEventBus


class FakePipeline:
    """Pipeline tipado mínimo que ejecuta comandos Redis en memoria al llamar execute()."""

    def __init__(self, client: "FakeRedis"):
        self._client = client
        self._commands: list[Callable[[], Any]] = []

    def incr(self, key: str, amount: int = 1) -> "FakePipeline":
        self._commands.append(lambda: self._client.incr(key, amount))
        return self

    def decr(self, key: str, amount: int = 1) -> "FakePipeline":
        self._commands.append(lambda: self._client.decr(key, amount))
        return self

    def expire(self, key: str, seconds: int) -> "FakePipeline":
        self._commands.append(lambda: self._client.expire(key, seconds))
        return self

    def set(self, key: str, value: Any, ex: int | None = None) -> "FakePipeline":
        self._commands.append(lambda: self._client.set(key, value, ex=ex))
        return self

    def delete(self, key: str) -> "FakePipeline":
        self._commands.append(lambda: self._client.delete(key))
        return self

    def execute(self) -> list[Any]:
        with self._client._lock:
            results = [cmd() for cmd in self._commands]
            self._commands.clear()
            return results


class FakeRedis:
    """Doble tipado de cliente Redis con soporte real de TTL y reloj inyectable."""

    def __init__(self, now_fn: Callable[[], float] | None = None):
        self._now = now_fn or time.time
        self._lock = threading.RLock()
        self._data: dict[str, str] = {}
        self._expires_at: dict[str, float] = {}

    def _purge_if_expired(self, key: str) -> None:
        exp = self._expires_at.get(key)
        if exp is not None and self._now() >= exp:
            self._data.pop(key, None)
            self._expires_at.pop(key, None)

    def get(self, key: str) -> str | None:
        with self._lock:
            self._purge_if_expired(key)
            return self._data.get(key)

    def set(self, key: str, value: Any, ex: int | None = None) -> bool:
        with self._lock:
            self._data[key] = str(value)
            if ex is not None:
                self._expires_at[key] = self._now() + ex
            else:
                self._expires_at.pop(key, None)
            return True

    def expire(self, key: str, seconds: int) -> bool:
        with self._lock:
            self._purge_if_expired(key)
            if key not in self._data:
                return False
            self._expires_at[key] = self._now() + seconds
            return True

    def ttl(self, key: str) -> int:
        with self._lock:
            self._purge_if_expired(key)
            if key not in self._data:
                return -2
            exp = self._expires_at.get(key)
            if exp is None:
                return -1
            return max(0, int(exp - self._now()))

    def incr(self, key: str, amount: int = 1) -> int:
        with self._lock:
            self._purge_if_expired(key)
            current = int(self._data.get(key, "0"))
            new_val = current + amount
            self._data[key] = str(new_val)
            return new_val

    def decr(self, key: str, amount: int = 1) -> int:
        return self.incr(key, -amount)

    def delete(self, key: str) -> int:
        with self._lock:
            existed = key in self._data
            self._data.pop(key, None)
            self._expires_at.pop(key, None)
            return 1 if existed else 0

    def pipeline(self, transaction: bool = True) -> FakePipeline:
        return FakePipeline(self)


class FailingRedis:
    """Doble tipado que simula indisponibilidad transitoria de Redis."""

    def get(self, key: str):
        raise ConnectionError("Redis no disponible")

    def ttl(self, key: str):
        raise ConnectionError("Redis no disponible")

    def incr(self, key: str, amount: int = 1):
        raise ConnectionError("Redis no disponible")

    def decr(self, key: str, amount: int = 1):
        raise ConnectionError("Redis no disponible")

    def delete(self, key: str):
        raise ConnectionError("Redis no disponible")

    def pipeline(self, transaction: bool = True):
        raise ConnectionError("Redis no disponible")


def _make_worker_app(redis_client=None, **config_overrides) -> flask.Flask:
    worker = flask.Flask(__name__)
    worker.config.update(
        TESTING=True,
        DEBUG=False,
        SSE_MAX_CONN_PER_IP=2,
        SSE_MAX_CONN_PER_USER=2,
        SSE_COOLDOWN_SECONDS=15,
        SSE_SLOT_TTL_SECONDS=60,
        CORS_ORIGINS=["https://app.villaluz.co"],
    )
    worker.config.update(config_overrides)
    worker.extensions["redis"] = redis_client
    worker.extensions["event_bus"] = InMemoryEventBus()
    return worker


def _make_sse_token(app) -> str:
    with app.app_context():
        return create_access_token(
            identity="42",
            additional_claims={"id": 42, "role": "Operario", "finca_id": 1},
        )


def test_redis_limiter_enforces_max_connections_and_cooldown():
    from app.utils.sse_limiter import acquire_sse_slot, init_sse_limiter

    clock = [1000.0]
    fake_redis = FakeRedis(now_fn=lambda: clock[0])
    worker = _make_worker_app(fake_redis, SSE_MAX_CONN_PER_USER=2, SSE_COOLDOWN_SECONDS=20)
    init_sse_limiter(worker)

    ok1, _ = acquire_sse_slot(worker, "user:10")
    ok2, _ = acquire_sse_slot(worker, "user:10")
    ok3, reason3 = acquire_sse_slot(worker, "user:10")

    assert ok1 is True
    assert ok2 is True
    assert ok3 is False
    assert "2" in reason3
    assert fake_redis.ttl("villaluz:sse:slots:user:10") > 0
    assert fake_redis.ttl("villaluz:sse:cooldown:user:10") > 0

    # Durante el cooldown sigue bloqueado
    ok4, reason4 = acquire_sse_slot(worker, "user:10")
    assert ok4 is False
    assert "Espera" in reason4


def test_redis_limiter_release_restores_capacity_and_cleans_zero():
    from app.utils.sse_limiter import acquire_sse_slot, release_sse_slot

    fake_redis = FakeRedis()
    worker = _make_worker_app(fake_redis, SSE_MAX_CONN_PER_USER=2)

    assert acquire_sse_slot(worker, "user:11")[0] is True
    assert acquire_sse_slot(worker, "user:11")[0] is True

    release_sse_slot(worker, "user:11")
    assert acquire_sse_slot(worker, "user:11")[0] is True

    release_sse_slot(worker, "user:11")
    release_sse_slot(worker, "user:11")
    assert fake_redis.get("villaluz:sse:slots:user:11") is None


def test_redis_limiter_shared_across_workers():
    from app.utils.sse_limiter import acquire_sse_slot, release_sse_slot

    shared_redis = FakeRedis()
    worker_a = _make_worker_app(shared_redis, SSE_MAX_CONN_PER_USER=2)
    worker_b = _make_worker_app(shared_redis, SSE_MAX_CONN_PER_USER=2)

    assert acquire_sse_slot(worker_a, "user:99")[0] is True
    assert acquire_sse_slot(worker_b, "user:99")[0] is True
    # El tercer intento desde cualquiera de los dos workers debe ser rechazado
    allowed, _ = acquire_sse_slot(worker_a, "user:99")
    assert allowed is False

    # Liberar desde worker_b habilita nuevamente en worker_a (tras expirar cooldown)
    release_sse_slot(worker_b, "user:99")
    shared_redis.delete("villaluz:sse:cooldown:user:99")
    assert acquire_sse_slot(worker_a, "user:99")[0] is True


def test_redis_limiter_slots_and_cooldown_expire_by_ttl():
    from app.utils.sse_limiter import acquire_sse_slot

    clock = [2000.0]
    fake_redis = FakeRedis(now_fn=lambda: clock[0])
    worker = _make_worker_app(
        fake_redis,
        SSE_MAX_CONN_PER_USER=1,
        SSE_COOLDOWN_SECONDS=10,
        SSE_SLOT_TTL_SECONDS=30,
    )

    assert acquire_sse_slot(worker, "user:55")[0] is True
    assert acquire_sse_slot(worker, "user:55")[0] is False

    # Expira cooldown (10s), pero el slot sigue vigente (30s)
    clock[0] += 12.0
    assert acquire_sse_slot(worker, "user:55")[0] is False

    # Avanza más allá del TTL del slot y del nuevo cooldown
    clock[0] += 35.0
    assert acquire_sse_slot(worker, "user:55")[0] is True


def test_redis_limiter_double_release_never_goes_negative():
    from app.utils.sse_limiter import acquire_sse_slot, release_sse_slot

    fake_redis = FakeRedis()
    worker = _make_worker_app(fake_redis, SSE_MAX_CONN_PER_USER=1)

    release_sse_slot(worker, "user:77")
    release_sse_slot(worker, "user:77")
    assert fake_redis.get("villaluz:sse:slots:user:77") is None

    assert acquire_sse_slot(worker, "user:77")[0] is True
    assert acquire_sse_slot(worker, "user:77")[0] is False


def test_redis_error_falls_back_to_memory():
    from app.utils.sse_limiter import acquire_sse_slot, release_sse_slot

    worker = _make_worker_app(FailingRedis(), SSE_MAX_CONN_PER_USER=1)

    assert acquire_sse_slot(worker, "user:88")[0] is True
    assert acquire_sse_slot(worker, "user:88")[0] is False

    release_sse_slot(worker, "user:88")
    worker.extensions["sse_ip_cooldowns"].clear()
    assert acquire_sse_slot(worker, "user:88")[0] is True


def test_memory_fallback_is_thread_safe_and_enforces_limit():
    from app.utils.sse_limiter import acquire_sse_slot, init_sse_limiter, release_sse_slot

    worker = _make_worker_app(None, SSE_MAX_CONN_PER_USER=3)
    init_sse_limiter(worker)

    def _attempt(_):
        return acquire_sse_slot(worker, "user:concurrent")[0]

    with ThreadPoolExecutor(max_workers=10) as pool:
        results = list(pool.map(_attempt, range(10)))

    assert results.count(True) == 3
    assert results.count(False) == 7

    for _ in range(3):
        release_sse_slot(worker, "user:concurrent")
    assert worker.extensions["sse_ip_counts"] == {}


def test_user_and_ip_limits_are_applied_independently():
    from app.utils.sse_limiter import acquire_sse_slot

    fake_redis = FakeRedis()
    worker = _make_worker_app(
        fake_redis,
        SSE_MAX_CONN_PER_USER=1,
        SSE_MAX_CONN_PER_IP=2,
    )

    assert acquire_sse_slot(worker, "user:1")[0] is True
    assert acquire_sse_slot(worker, "user:1")[0] is False

    assert acquire_sse_slot(worker, "ip:10.0.0.1")[0] is True
    assert acquire_sse_slot(worker, "ip:10.0.0.1")[0] is True
    assert acquire_sse_slot(worker, "ip:10.0.0.1")[0] is False


def _reset_sse_memory_state(app, monkeypatch) -> None:
    monkeypatch.setitem(app.extensions, "sse_ip_counts", {})
    monkeypatch.setitem(app.extensions, "sse_ip_cooldowns", {})


def test_sse_does_not_reflect_unauthorized_origin_with_credentials(app, monkeypatch):
    _reset_sse_memory_state(app, monkeypatch)
    token = _make_sse_token(app)
    monkeypatch.setitem(app.config, "CORS_ORIGINS", ["https://app.villaluz.co"])
    monkeypatch.setitem(app.extensions, "redis", FakeRedis())
    monkeypatch.setitem(app.extensions, "event_bus", InMemoryEventBus())

    evil_origin = "https://evil.example.com"
    with app.test_request_context(
        "/api/sse/events",
        headers={"Authorization": f"Bearer {token}", "Origin": evil_origin},
    ):
        response = sse_module.sse_events_handler()
        try:
            assert response.status_code == 200
            assert response.headers.get("Access-Control-Allow-Origin") != evil_origin
            assert response.headers.get("Access-Control-Allow-Origin") != "*"
            assert response.headers.get("Access-Control-Allow-Origin") is None
            assert response.headers.get("Access-Control-Allow-Credentials") is None
        finally:
            response.close()


def test_sse_without_origin_never_returns_wildcard_with_credentials(app, monkeypatch):
    _reset_sse_memory_state(app, monkeypatch)
    token = _make_sse_token(app)
    monkeypatch.setitem(app.config, "CORS_ORIGINS", ["https://app.villaluz.co"])
    monkeypatch.setitem(app.extensions, "redis", FakeRedis())
    monkeypatch.setitem(app.extensions, "event_bus", InMemoryEventBus())

    with app.test_request_context(
        "/api/sse/events",
        headers={"Authorization": f"Bearer {token}"},
    ):
        response = sse_module.sse_events_handler()
        try:
            assert response.status_code == 200
            acao = response.headers.get("Access-Control-Allow-Origin")
            acac = response.headers.get("Access-Control-Allow-Credentials")
            assert not (acao == "*" and acac == "true")
            assert acao is None
            assert acac is None
        finally:
            response.close()


def test_sse_allows_configured_cors_origin_with_credentials(app, monkeypatch):
    _reset_sse_memory_state(app, monkeypatch)
    token = _make_sse_token(app)
    allowed_origin = "https://app.villaluz.co"
    monkeypatch.setitem(app.config, "CORS_ORIGINS", [allowed_origin])
    monkeypatch.setitem(app.extensions, "redis", FakeRedis())
    monkeypatch.setitem(app.extensions, "event_bus", InMemoryEventBus())

    with app.test_request_context(
        "/api/sse/events",
        headers={"Authorization": f"Bearer {token}", "Origin": allowed_origin},
    ):
        response = sse_module.sse_events_handler()
        try:
            assert response.status_code == 200
            assert response.headers.get("Access-Control-Allow-Origin") == allowed_origin
            assert response.headers.get("Access-Control-Allow-Credentials") == "true"
            assert "Origin" in (response.headers.get("Vary") or "")
        finally:
            response.close()


def test_sse_wildcard_origin_config_never_reflects_with_credentials(app, monkeypatch):
    _reset_sse_memory_state(app, monkeypatch)
    token = _make_sse_token(app)
    monkeypatch.setitem(app.config, "CORS_ORIGINS", ["*"])
    monkeypatch.setitem(app.extensions, "redis", FakeRedis())
    monkeypatch.setitem(app.extensions, "event_bus", InMemoryEventBus())

    with app.test_request_context(
        "/api/sse/events",
        headers={"Authorization": f"Bearer {token}", "Origin": "https://evil.example.com"},
    ):
        response = sse_module.sse_events_handler()
        try:
            assert response.status_code == 200
            assert response.headers.get("Access-Control-Allow-Origin") is None
            assert response.headers.get("Access-Control-Allow-Credentials") is None
        finally:
            response.close()


def test_sse_handler_enforces_shared_redis_limit_429(app, monkeypatch):
    _reset_sse_memory_state(app, monkeypatch)
    token = _make_sse_token(app)
    shared_redis = FakeRedis()
    monkeypatch.setitem(app.config, "CORS_ORIGINS", ["https://app.villaluz.co"])
    monkeypatch.setitem(app.config, "SSE_MAX_CONN_PER_USER", 1)
    monkeypatch.setitem(app.config, "SSE_MAX_CONN_PER_IP", 1)
    monkeypatch.setitem(app.extensions, "redis", shared_redis)
    monkeypatch.setitem(app.extensions, "event_bus", InMemoryEventBus())

    # Simula un cupo ya ocupado por otro worker en Redis
    shared_redis.set("villaluz:sse:slots:user:42", "1", ex=60)

    with app.test_request_context(
        "/api/sse/events",
        headers={"Authorization": f"Bearer {token}", "Origin": "https://app.villaluz.co"},
    ):
        response = sse_module.sse_events_handler()
        assert response.status_code == 429
        payload = response.get_json()
        assert payload["code"] == "TOO_MANY_CONNECTIONS"
