"""Pruebas unitarias del contrato RLS PostgreSQL y cadena Alembic."""

from __future__ import annotations

import importlib.util
from pathlib import Path
from types import SimpleNamespace
from typing import Any

import pytest
import sqlalchemy as sa
from alembic.config import Config
from alembic.migration import MigrationContext
from alembic.operations import Operations
from alembic.script import ScriptDirectory
from sqlalchemy.orm import Session

from app.utils.db_rls import (
    RLS_ADMIN_SETTING,
    RLS_CORE_TABLES,
    RLS_FINCA_SETTING,
    apply_rls_session_context,
    build_rls_session_statements,
    build_table_rls_disable_sql,
    build_table_rls_policy_sql,
    is_postgresql_session,
)


BACKEND_ROOT = Path(__file__).resolve().parents[2]
ALEMBIC_INI = BACKEND_ROOT / "migrations" / "alembic.ini"
RLS_MIGRATION_PATH = (
    BACKEND_ROOT / "migrations" / "versions" / "rls_core_tables_001.py"
)


class FakePostgresSession:
    """Doble tipado de sesión SQLAlchemy con dialecto PostgreSQL."""

    def __init__(self) -> None:
        self.executed: list[tuple[str, dict[str, Any]]] = []

    def get_bind(self) -> Any:
        return SimpleNamespace(dialect=SimpleNamespace(name="postgresql"))

    def execute(self, statement: Any, params: dict[str, Any]) -> None:
        self.executed.append((str(statement), dict(params)))


def _load_rls_migration():
    spec = importlib.util.spec_from_file_location(
        "rls_core_tables_001", RLS_MIGRATION_PATH
    )
    assert spec is not None and spec.loader is not None
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


# ---------------------------------------------------------------------------
# Tier 1: contratos SQL y validación estricta
# ---------------------------------------------------------------------------


def test_rls_core_tables_matches_expected_contract():
    assert RLS_CORE_TABLES == (
        "animals",
        "milk_production",
        "treatments",
        "vaccinations",
        "transactions",
        "sync_operations",
    )


def test_build_rls_session_statements_for_tenant_admin_and_fail_closed():
    tenant_sql = build_rls_session_statements(finca_id=12, is_admin=False)
    assert tenant_sql == [
        (
            f"SELECT set_config('{RLS_FINCA_SETTING}', :finca_id, true)",
            {"finca_id": "12"},
        ),
        (
            f"SELECT set_config('{RLS_ADMIN_SETTING}', :is_admin, true)",
            {"is_admin": "false"},
        ),
    ]

    admin_sql = build_rls_session_statements(finca_id=None, is_admin=True)
    assert admin_sql[0][1] == {"finca_id": ""}
    assert admin_sql[1][1] == {"is_admin": "true"}


@pytest.mark.parametrize("bad_finca", [0, -1, True, False, "12"])
def test_build_rls_session_statements_rejects_invalid_finca_id(bad_finca):
    with pytest.raises(ValueError, match="finca_id"):
        build_rls_session_statements(finca_id=bad_finca)  # type: ignore[arg-type]


def test_build_rls_session_statements_rejects_non_bool_admin_flag():
    with pytest.raises(ValueError, match="is_admin"):
        build_rls_session_statements(finca_id=1, is_admin="true")  # type: ignore[arg-type]


def test_build_table_rls_policy_sql_is_idempotent_and_rejects_unknown_tables():
    stmts = build_table_rls_policy_sql("animals")
    assert stmts[0] == 'ALTER TABLE "animals" ENABLE ROW LEVEL SECURITY'
    assert stmts[1] == 'DROP POLICY IF EXISTS "rls_tenant_isolation_animals" ON "animals"'
    assert "CREATE POLICY \"rls_tenant_isolation_animals\" ON \"animals\"" in stmts[2]
    assert "app.current_finca_id" in stmts[2]
    assert "app.is_system_admin" in stmts[2]
    assert "WITH CHECK" in stmts[2]

    disable_stmts = build_table_rls_disable_sql("animals")
    assert disable_stmts == [
        'DROP POLICY IF EXISTS "rls_tenant_isolation_animals" ON "animals"',
        'ALTER TABLE "animals" DISABLE ROW LEVEL SECURITY',
    ]

    with pytest.raises(ValueError, match="RLS_CORE_TABLES"):
        build_table_rls_policy_sql("animals; DROP TABLE animals;--")


# ---------------------------------------------------------------------------
# Tier 2/3: SQLite no-op real y simulación PostgreSQL tipada
# ---------------------------------------------------------------------------


def test_apply_rls_session_context_is_safe_noop_on_sqlite():
    engine = sa.create_engine("sqlite:///:memory:")
    try:
        with Session(engine) as session:
            assert is_postgresql_session(session) is False
            assert apply_rls_session_context(session, finca_id=5) is False
            with pytest.raises(ValueError, match="finca_id"):
                apply_rls_session_context(session, finca_id=-3)
    finally:
        engine.dispose()


def test_is_postgresql_session_handles_missing_or_failing_bind():
    assert is_postgresql_session(object()) is False

    class FailingBindSession:
        def get_bind(self):
            raise RuntimeError("bind unavailable")

    assert is_postgresql_session(FailingBindSession()) is False


def test_apply_rls_session_context_executes_parameterized_set_config_on_postgres():
    fake_session = FakePostgresSession()
    assert is_postgresql_session(fake_session) is True

    applied = apply_rls_session_context(fake_session, finca_id=9, is_admin=False)

    assert applied is True
    assert fake_session.executed == [
        (
            "SELECT set_config('app.current_finca_id', :finca_id, true)",
            {"finca_id": "9"},
        ),
        (
            "SELECT set_config('app.is_system_admin', :is_admin, true)",
            {"is_admin": "false"},
        ),
    ]


# ---------------------------------------------------------------------------
# Cadena Alembic y comportamiento de la migración rls_core_tables_001
# ---------------------------------------------------------------------------


def test_alembic_has_single_head_including_rls_core_tables_001():
    config = Config(str(ALEMBIC_INI))
    script_dir = ScriptDirectory.from_config(config)
    heads = script_dir.get_heads()

    assert len(heads) == 1
    rev = script_dir.get_revision("rls_core_tables_001")
    assert rev is not None
    assert rev.down_revision == "regulatory001_sinigan_ica_pack"
    lineage = {item.revision for item in script_dir.walk_revisions(head=heads[0])}
    assert "rls_core_tables_001" in lineage


def test_rls_migration_is_safe_noop_on_sqlite(monkeypatch):
    migration = _load_rls_migration()
    engine = sa.create_engine("sqlite:///:memory:")
    try:
        with engine.begin() as connection:
            monkeypatch.setattr(
                migration,
                "op",
                Operations(MigrationContext.configure(connection)),
            )
            migration.upgrade()
            migration.downgrade()
    finally:
        engine.dispose()


def test_rls_migration_only_targets_existing_tables_with_finca_id_on_postgres(
    monkeypatch,
):
    migration = _load_rls_migration()
    executed_sql: list[str] = []

    class FakeInspector:
        def has_table(self, table_name: str) -> bool:
            return table_name in {"animals", "milk_production", "transactions"}

        def get_columns(self, table_name: str) -> list[dict[str, str]]:
            if table_name == "transactions":
                # Simula esquema legado sin finca_id
                return [{"name": "id"}]
            return [{"name": "id"}, {"name": "finca_id"}]

    class FakeOp:
        def get_bind(self) -> Any:
            return SimpleNamespace(dialect=SimpleNamespace(name="postgresql"))

        def execute(self, statement: Any) -> None:
            executed_sql.append(str(statement))

    monkeypatch.setattr(migration, "op", FakeOp())
    monkeypatch.setattr(migration.sa, "inspect", lambda _bind: FakeInspector())

    migration.upgrade()

    assert any('ALTER TABLE "animals" ENABLE ROW LEVEL SECURITY' in s for s in executed_sql)
    assert any(
        'ALTER TABLE "milk_production" ENABLE ROW LEVEL SECURITY' in s
        for s in executed_sql
    )
    assert not any('"transactions"' in s for s in executed_sql)
    assert not any('"treatments"' in s for s in executed_sql)

    executed_sql.clear()
    migration.downgrade()
    assert any('DISABLE ROW LEVEL SECURITY' in s and '"animals"' in s for s in executed_sql)
    assert any(
        'DISABLE ROW LEVEL SECURITY' in s and '"milk_production"' in s
        for s in executed_sql
    )
    assert not any('"treatments"' in s for s in executed_sql)
