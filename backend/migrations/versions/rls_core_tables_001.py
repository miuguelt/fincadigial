"""Habilita políticas RLS multi-tenant idempotentes en tablas principales.

Revision ID: rls_core_tables_001
Revises: regulatory001_sinigan_ica_pack

Nota de cadena Alembic:
    Esta revisión se encadena sobre ``regulatory001_sinigan_ica_pack`` para
    mantener un único head activo en el árbol de migraciones. Asegúrese de
    versionar ``regulatory001_sinigan_ica_pack.py`` junto con este archivo o
    antes de él en el control de versiones.
"""

from alembic import op
import sqlalchemy as sa

from app.utils.db_rls import (
    RLS_CORE_TABLES,
    build_table_rls_disable_sql,
    build_table_rls_policy_sql,
)


revision = "rls_core_tables_001"
down_revision = "regulatory001_sinigan_ica_pack"
branch_labels = None
depends_on = None


def _has_finca_column(inspector: sa.Inspector, table_name: str) -> bool:
    return "finca_id" in {col["name"] for col in inspector.get_columns(table_name)}


def upgrade() -> None:
    bind = op.get_bind()
    if bind.dialect.name != "postgresql":
        return

    inspector = sa.inspect(bind)
    for table_name in RLS_CORE_TABLES:
        if not inspector.has_table(table_name):
            continue
        if not _has_finca_column(inspector, table_name):
            continue
        for statement in build_table_rls_policy_sql(table_name):
            op.execute(sa.text(statement))


def downgrade() -> None:
    bind = op.get_bind()
    if bind.dialect.name != "postgresql":
        return

    inspector = sa.inspect(bind)
    for table_name in RLS_CORE_TABLES:
        if not inspector.has_table(table_name):
            continue
        for statement in build_table_rls_disable_sql(table_name):
            op.execute(sa.text(statement))
