"""Modelos Swagger (flask-restx) del namespace de autenticación."""

from flask_restx import fields


def register_auth_models(auth_ns) -> dict:
    """Registra y retorna los modelos Swagger en ``auth_ns``."""
    login_model = auth_ns.model(
        "Login",
        {
            # Raw permite número o string y evita errores de validación en Swagger UI.
            "identifier": fields.Raw(
                required=False,
                description="Email o número de identificación (campo principal) (string | number)",
                example="12345678",
            ),
            "identification": fields.Raw(
                required=False,
                description="Alias: número de identificación si no se envía identifier (string | number)",
                example="12345678",
            ),
            "email": fields.String(
                required=False,
                description="Alias: email si no se envía identifier",
                example="user@example.com",
            ),
            "password": fields.String(
                required=True, description="Contraseña", example="<TEST_PASSWORD>"
            ),
        },
    )

    user_info_model = auth_ns.model(
        "UserInfo",
        {
            "id": fields.Integer,
            "identification": fields.String,
            "fullname": fields.String,
            "email": fields.String,
            "role": fields.String,
            "status": fields.Boolean,
        },
    )

    login_response_model = auth_ns.model(
        "LoginResponse",
        {
            "message": fields.String,
            "user": fields.Nested(user_info_model),
            "access_token": fields.String,
        },
    )

    password_change_model = auth_ns.model(
        "PasswordChange",
        {
            "current_password": fields.String(
                required=True,
                description="Contrasena actual",
                example="<CURRENT_PASSWORD>",
            ),
            "new_password": fields.String(
                required=True,
                description="Nueva contrasena (minimo 8 caracteres, compleja)",
                example="<NEW_PASSWORD>",
            ),
        },
    )

    password_recover_model = auth_ns.model(
        "PasswordRecoverRequest",
        {
            "identifier": fields.Raw(
                required=False,
                description="Email o numero de identificacion",
                example="user@example.com",
            ),
            "email": fields.String(
                required=False,
                description="Alias: email del usuario",
                example="user@example.com",
            ),
            "identification": fields.Raw(
                required=False,
                description="Alias: numero de identificacion",
                example="12345678",
            ),
        },
    )

    password_reset_model = auth_ns.model(
        "PasswordReset",
        {
            "reset_token": fields.String(
                required=True,
                description="Token de recuperacion generado en /auth/recover",
            ),
            "new_password": fields.String(
                required=True,
                description="Nueva contrasena valida",
                example="<NEW_PASSWORD>",
            ),
        },
    )

    return {
        "login_model": login_model,
        "user_info_model": user_info_model,
        "login_response_model": login_response_model,
        "password_change_model": password_change_model,
        "password_recover_model": password_recover_model,
        "password_reset_model": password_reset_model,
    }
