"""Configuración e inyección de rate limiting en recursos de autenticación."""

import logging
import flask

logger = logging.getLogger("app.namespaces.users.auth_namespace")


def apply_auth_rate_limits(app_limiter, resources: dict) -> None:
    """Aplica límites por endpoint y la exención de ``/auth/me`` sin doble envoltura."""
    if not app_limiter:
        return

    from app.utils.rate_limiter import (
        RATE_LIMIT_CONFIG,
        get_remote_address_with_forwarded,
        get_user_id,
    )

    auth_limits = RATE_LIMIT_CONFIG.get("auth", {}) or {}
    login_limit = auth_limits.get("login", "5 per minute")
    refresh_limit = auth_limits.get("refresh", "10 per minute")
    logout_limit = auth_limits.get("logout", "20 per minute")
    change_limit = auth_limits.get("change_password", "10 per hour")
    recover_limit = auth_limits.get("recover", "5 per hour")
    reset_limit = auth_limits.get("reset", "5 per hour")

    def login_key_func():
        try:
            ip = get_remote_address_with_forwarded()
        except Exception:
            ip = (
                (flask.request.remote_addr or "127.0.0.1")
                if flask.request
                else "127.0.0.1"
            )
        ident = None
        try:
            data = flask.request.get_json(silent=True) or {}
            ident = (
                data.get("identifier")
                or data.get("identification")
                or data.get("email")
            )
            if isinstance(ident, (int, float)):
                ident = str(int(ident))
            if isinstance(ident, str):
                ident = ident.strip().lower()
        except Exception:
            pass
        return f"{ip}|id:{ident or '-'}"

    login_cls = resources["login"]
    if hasattr(login_cls.post, "_rate_limit_applied"):
        return

    specs = (
        ("login", login_limit, login_key_func, "LoginResource.post"),
        ("refresh", refresh_limit, get_user_id, "RefreshTokenResource.post"),
        ("logout", logout_limit, get_user_id, "LogoutResource.post"),
        ("change_password", change_limit, get_user_id, "ChangePasswordResource.post"),
        (
            "recover",
            recover_limit,
            get_remote_address_with_forwarded,
            "PasswordRecoverResource.post",
        ),
        (
            "reset",
            reset_limit,
            get_remote_address_with_forwarded,
            "PasswordResetResource.post",
        ),
    )

    for key, limit_str, key_fn, label in specs:
        cls = resources[key]
        try:
            cls.post = app_limiter.limit(limit_str, key_func=key_fn)(cls.post)
            cls.post._rate_limit_applied = True
        except Exception:
            logger.exception("No se pudo aplicar rate limit a %s", label)

    current_user_cls = resources["me"]
    try:
        if not hasattr(current_user_cls.get, "_rate_limit_exempted"):
            current_user_cls.get = app_limiter.exempt(current_user_cls.get)
            current_user_cls.get._rate_limit_exempted = True
    except Exception:
        logger.exception(
            "No se pudo configurar la exención de rate limit para CurrentUserResource.get"
        )
