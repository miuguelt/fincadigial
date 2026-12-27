"""Namespace de autenticación y autorización (fachada compacta).

Los modelos Swagger, helpers de claims, rate limiting y handlers residen en
``app.namespaces.users.auth_parts``; este módulo preserva intactos ``auth_ns``,
``set_limiter``, las rutas HTTP y todos los símbolos públicos.
"""

import logging

from flask_jwt_extended import jwt_required
from flask_restx import Namespace, Resource

from app.namespaces.users.auth_parts.helpers import mask_email as _mask_email
from app.namespaces.users.auth_parts.models import register_auth_models
from app.namespaces.users.auth_parts.password_handlers import (
    handle_change_password,
    handle_dev_users,
    handle_recover_password,
    handle_reset_password,
)
from app.namespaces.users.auth_parts.rate_limiting import apply_auth_rate_limits
from app.namespaces.users.auth_parts.session_handlers import (
    handle_current_user,
    handle_login,
    handle_logout,
    handle_refresh,
)

# Crear el namespace
auth_ns = Namespace(
    "auth", description="🔐 Autenticación y Autorización Optimizada", path="/auth"
)

logger = logging.getLogger(__name__)
limiter = None

# --- Modelos de Datos para Documentación ---
_models = register_auth_models(auth_ns)
login_model = _models["login_model"]
user_info_model = _models["user_info_model"]
login_response_model = _models["login_response_model"]
password_change_model = _models["password_change_model"]
password_recover_model = _models["password_recover_model"]
password_reset_model = _models["password_reset_model"]


# --- Rutas de Autenticación ---


@auth_ns.route("/login")
class LoginResource(Resource):
    @auth_ns.doc(
        "login_user",
        description="Autenticar usuario y generar tokens JWT. Acepta campos: identifier | identification | email",
    )
    @auth_ns.expect(login_model)
    def post(self):
        """Autenticar usuario y generar tokens JWT. Devuelve cookies HttpOnly y access_token en body."""
        return handle_login()


@auth_ns.route("/refresh")
class RefreshTokenResource(Resource):
    @staticmethod
    def _perform_refresh():
        """Lógica compartida para POST/GET con manejo explícito de errores JWT/CSRF."""
        return handle_refresh()

    @auth_ns.doc("refresh_token")
    def post(self):
        """Renovar access token usando refresh token (POST)."""
        return self._perform_refresh()


@auth_ns.route("/logout")
class LogoutResource(Resource):
    @auth_ns.doc("logout_user")
    def post(self):
        """Cerrar sesión y limpiar cookies JWT."""
        return handle_logout()


@auth_ns.route("/me")
class CurrentUserResource(Resource):
    @auth_ns.doc(
        "get_current_user", description="Obtener información del usuario autenticado."
    )
    @jwt_required()
    def get(self):
        """Obtener información del usuario actual."""
        return handle_current_user()


@auth_ns.route("/change-password")
class ChangePasswordResource(Resource):
    @auth_ns.doc(
        "change_password",
        description="Actualizar la contrasena del usuario autenticado.",
    )
    @auth_ns.expect(password_change_model)
    @jwt_required()
    def post(self):
        """Actualiza la contraseña del usuario autenticado."""
        return handle_change_password()


@auth_ns.route("/recover")
class PasswordRecoverResource(Resource):
    @auth_ns.doc(
        "recover_password",
        description="Enviar correo con enlace de recuperacion y generar token temporal para recuperar la contrasena.",
    )
    @auth_ns.expect(password_recover_model)
    def post(self):
        """Solicita recuperación de contraseña por correo."""
        return handle_recover_password()


@auth_ns.route("/reset-password")
class PasswordResetResource(Resource):
    @auth_ns.doc(
        "reset_password",
        description="Restablecer contrasena usando el token generado en /auth/recover.",
    )
    @auth_ns.expect(password_reset_model)
    def post(self):
        """Restablece la contraseña mediante token temporal."""
        return handle_reset_password()


@auth_ns.route("/dev-users")
class DevUsersResource(Resource):
    @auth_ns.doc(
        "dev_users_list",
        responses={
            200: "Lista de usuarios de prueba para desarrollo",
            403: "No disponible en entorno de producción",
        },
    )
    def get(self):
        """Lista de usuarios y roles de prueba disponibles (Solo en desarrollo/pruebas)."""
        return handle_dev_users()


def set_limiter(app_limiter):
    """Configurar el limiter después de la inicialización de la app y aplicar límites por endpoint."""
    global limiter
    limiter = app_limiter
    try:
        apply_auth_rate_limits(
            app_limiter,
            {
                "login": LoginResource,
                "refresh": RefreshTokenResource,
                "logout": LogoutResource,
                "change_password": ChangePasswordResource,
                "recover": PasswordRecoverResource,
                "reset": PasswordResetResource,
                "me": CurrentUserResource,
            },
        )
    except Exception as exc:
        logger.warning(
            f"No se pudo configurar/aplicar rate limiting en auth_namespace: {exc}",
            exc_info=True,
        )


__all__ = [
    "ChangePasswordResource",
    "CurrentUserResource",
    "DevUsersResource",
    "LoginResource",
    "LogoutResource",
    "PasswordRecoverResource",
    "PasswordResetResource",
    "RefreshTokenResource",
    "_mask_email",
    "auth_ns",
    "login_model",
    "login_response_model",
    "password_change_model",
    "password_recover_model",
    "password_reset_model",
    "set_limiter",
    "user_info_model",
]
