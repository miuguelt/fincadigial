"""Helpers puros para claims JWT, normalización y enmascaramiento en auth."""

from datetime import timedelta
import flask


def mask_email(email: str) -> str:
    """Devuelve una versión enmascarada del correo para respuestas amigables."""
    try:
        local, domain = email.split("@", 1)
        if len(local) <= 2:
            masked_local = local[0] + "*" * max(len(local) - 1, 1)
        else:
            masked_local = local[0] + "*" * (len(local) - 2) + local[-1]
        return f"{masked_local}@{domain}"
    except Exception:
        return "***"


def normalize_identifier(identifier):
    """Normaliza ``identifier`` a tupla ``(str, email_lower, int_value)``."""
    identifier_str = None
    identifier_email = None
    identifier_int = None

    if isinstance(identifier, (int, float)):
        try:
            identifier_int = int(identifier)
            identifier_str = str(identifier_int)
        except Exception:
            identifier_str = str(identifier)
    elif isinstance(identifier, str):
        identifier_str = identifier.strip()
        if identifier_str:
            identifier_email = identifier_str.lower()
            if identifier_str.isdigit():
                try:
                    identifier_int = int(identifier_str)
                except Exception:
                    identifier_int = None

    return identifier_str, identifier_email, identifier_int


def user_id_to_lookup(user_id):
    """Convierte la identidad string del JWT a entero cuando es posible."""
    try:
        return int(user_id)
    except Exception:
        return user_id


def build_user_claims(user) -> dict:
    """Construye los claims multi-tenant incluidos en access y refresh tokens."""
    return {
        "id": user.id,
        "identification": user.identification,
        "role": getattr(user.role, "value", str(user.role)),
        "fullname": user.fullname,
        "finca_id": user.finca_id,
        "finca_type": getattr(user.finca.type, "value", str(user.finca.type))
        if user.finca and user.finca.type
        else "Educativa",
    }


def resolve_access_expires_seconds(default_delta: timedelta | None = None) -> int | None:
    """Obtiene la expiración del access token en segundos desde app.config."""
    expires_conf = flask.current_app.config.get("JWT_ACCESS_TOKEN_EXPIRES", default_delta)
    if isinstance(expires_conf, timedelta):
        return int(expires_conf.total_seconds())
    return None
