"""Helpers puros de identidad JWT y claims multi-finca."""

from flask_jwt_extended import get_jwt_identity

from app.utils.response_handler import APIResponse

ADMIN_ROLES = frozenset({"Administrador", "Propietario"})


def parse_jwt_user_id() -> tuple[int | None, tuple | None]:
    """Obtiene el ID entero del usuario JWT o una respuesta de error 400."""
    raw_user_id = get_jwt_identity()
    try:
        return int(raw_user_id), None
    except (ValueError, TypeError):
        return None, APIResponse.error("ID de usuario inválido", status_code=400)


def build_finca_claims(user, target_finca, role_in_finca: str | None) -> dict:
    """Construye los claims JWT actualizados al cambiar de finca activa."""
    return {
        "id": user.id,
        "identification": user.identification,
        "role": role_in_finca or user.role.value,
        "fullname": user.fullname,
        "finca_id": target_finca.id,
        "finca_type": target_finca.type.value if target_finca.type else "Educativa",
    }
