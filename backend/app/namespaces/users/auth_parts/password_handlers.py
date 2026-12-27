"""Handlers de contraseña y utilidades de usuarios de desarrollo."""

from datetime import timedelta
import logging
import os

import flask
from flask_jwt_extended import (
    create_refresh_token,
    decode_token,
    get_jwt,
    get_jwt_identity,
)
from flask_jwt_extended.exceptions import JWTExtendedException
from sqlalchemy.orm import joinedload

from app import db
from app.models.user import User
from app.namespaces.users.auth_parts.helpers import mask_email, user_id_to_lookup
from app.utils.email_service import build_password_reset_link, send_email
from app.utils.response_handler import APIResponse
from app.utils.security_logger import log_admin_action
from app.utils.token_blocklist import mark_token_revoked
from app.utils.validators import ValidationError as ValidatorError, validate_password

logger = logging.getLogger("app.namespaces.users.auth_namespace")


def handle_change_password():
    """Actualiza la contraseña del usuario autenticado y revoca sus tokens."""
    data = flask.request.get_json() or {}
    current_password = data.get("current_password")
    new_password = data.get("new_password")

    if not current_password or not new_password:
        return APIResponse.validation_error(
            {"current_password": "Requerido", "new_password": "Requerido"}
        )

    try:
        validate_password(new_password, field_name="new_password")
    except ValidatorError as ve:
        return APIResponse.validation_error({ve.field or "new_password": ve.message})

    try:
        user = (
            User.query.options(joinedload(User.finca))
            .filter(User.id == user_id_to_lookup(get_jwt_identity()))
            .first()
        )
        if not user:
            return APIResponse.not_found("Usuario")
        if not user.status:
            return APIResponse.error("Usuario inactivo", status_code=403)
        if not user.check_password(current_password):
            return APIResponse.unauthorized("Contrasena actual incorrecta")
        if user.check_password(new_password):
            return APIResponse.validation_error(
                {"new_password": "La nueva contrasena no puede ser igual a la actual"}
            )

        user.set_password(new_password)
        db.session.add(user)
        db.session.commit()

        try:
            mark_token_revoked(get_jwt())
            refresh_cookie_name = flask.current_app.config.get(
                "JWT_REFRESH_COOKIE_NAME", "refresh_token_cookie"
            )
            refresh_token = flask.request.cookies.get(refresh_cookie_name)
            if refresh_token:
                mark_token_revoked(decode_token(refresh_token))
        except Exception as revoke_err:
            logger.debug(
                "No se pudo revocar tokens en cambio de contrasena: %s", revoke_err
            )

        try:
            log_admin_action(
                user.id,
                "PASSWORD_CHANGE",
                "User",
                user.id,
                changes={"self_service": True},
            )
        except Exception:
            logger.debug(
                "No se pudo registrar log de cambio de contrasena", exc_info=True
            )

        return APIResponse.success(
            message="Contrasena actualizada correctamente",
            data={"should_clear_auth": True},
        )
    except Exception as e:
        logger.error(
            f"Error actualizando contrasena para usuario {get_jwt_identity()}: {e}",
            exc_info=True,
        )
        db.session.rollback()
        return APIResponse.error(
            "Error al actualizar contrasena",
            status_code=500,
            details={"error": str(e)},
        )


def handle_recover_password():
    """Genera un token temporal y envía enlace de recuperación por correo."""
    data = flask.request.get_json() or {}
    identifier = (
        data.get("identifier") or data.get("email") or data.get("identification")
    )
    if isinstance(identifier, (int, float)):
        identifier = str(int(identifier))

    if not identifier:
        return APIResponse.validation_error(
            {"identifier": "Se requiere email o identificacion"}
        )

    user = User.query.filter(
        (User.email == identifier) | (User.identification == identifier)
    ).first()
    if not user:
        return APIResponse.not_found("Usuario")
    if not user.status:
        return APIResponse.error("Usuario inactivo", status_code=403)

    minutes_conf = flask.current_app.config.get("PASSWORD_RESET_TOKEN_MINUTES", 15)
    try:
        minutes_conf = int(minutes_conf)
    except Exception:
        minutes_conf = 15
    expires_delta = timedelta(minutes=minutes_conf)

    reset_token = create_refresh_token(
        identity=str(user.id),
        additional_claims={"purpose": "password_reset", "email": user.email},
        expires_delta=expires_delta,
    )
    reset_link = build_password_reset_link(reset_token)
    if not reset_link:
        logger.error(
            "No se pudo construir enlace de recuperacion para usuario %s", user.id
        )
        return APIResponse.error(
            "No se pudo generar enlace de recuperacion", status_code=500
        )

    expires_in = int(expires_delta.total_seconds())
    minutes_value = max(int(expires_in / 60), 1)
    display_name = user.fullname or "usuario"
    email_subject = "Recuperacion de contrasena"
    email_text = (
        f"Hola {display_name},\n\n"
        "Recibimos una solicitud para restablecer tu contrasena.\n"
        f"Abre este enlace para continuar:\n{reset_link}\n\n"
        f"Este enlace expira en {minutes_value} minutos.\n"
        "Si no solicitaste este cambio, puedes ignorar este correo.\n"
    )
    email_html = (
        f"<p>Hola {display_name},</p>"
        "<p>Recibimos una solicitud para restablecer tu contrasena.</p>"
        f'<p><a href="{reset_link}">Restablecer contrasena</a></p>'
        f"<p>Este enlace expira en {minutes_value} minutos.</p>"
        "<p>Si no solicitaste este cambio, puedes ignorar este correo.</p>"
    )

    sent, send_err = send_email(
        to_email=user.email,
        subject=email_subject,
        body_text=email_text,
        body_html=email_html,
    )
    if not sent:
        logger.error("No se pudo enviar correo de recuperacion: %s", send_err)
        return APIResponse.error(
            "No se pudo enviar el correo de recuperacion", status_code=500
        )

    try:
        log_admin_action(
            user.id,
            "PASSWORD_RESET_REQUEST",
            "User",
            user.id,
            changes={"via": "recover_endpoint", "email_sent": True},
        )
    except Exception:
        logger.debug(
            "No se pudo registrar log de solicitud de recuperacion", exc_info=True
        )

    response_data = {
        "expires_in": expires_in,
        "email_hint": mask_email(user.email),
        "email_sent": True,
    }
    if flask.current_app.config.get("TESTING"):
        response_data["reset_token"] = reset_token

    return APIResponse.success(
        message="Correo de recuperacion enviado", data=response_data
    )


def handle_reset_password():
    """Restablece la contraseña validando el token de propósito ``password_reset``."""
    data = flask.request.get_json() or {}
    reset_token = data.get("reset_token")
    new_password = data.get("new_password")

    if not reset_token or not new_password:
        return APIResponse.validation_error(
            {"reset_token": "Requerido", "new_password": "Requerido"}
        )

    try:
        validate_password(new_password, field_name="new_password")
    except ValidatorError as ve:
        return APIResponse.validation_error({ve.field or "new_password": ve.message})

    try:
        decoded = decode_token(reset_token)
    except JWTExtendedException as e:
        return APIResponse.unauthorized(
            "Token de recuperacion invalido o expirado", details={"error": str(e)}
        )
    except Exception as e:
        logger.error(f"Error decodificando token de recuperacion: {e}", exc_info=True)
        return APIResponse.error(
            "Error al validar token de recuperacion",
            status_code=500,
            details={"error": str(e)},
        )

    if decoded.get("type") != "refresh" or decoded.get("purpose") != "password_reset":
        return APIResponse.unauthorized(
            "Token de recuperacion invalido",
            details={"reason": decoded.get("type")},
        )

    user_id = decoded.get("sub")
    user = User.get_by_id(user_id_to_lookup(user_id))
    if not user:
        return APIResponse.not_found("Usuario")
    if not user.status:
        return APIResponse.error("Usuario inactivo", status_code=403)
    if user.check_password(new_password):
        return APIResponse.validation_error(
            {"new_password": "La nueva contrasena no puede ser igual a la actual"}
        )

    try:
        user.set_password(new_password)
        db.session.add(user)
        db.session.commit()
    except Exception as e:
        db.session.rollback()
        logger.error(
            f"Error guardando nueva contrasena para usuario {user_id}: {e}",
            exc_info=True,
        )
        return APIResponse.error(
            "Error al guardar la nueva contrasena",
            status_code=500,
            details={"error": str(e)},
        )

    try:
        mark_token_revoked(decoded)
    except Exception:
        logger.debug(
            "No se pudo marcar token de recuperacion como usado", exc_info=True
        )

    try:
        log_admin_action(
            user.id,
            "PASSWORD_RESET",
            "User",
            user.id,
            changes={"via": "recover_endpoint"},
        )
    except Exception:
        logger.debug("No se pudo registrar log de reset de contrasena", exc_info=True)

    return APIResponse.success(
        message="Contrasena restablecida correctamente",
        data={"should_clear_auth": True},
    )


def handle_dev_users():
    """Lista usuarios de prueba (deshabilitado en producción)."""
    env = os.environ.get("FLASK_ENV", "development").lower()
    if env == "production":
        return APIResponse.forbidden("Endpoint deshabilitado en entorno productivo")

    dev_ids = [1098, 55555555, 66666666, 11111111, 22222222, 33333333, 44444444]
    users = User.query.filter(User.identification.in_(dev_ids)).all()
    data = [
        {
            "id": str(u.identification),
            "label": u.fullname
            or (u.role.value if hasattr(u.role, "value") else str(u.role)),
            "role": u.role.value if hasattr(u.role, "value") else str(u.role),
            "email": u.email,
            "status": bool(u.status),
            "finca_id": u.finca_id,
        }
        for u in users
    ]
    return APIResponse.success(
        message="Usuarios de desarrollo recuperados", data={"dev_users": data}
    )
