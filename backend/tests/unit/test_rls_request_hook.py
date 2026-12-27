"""Pruebas para el hook opt-in de PostgreSQL RLS en request_hooks.py.

Política 5.0 Tier 3: usa dobles tipados para la sesión PostgreSQL (sin MagicMock
global) e integra el flujo real de Flask via test_client().
"""

from __future__ import annotations

import logging
from typing import Any

import flask
from flask_jwt_extended import JWTManager, create_access_token
import pytest

from app import db
from app.utils import request_hooks
from app.utils.request_hooks import register_request_hooks


class _FakeDialect:
    def __init__(self, name: str):
        self.name = name


class _FakeBind:
    def __init__(self, dialect_name: str):
        self.dialect = _FakeDialect(dialect_name)


class FakePostgresSession:
    """Doble tipado de sesión SQLAlchemy conectada a PostgreSQL."""

    def __init__(self, fail_on_execute: bool = False):
        self.fail_on_execute = fail_on_execute
        self.executed: list[tuple[str, dict[str, Any]]] = []
        self.rolled_back = False

    def get_bind(self) -> _FakeBind:
        return _FakeBind("postgresql")

    def execute(self, statement: Any, params: dict[str, Any] | None = None) -> None:
        if self.fail_on_execute:
            raise RuntimeError("Fallo simulado al fijar contexto RLS")
        self.executed.append((str(statement), dict(params or {})))

    def rollback(self) -> None:
        self.rolled_back = True


def _build_hook_app(db_rls_enabled: bool | None = None) -> flask.Flask:
    test_app = flask.Flask(__name__)
    test_app.config["TESTING"] = True
    test_app.config["JWT_SECRET_KEY"] = "test-secret-rls-hook-key-with-32-bytes"
    if db_rls_enabled is not None:
        test_app.config["DB_RLS_ENABLED"] = db_rls_enabled
    JWTManager(test_app)
    register_request_hooks(test_app)

    @test_app.route("/api/v1/probe")
    def probe():
        return flask.jsonify({"ok": True}), 200

    return test_app


def _make_token(app: flask.Flask, identity: str, role: str, finca_id: int | None, identification: str = "1001") -> str:
    with app.app_context():
        return create_access_token(
            identity=identity,
            additional_claims={
                "id": int(identity),
                "role": role,
                "finca_id": finca_id,
                "identification": identification,
            },
        )


def test_rls_hook_is_noop_when_flag_disabled_by_default(monkeypatch):
    fake_session = FakePostgresSession()
    monkeypatch.setattr(db, "session", fake_session)
    monkeypatch.setattr(
        "app.utils.db_availability.is_database_temporarily_unavailable",
        lambda: False,
    )

    test_app = _build_hook_app(db_rls_enabled=None)
    token = _make_token(test_app, "10", "Operario", finca_id=7)

    resp = test_app.test_client().get(
        "/api/v1/probe",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert resp.status_code == 200
    assert fake_session.executed == []


def test_rls_hook_is_noop_when_flag_explicitly_false(monkeypatch):
    fake_session = FakePostgresSession()
    monkeypatch.setattr(db, "session", fake_session)
    monkeypatch.setattr(
        "app.utils.db_availability.is_database_temporarily_unavailable",
        lambda: False,
    )

    test_app = _build_hook_app(db_rls_enabled=False)
    token = _make_token(test_app, "10", "Operario", finca_id=7)

    resp = test_app.test_client().get(
        "/api/v1/probe",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert resp.status_code == 200
    assert fake_session.executed == []


def test_rls_hook_is_safe_noop_on_sqlite(app, db_session, monkeypatch):
    """En SQLite real con DB_RLS_ENABLED=True debe operar como no-op sin fallar."""
    monkeypatch.setitem(app.config, "DB_RLS_ENABLED", True)
    with app.test_request_context("/api/v1/probe"):
        flask.g.finca_id = 3
        result = request_hooks.apply_request_rls_context()
        assert result is None


def test_rls_hook_applies_finca_id_for_regular_user_on_postgresql(monkeypatch):
    fake_session = FakePostgresSession()
    monkeypatch.setattr(db, "session", fake_session)
    monkeypatch.setattr(
        "app.utils.db_availability.is_database_temporarily_unavailable",
        lambda: False,
    )

    test_app = _build_hook_app(db_rls_enabled=True)
    token = _make_token(test_app, "25", "Operario", finca_id=9)

    resp = test_app.test_client().get(
        "/api/v1/probe",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert resp.status_code == 200
    assert len(fake_session.executed) == 2
    assert fake_session.executed[0][1] == {"finca_id": "9"}
    assert fake_session.executed[1][1] == {"is_admin": "false"}


def test_rls_hook_applies_system_admin_context_on_postgresql(monkeypatch):
    fake_session = FakePostgresSession()
    monkeypatch.setattr(db, "session", fake_session)
    monkeypatch.setenv("SYSTEM_ADMIN_IDENTIFICATION", "999999")
    monkeypatch.setattr(
        "app.utils.db_availability.is_database_temporarily_unavailable",
        lambda: False,
    )

    test_app = _build_hook_app(db_rls_enabled=True)
    token = _make_token(
        test_app,
        "1",
        "Administrador",
        finca_id=None,
        identification="999999",
    )

    resp = test_app.test_client().get(
        "/api/v1/probe",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert resp.status_code == 200
    assert len(fake_session.executed) == 2
    assert fake_session.executed[0][1] == {"finca_id": ""}
    assert fake_session.executed[1][1] == {"is_admin": "true"}


def test_rls_hook_sets_empty_finca_without_jwt_fail_closed(monkeypatch):
    fake_session = FakePostgresSession()
    monkeypatch.setattr(db, "session", fake_session)
    monkeypatch.setattr(
        "app.utils.db_availability.is_database_temporarily_unavailable",
        lambda: False,
    )

    test_app = _build_hook_app(db_rls_enabled=True)
    resp = test_app.test_client().get("/api/v1/probe")

    assert resp.status_code == 200
    assert len(fake_session.executed) == 2
    assert fake_session.executed[0][1] == {"finca_id": ""}
    assert fake_session.executed[1][1] == {"is_admin": "false"}


def test_rls_hook_fails_closed_when_applying_context_raises(monkeypatch, caplog):
    fake_session = FakePostgresSession(fail_on_execute=True)
    monkeypatch.setattr(db, "session", fake_session)
    monkeypatch.setattr(
        "app.utils.db_availability.is_database_temporarily_unavailable",
        lambda: False,
    )

    test_app = _build_hook_app(db_rls_enabled=True)
    token = _make_token(test_app, "33", "Operario", finca_id=4)

    with caplog.at_level(logging.ERROR, logger="app.utils.request_hooks"):
        resp = test_app.test_client().get(
            "/api/v1/probe",
            headers={"Authorization": f"Bearer {token}"},
        )

    assert resp.status_code == 503
    payload = resp.get_json()
    assert payload["error"]["code"] == "RLS_CONTEXT_ERROR"
    assert fake_session.rolled_back is True
    assert any(r.levelno >= logging.ERROR for r in caplog.records)
