"""Handlers de sesión JWT: login, refresh, logout y usuario actual (/me)."""

import logging
import flask
from flask_jwt_extended import (
    create_access_token,
    create_refresh_token,
    decode_token,
    get_jwt_identity,
    set_access_cookies,
    set_refresh_cookies,
    unset_jwt_cookies,
    verify_jwt_in_request,
)
from flask_jwt_extended.exceptions import CSRFError, JWTExtendedException
from jwt.exceptions import ExpiredSignatureError
from sqlalchemy import or_
from sqlalchemy.orm import joinedload

from app import db
from app.models.user import User
from app.namespaces.users.auth_parts.helpers import (
    build_user_claims,
    normalize_identifier,
    resolve_access_expires_seconds,
    user_id_to_lookup,
)
from app.utils.auth_response import sanitize_auth_response_data
from app.utils.response_handler import APIResponse
from app.utils.security_logger import log_authentication_attempt, log_jwt_token_event
from app.utils.token_blocklist import mark_token_revoked

logger = logging.getLogger("app.namespaces.users.auth_namespace")


def handle_login():
    """Autentica al usuario y emite cookies JWT HttpOnly + access_token."""
    data = flask.request.get_json() or {}
    identifier = (
        data.get("identifier") or data.get("identification") or data.get("email")
    )
    identifier_str, identifier_email, identifier_int = normalize_identifier(identifier)
    password = data.get("password")
    logger.info(
        f"Login attempt for identifier: {identifier_str} (Path: {flask.request.path})"
    )
    if not identifier_str or not password:
        return APIResponse.validation_error(
            {
                "identifier": "Se requiere uno de: identifier | identification | email",
                "password": "Requerido",
            }
        )
    try:
        filters = []
        if identifier_email:
            filters.append(User.email == identifier_email)
            if identifier_email == "admin":
                filters.append(User.email == "admin@villaluz.com")
            elif identifier_email == "op1":
                filters.append(User.email == "op1@villaluz.com")
        if identifier_int is not None:
            filters.append(User.identification == identifier_int)
        if not filters:
            return APIResponse.validation_error(
                {
                    "identifier": "Se requiere un email o numero de identificacion valido",
                    "password": "Requerido",
                }
            )

        user = (
            User.query.options(joinedload(User.finca))
            .filter(or_(*filters))
            .first()
        )
        if not user:
            logger.warning(f"Login failed: User not found for filters: {filters}")
            log_authentication_attempt(
                identifier_str, False, {"reason": "invalid_credentials"}
            )
            return APIResponse.error("Credenciales inválidas", status_code=401)

        if not user.check_password(password):
            logger.warning(
                "Login failed: Incorrect password for user %s", user.identification
            )
            log_authentication_attempt(
                identifier_str, False, {"reason": "invalid_credentials"}
            )
            return APIResponse.error("Credenciales inválidas", status_code=401)

        if not user.status:
            log_authentication_attempt(
                identifier_str, False, {"reason": "user_inactive"}
            )
            return APIResponse.error("Usuario inactivo", status_code=403)

        from app.models.user import ApprovalStatus
        from app.services.user_verification_service import is_user_verification_required

        if user.approval_status == ApprovalStatus.Pending:
            if is_user_verification_required():
                log_authentication_attempt(
                    identifier_str, False, {"reason": "approval_pending"}
                )
                return APIResponse.error(
                    "Tu cuenta está pendiente de aprobación por un administrador. Por favor, espera a que se valide tu registro.",
                    status_code=403,
                    error_code="APPROVAL_PENDING",
                )
            user.approval_status = ApprovalStatus.Approved
            user.status = True
            db.session.commit()

        user_claims = build_user_claims(user)
        identity = str(user.id)
        access_token = create_access_token(
            identity=identity, additional_claims=user_claims
        )
        refresh_token = create_refresh_token(
            identity=identity, additional_claims=user_claims
        )
        log_authentication_attempt(
            identifier_str,
            True,
            {"user_id": user.id, "role": user_claims["role"]},
        )
        log_jwt_token_event("CREATED", user.id, {"access_token_created": True})

        response_data = sanitize_auth_response_data(
            {
                "user": user.to_namespace_dict(),
                "access_token": access_token,
                "token_type": "Bearer",
                "expires_in": resolve_access_expires_seconds(),
            }
        )
        api_response_dict, status_code = APIResponse.success(
            message="Login exitoso", data=response_data
        )
        resp = flask.jsonify(api_response_dict)
        set_access_cookies(resp, access_token)
        set_refresh_cookies(resp, refresh_token)
        resp.status_code = status_code
        return resp
    except Exception as e:
        logger.error(f"Error en login para '{identifier}': {e}", exc_info=True)
        log_authentication_attempt(
            identifier_str, False, {"reason": "server_error", "error": str(e)}
        )
        return APIResponse.error(
            "Error interno del servidor", details={"error": str(e)}, status_code=500
        )


def handle_refresh():
    """Renueva el access token a partir del refresh token validando CSRF/expiración."""
    from datetime import timedelta

    try:
        verify_jwt_in_request(refresh=True)
        current_user_id = get_jwt_identity()
    except CSRFError as e:
        logger.warning("CSRF error during refresh: %s", e)
        return APIResponse.error(
            "CSRF token inválido o ausente",
            status_code=401,
            error_code="CSRF_ERROR",
            details={"error": str(e)},
        )
    except ExpiredSignatureError as e:
        logger.warning("Expired refresh token during refresh: %s", e)
        payload, status_code = APIResponse.error(
            "Token expirado",
            status_code=401,
            error_code="TOKEN_EXPIRED",
            details={
                "error": str(e),
                "client_action": "CLEAR_AUTH_AND_RELOGIN",
                "should_clear_auth": True,
                "logout_url": "/api/v1/auth/logout",
            },
        )
        resp = flask.jsonify(payload)
        unset_jwt_cookies(resp)
        resp.status_code = status_code
        resp.headers["Cache-Control"] = "no-store"
        return resp
    except JWTExtendedException as e:
        logger.warning("JWT error during refresh: %s", e)
        return APIResponse.error(
            "Token faltante o inválido",
            status_code=401,
            error_code="JWT_ERROR",
            details={"error": str(e)},
        )
    except Exception as e:
        logger.error(
            "Unexpected error validating refresh token: %s", e, exc_info=True
        )
        return APIResponse.error(
            "Error al validar token", status_code=500, details={"error": str(e)}
        )

    try:
        user = (
            User.query.options(joinedload(User.finca))
            .filter(User.id == user_id_to_lookup(current_user_id))
            .first()
        )
        if not user or not user.status:
            return APIResponse.error("Usuario inválido o inactivo", status_code=403)

        user_claims = build_user_claims(user)
        new_access_token = create_access_token(
            identity=str(user.id), additional_claims=user_claims
        )
        log_jwt_token_event("REFRESHED", user.id, {"new_access_token_created": True})

        response_data = sanitize_auth_response_data(
            {
                "access_token": new_access_token,
                "token_type": "Bearer",
                "expires_in": resolve_access_expires_seconds(timedelta(hours=1)),
            }
        )
        api_response_dict, status_code = APIResponse.success(
            message="Token renovado exitosamente", data=response_data
        )
        resp = flask.jsonify(api_response_dict)
        set_access_cookies(resp, new_access_token)
        resp.status_code = status_code
        return resp
    except Exception as e:
        logger.error(f"Error en refresh token: {e}", exc_info=True)
        return APIResponse.error(
            "Error al renovar token", status_code=500, details={"error": str(e)}
        )


def handle_logout():
    """Revoca los tokens presentes en cookies y limpia las cookies JWT."""
    try:
        access_revoked = False
        refresh_revoked = False
        current_user_id = None

        access_cookie_name = flask.current_app.config.get(
            "JWT_ACCESS_COOKIE_NAME", "access_token_cookie"
        )
        refresh_cookie_name = flask.current_app.config.get(
            "JWT_REFRESH_COOKIE_NAME", "refresh_token_cookie"
        )
        access_token = flask.request.cookies.get(access_cookie_name)
        refresh_token = flask.request.cookies.get(refresh_cookie_name)

        try:
            if access_token:
                decoded_access = decode_token(access_token)
                current_user_id = decoded_access.get("sub")
                access_revoked = mark_token_revoked(decoded_access)
        except Exception as decode_err:
            logger.warning(
                "No se pudo revocar el access token en logout: %s", decode_err
            )

        try:
            if refresh_token:
                decoded_refresh = decode_token(refresh_token)
                refresh_revoked = mark_token_revoked(decoded_refresh)
        except Exception as decode_err:
            logger.warning(
                "No se pudo revocar el refresh token en logout: %s", decode_err
            )

        try:
            log_jwt_token_event(
                "LOGOUT",
                current_user_id,
                {
                    "token_revoked": access_revoked,
                    "refresh_token_revoked": refresh_revoked,
                },
            )
        except Exception:
            logger.exception("Fallo registrando evento LOGOUT")

        api_response_dict, status_code = APIResponse.success(
            message="Sesión cerrada exitosamente", data={"should_clear_auth": True}
        )
        resp = flask.jsonify(api_response_dict)
        unset_jwt_cookies(resp)
        resp.status_code = status_code
        return resp
    except Exception as e:
        logger.error(f"Error en logout: {e}", exc_info=True)
        return APIResponse.error("Error al cerrar sesión", status_code=500)


def handle_current_user():
    """Retorna los datos del usuario autenticado actual."""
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

        from app.models.user import ApprovalStatus
        from app.services.user_verification_service import is_user_verification_required

        if user.approval_status == ApprovalStatus.Pending:
            if is_user_verification_required():
                return APIResponse.error(
                    "Tu cuenta está pendiente de aprobación",
                    status_code=403,
                    error_code="APPROVAL_PENDING",
                )
            user.approval_status = ApprovalStatus.Approved
            user.status = True
            db.session.commit()

        return APIResponse.success(
            message="Usuario obtenido exitosamente",
            data={"user": user.to_namespace_dict()},
        )
    except Exception as e:
        logger.error(
            f"Error obteniendo usuario actual (ID: {get_jwt_identity()}): {e}",
            exc_info=True,
        )
        return APIResponse.error(
            "Error interno del servidor", details={"error": str(e)}, status_code=500
        )
