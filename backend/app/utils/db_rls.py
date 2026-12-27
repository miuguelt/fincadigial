"""Utilidades SQLAlchemy para Row-Level Security (RLS) en PostgreSQL.

Provee helpers opt-in para fijar el contexto multi-tenant por transacción
usando las variables de sesión locales ``app.current_finca_id`` y
``app.is_system_admin``. En dialectos no-PostgreSQL (por ejemplo SQLite en
pruebas unitarias), las funciones de aplicación operan como no-op seguro.
"""

from __future__ import annotations

from typing import Any

from sqlalchemy import text

RLS_CORE_TABLES: tuple[str, ...] = (
    "animals",
    "milk_production",
    "treatments",
    "vaccinations",
    "transactions",
    "sync_operations",
)

RLS_FINCA_SETTING = "app.current_finca_id"
RLS_ADMIN_SETTING = "app.is_system_admin"


def _validate_finca_id(finca_id: int | None) -> str:
    if finca_id is None:
        return ""
    if isinstance(finca_id, bool) or not isinstance(finca_id, int) or finca_id <= 0:
        raise ValueError(
            "finca_id debe ser un entero positivo o None para contexto RLS fail-closed."
        )
    return str(finca_id)


def _validate_table_name(table_name: str) -> str:
    if table_name not in RLS_CORE_TABLES:
        raise ValueError(
            f"La tabla '{table_name}' no está registrada en RLS_CORE_TABLES."
        )
    return table_name


def is_postgresql_session(session: Any) -> bool:
    """Indica si la sesión SQLAlchemy está enlazada a un motor PostgreSQL."""
    get_bind = getattr(session, "get_bind", None)
    if not callable(get_bind):
        return False
    try:
        bind = get_bind()
    except Exception:
        return False
    dialect = getattr(bind, "dialect", None)
    return getattr(dialect, "name", None) == "postgresql"


def build_rls_session_statements(
    finca_id: int | None, is_admin: bool = False
) -> list[tuple[str, dict[str, str]]]:
    """Construye sentencias parametrizadas equivalentes a ``SET LOCAL``.

    Usa ``set_config(name, value, true)`` porque PostgreSQL no admite
    parámetros enlazados en ``SET LOCAL`` mediante protocolo extendido. El
    tercer argumento ``true`` mantiene el mismo alcance estrictamente local a
    la transacción actual.
    """
    finca_value = _validate_finca_id(finca_id)
    if not isinstance(is_admin, bool):
        raise ValueError("is_admin debe ser un valor booleano.")
    admin_value = "true" if is_admin else "false"

    return [
        (
            f"SELECT set_config('{RLS_FINCA_SETTING}', :finca_id, true)",
            {"finca_id": finca_value},
        ),
        (
            f"SELECT set_config('{RLS_ADMIN_SETTING}', :is_admin, true)",
            {"is_admin": admin_value},
        ),
    ]


def apply_rls_session_context(
    session: Any, finca_id: int | None, is_admin: bool = False
) -> bool:
    """Aplica el contexto RLS en la transacción actual (opt-in seguro).

    Retorna ``True`` cuando se ejecutó sobre PostgreSQL y ``False`` cuando el
    dialecto no es PostgreSQL (no-op seguro en SQLite/pruebas).
    """
    statements = build_rls_session_statements(finca_id, is_admin=is_admin)
    if not is_postgresql_session(session):
        return False

    for sql, params in statements:
        session.execute(text(sql), params)
    return True


def build_table_rls_policy_sql(table_name: str) -> list[str]:
    """Genera el DDL idempotente de RLS para una tabla de ``RLS_CORE_TABLES``.

    No aplica ``FORCE ROW LEVEL SECURITY`` para mantener una adopción gradual:
    el propietario de la tabla (migraciones/bootstrap) conserva acceso mientras
    los roles operativos no propietarios quedan sujetos a las políticas.
    """
    safe_table = _validate_table_name(table_name)
    policy_name = f"rls_tenant_isolation_{safe_table}"
    predicate = (
        f"COALESCE(current_setting('{RLS_ADMIN_SETTING}', true), 'false') = 'true' "
        f"OR finca_id = NULLIF(current_setting('{RLS_FINCA_SETTING}', true), '')::integer"
    )
    return [
        f'ALTER TABLE "{safe_table}" ENABLE ROW LEVEL SECURITY',
        f'DROP POLICY IF EXISTS "{policy_name}" ON "{safe_table}"',
        (
            f'CREATE POLICY "{policy_name}" ON "{safe_table}" '
            f"USING ({predicate}) WITH CHECK ({predicate})"
        ),
    ]


def build_table_rls_disable_sql(table_name: str) -> list[str]:
    """Genera el DDL idempotente para revertir la política RLS de una tabla."""
    safe_table = _validate_table_name(table_name)
    policy_name = f"rls_tenant_isolation_{safe_table}"
    return [
        f'DROP POLICY IF EXISTS "{policy_name}" ON "{safe_table}"',
        f'ALTER TABLE "{safe_table}" DISABLE ROW LEVEL SECURITY',
    ]
