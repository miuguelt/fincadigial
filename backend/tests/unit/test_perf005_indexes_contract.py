"""Pruebas de contrato para la migración perf005_tenant_delta_indexes."""

from __future__ import annotations

import importlib.util
from pathlib import Path
from types import SimpleNamespace
from typing import Any

import sqlalchemy as sa
from alembic.config import Config
from alembic.migration import MigrationContext
from alembic.operations import Operations
from alembic.script import ScriptDirectory

from app.models.animals import Animals
from app.models.control import Control
from app.models.financial import Transaction
from app.models.milk_production import MilkProduction
from app.models.sync import SyncOperation
from app.models.treatments import Treatments
from app.models.vaccinations import Vaccinations


BACKEND_ROOT = Path(__file__).resolve().parents[2]
ALEMBIC_INI = BACKEND_ROOT / "migrations" / "alembic.ini"
MIGRATION_PATH = (
    BACKEND_ROOT / "migrations" / "versions" / "perf005_tenant_delta_indexes.py"
)

TARGET_MODELS = (
    Animals,
    MilkProduction,
    Treatments,
    Vaccinations,
    Control,
    Transaction,
    SyncOperation,
)


def _load_migration():
    spec = importlib.util.spec_from_file_location(
        "perf005_tenant_delta_indexes", MIGRATION_PATH
    )
    assert spec is not None and spec.loader is not None
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def _create_delta_table(metadata: sa.MetaData, table_name: str, *, include_updated: bool = True) -> None:
    cols = [
        sa.Column("id", sa.Integer, primary_key=True),
        sa.Column("finca_id", sa.Integer, nullable=False),
        sa.Column("is_deleted", sa.Boolean, nullable=False, server_default=sa.text("false")),
    ]
    if include_updated:
        cols.append(sa.Column("updated_at", sa.DateTime, nullable=False))
    sa.Table(table_name, metadata, *cols)


def test_alembic_has_single_head_at_perf005():
    config = Config(str(ALEMBIC_INI))
    script_dir = ScriptDirectory.from_config(config)
    heads = script_dir.get_heads()

    assert heads == ["perf005_tenant_delta_indexes"]
    rev = script_dir.get_revision("perf005_tenant_delta_indexes")
    assert rev is not None
    assert rev.down_revision == "rls_core_tables_001"


def test_all_target_models_have_required_delta_columns():
    migration = _load_migration()
    expected_map = dict(migration.TENANT_DELTA_INDEXES)
    required_cols = set(migration.INDEX_COLUMNS)

    assert required_cols == {"finca_id", "is_deleted", "updated_at"}
    assert len(expected_map) == len(TARGET_MODELS)
    assert len(set(expected_map.values())) == len(TARGET_MODELS)

    for model_cls in TARGET_MODELS:
        table_name = model_cls.__tablename__
        assert table_name in expected_map
        assert len(expected_map[table_name]) <= 63
        model_cols = {col.name for col in model_cls.__table__.columns}
        assert required_cols <= model_cols


def test_upgrade_and_downgrade_are_idempotent_on_sqlite(tmp_path: Path, monkeypatch):
    migration = _load_migration()
    db_file = tmp_path / "perf005_probe.db"
    engine = sa.create_engine(f"sqlite:///{db_file}")
    metadata = sa.MetaData()
    for table_name, _index_name in migration.TENANT_DELTA_INDEXES:
        _create_delta_table(metadata, table_name)

    try:
        with engine.begin() as connection:
            metadata.create_all(connection)
            monkeypatch.setattr(
                migration,
                "op",
                Operations(MigrationContext.configure(connection)),
            )

            migration.upgrade()
            migration.upgrade()

            inspector = sa.inspect(connection)
            for table_name, index_name in migration.TENANT_DELTA_INDEXES:
                indexes = {idx["name"]: idx for idx in inspector.get_indexes(table_name)}
                assert index_name in indexes
                assert indexes[index_name]["column_names"] == [
                    "finca_id",
                    "is_deleted",
                    "updated_at",
                ]

            migration.downgrade()
            migration.downgrade()

            inspector = sa.inspect(connection)
            for table_name, index_name in migration.TENANT_DELTA_INDEXES:
                names = {idx["name"] for idx in inspector.get_indexes(table_name)}
                assert index_name not in names
    finally:
        engine.dispose()


def test_upgrade_skips_missing_table_or_missing_columns_on_sqlite(monkeypatch):
    migration = _load_migration()
    engine = sa.create_engine("sqlite:///:memory:")
    metadata = sa.MetaData()
    # Solo animals válida; transactions sin updated_at; resto ausentes.
    _create_delta_table(metadata, "animals", include_updated=True)
    _create_delta_table(metadata, "transactions", include_updated=False)

    try:
        with engine.begin() as connection:
            metadata.create_all(connection)
            monkeypatch.setattr(
                migration,
                "op",
                Operations(MigrationContext.configure(connection)),
            )
            migration.upgrade()

            inspector = sa.inspect(connection)
            animal_idx = {idx["name"] for idx in inspector.get_indexes("animals")}
            tx_idx = {idx["name"] for idx in inspector.get_indexes("transactions")}
            assert "ix_animals_finca_del_updated" in animal_idx
            assert "ix_transactions_finca_del_updated" not in tx_idx

            migration.downgrade()
            inspector = sa.inspect(connection)
            animal_idx = {idx["name"] for idx in inspector.get_indexes("animals")}
            assert "ix_animals_finca_del_updated" not in animal_idx
    finally:
        engine.dispose()


def test_postgres_sql_contract_uses_if_not_exists_and_if_exists(monkeypatch):
    migration = _load_migration()
    executed_sql: list[str] = []

    class FakeInspector:
        def has_table(self, table_name: str) -> bool:
            return table_name in {"animals", "control", "transactions", "milk_production"}

        def get_columns(self, table_name: str) -> list[dict[str, str]]:
            if table_name == "transactions":
                return [{"name": "id"}, {"name": "finca_id"}, {"name": "is_deleted"}]
            return [
                {"name": "id"},
                {"name": "finca_id"},
                {"name": "is_deleted"},
                {"name": "updated_at"},
            ]

        def get_indexes(self, table_name: str) -> list[dict[str, Any]]:
            if table_name == "milk_production":
                return [{"name": "ix_milk_production_finca_del_updated"}]
            return []

    class FakeOp:
        def get_bind(self) -> Any:
            return SimpleNamespace(dialect=SimpleNamespace(name="postgresql"))

        def execute(self, statement: Any) -> None:
            executed_sql.append(str(statement))

    monkeypatch.setattr(migration, "op", FakeOp())
    monkeypatch.setattr(migration.sa, "inspect", lambda _bind: FakeInspector())

    migration.upgrade()
    assert executed_sql == [
        'CREATE INDEX IF NOT EXISTS "ix_animals_finca_del_updated" ON "animals" (finca_id, is_deleted, updated_at)',
        'CREATE INDEX IF NOT EXISTS "ix_control_finca_del_updated" ON "control" (finca_id, is_deleted, updated_at)',
    ]

    executed_sql.clear()
    migration.downgrade()
    assert executed_sql == [
        'DROP INDEX IF EXISTS "ix_transactions_finca_del_updated"',
        'DROP INDEX IF EXISTS "ix_control_finca_del_updated"',
        'DROP INDEX IF EXISTS "ix_milk_production_finca_del_updated"',
        'DROP INDEX IF EXISTS "ix_animals_finca_del_updated"',
    ]
