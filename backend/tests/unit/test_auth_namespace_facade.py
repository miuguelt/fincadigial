"""Pruebas de contrato de la fachada ``auth_namespace`` y sus submódulos."""

from app.namespaces.users import auth_namespace
from app.namespaces.users.auth_parts.helpers import (
    mask_email,
    normalize_identifier,
    user_id_to_lookup,
)
from app.namespaces.users.auth_parts.rate_limiting import apply_auth_rate_limits


class _FakeLimiter:
    """Doble tipado de Flask-Limiter para verificar envolturas y exención."""

    def __init__(self):
        self.limits: list[str] = []
        self.exempt_calls: int = 0

    def limit(self, limit_str: str, key_func=None):
        self.limits.append(limit_str)

        def _decorator(fn):
            def _wrapped(*args, **kwargs):
                return fn(*args, **kwargs)

            _wrapped.__name__ = getattr(fn, "__name__", "wrapped")
            return _wrapped

        return _decorator

    def exempt(self, fn):
        self.exempt_calls += 1
        return fn


def test_auth_namespace_routes_and_exports_preserved():
    assert auth_namespace.auth_ns.name == "auth"
    assert auth_namespace.auth_ns.path == "/auth"

    registered_routes = {
        tuple(resource.urls) for resource in auth_namespace.auth_ns.resources
    }
    expected_routes = {
        ("/login",),
        ("/refresh",),
        ("/logout",),
        ("/me",),
        ("/change-password",),
        ("/recover",),
        ("/reset-password",),
        ("/dev-users",),
    }
    assert expected_routes.issubset(registered_routes)

    for symbol in (
        "auth_ns",
        "set_limiter",
        "_mask_email",
        "login_model",
        "user_info_model",
        "login_response_model",
        "password_change_model",
        "password_recover_model",
        "password_reset_model",
        "LoginResource",
        "RefreshTokenResource",
        "LogoutResource",
        "CurrentUserResource",
        "ChangePasswordResource",
        "PasswordRecoverResource",
        "PasswordResetResource",
        "DevUsersResource",
    ):
        assert hasattr(auth_namespace, symbol), f"Falta símbolo público {symbol}"


def test_auth_helpers_behavior():
    assert mask_email("miguel@villaluz.co") == "m****l@villaluz.co"
    assert mask_email("ab@villaluz.co") == "a*@villaluz.co"
    assert mask_email("invalido") == "***"

    assert normalize_identifier(12345) == ("12345", None, 12345)
    assert normalize_identifier("  USER@Example.COM ") == (
        "USER@Example.COM",
        "user@example.com",
        None,
    )
    assert normalize_identifier("987654") == ("987654", "987654", 987654)
    assert user_id_to_lookup("42") == 42
    assert user_id_to_lookup("abc") == "abc"


def test_apply_auth_rate_limits_is_idempotent():
    class _DummyLogin:
        def post(self):
            return "login"

    class _DummyRefresh:
        def post(self):
            return "refresh"

    class _DummyLogout:
        def post(self):
            return "logout"

    class _DummyChange:
        def post(self):
            return "change"

    class _DummyRecover:
        def post(self):
            return "recover"

    class _DummyReset:
        def post(self):
            return "reset"

    class _DummyMe:
        def get(self):
            return "me"

    resources = {
        "login": _DummyLogin,
        "refresh": _DummyRefresh,
        "logout": _DummyLogout,
        "change_password": _DummyChange,
        "recover": _DummyRecover,
        "reset": _DummyReset,
        "me": _DummyMe,
    }
    fake_limiter = _FakeLimiter()
    apply_auth_rate_limits(fake_limiter, resources)
    first_count = len(fake_limiter.limits)
    assert first_count == 6
    assert fake_limiter.exempt_calls == 1
    assert getattr(_DummyLogin.post, "_rate_limit_applied", False) is True
    assert getattr(_DummyMe.get, "_rate_limit_exempted", False) is True

    # Segunda invocación no debe envolver dos veces.
    apply_auth_rate_limits(fake_limiter, resources)
    assert len(fake_limiter.limits) == first_count
    assert fake_limiter.exempt_calls == 1


def test_dev_users_blocked_in_production(app, monkeypatch):
    monkeypatch.setenv("FLASK_ENV", "production")
    resp = app.test_client().get("/api/v1/auth/dev-users")
    assert resp.status_code == 403
