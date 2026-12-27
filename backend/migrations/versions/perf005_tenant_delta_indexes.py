"""Agrega índices compuestos multi-tenant de delta sync en tablas principales.

Revision ID: perf005_tenant_delta_indexes
Revises: rls_core_tables_001

Crea de forma idempotente el índice ``(finca_id, is_deleted, updated_at)`` en
las 7 tablas de prioridad alta identificadas en
``docs/architecture/tenant-indexes-audit.md``:
- ``animals``
- ``milk_production``
- ``treatments``
- ``vaccinations``
- ``control``
- ``transactions``
- ``sync_operations``

Nota de cadena Alembic:
    Se encadena sobre ``rls_core_tables_001`` (que a su vez depende de
    ``regulatory001_sinigan_ica_pack``) para mantener un único head activo.
"""

from alembic import op
import sqlalchemy as sa


revision = "perf005_tenant_delta_indexes"
down_revision = "rls_core_tables_001"
branch_labels = None
depends_on = None

INDEX_COLUMNS: tuple[str, ...] = ("finca_id", "is_deleted", "updated_at")

TENANT_DELTA_INDEXES: tuple[tuple[str, str], ...] = (
    ("animals", "ix_animals_finca_del_updated"),
    ("milk_production", "ix_milk_production_finca_del_updated"),
    ("treatments", "ix_treatments_finca_del_updated"),
    ("vaccinations", "ix_vaccinations_finca_del_updated"),
    ("control", "ix_control_finca_del_updated"),
    ("transactions", "ix_transactions_finca_del_updated"),
    ("sync_operations", "ix_sync_operations_finca_del_updated"),
)


def _existing_columns(inspector: sa.Inspector, table_name: str) -> set[str]:
    return {col["name"] for col in inspector.get_columns(table_name)}


def _existing_indexes(inspector: sa.Inspector, table_name: str) -> set[str]:
    return {idx["name"] for idx in inspector.get_indexes(table_name) if idx.get("name")}


def build_create_index_sql(table_name: str, index_name: str) -> str:
    """Construye el DDL idempotente de creación de índice para PostgreSQL."""
    cols = ", ".join(INDEX_COLUMNS)
    return f'CREATE INDEX IF NOT EXISTS "{index_name}" ON "{table_name}" ({cols})'


def build_drop_index_sql(index_name: str) -> str:
    """Construye el DDL idempotente de eliminación de índice para PostgreSQL."""
    return f'DROP INDEX IF EXISTS "{index_name}"'


def upgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    is_postgres = bind.dialect.name == "postgresql"
    required_cols = set(INDEX_COLUMNS)

    for table_name, index_name in TENANT_DELTA_INDEXES:
        if not inspector.has_table(table_name):
            continue
        if not (required_cols <= _existing_columns(inspector, table_name)):
            continue
        if index_name in _existing_indexes(inspector, table_name):
            continue
        if is_postgres:
            op.execute(sa.text(build_create_index_sql(table_name, index_name)))
        else:
            op.create_index(
                index_name,
                table_name,
                list(INDEX_COLUMNS),
                unique=False,
            )


def downgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    is_postgres = bind.dialect.name == "postgresql"

    for table_name, index_name in reversed(TENANT_DELTA_INDEXES):
        if not inspector.has_table(table_name):
            continue
        if is_postgres:
            op.execute(sa.text(build_drop_index_sql(index_name)))
        elif index_name in _existing_indexes(inspector, table_name):
            op.drop_index(index_name, table_name=table_name)
