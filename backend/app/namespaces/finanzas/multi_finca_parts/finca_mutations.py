"""Handlers de mutación multi-finca (`/switch`, `/create`, `/invite-user`)."""

import logging

import flask
from flask_jwt_extended import (
    create_access_token,
    create_refresh_token,
    set_access_cookies,
    set_refresh_cookies,
)

from app.extensions import db
from app.models import (
    FarmType,
    Finca,
    Role,
    User,
    UserFinca,
    get_default_role_for_finca,
)
from app.namespaces.finanzas.multi_finca_parts.helpers import (
    ADMIN_ROLES,
    build_finca_claims,
    parse_jwt_user_id,
)
from app.utils.auth_response import sanitize_auth_response_data
from app.utils.response_handler import APIResponse

logger = logging.getLogger("app.namespaces.finanzas.multi_finca_namespace")


def handle_switch_finca():
    """Cambia la finca activa del usuario y emite nuevos tokens JWT y cookies."""
    try:
        data = flask.request.get_json() or {}
        target_finca_id = data.get("finca_id")
        if not target_finca_id:
            return APIResponse.validation_error(
                {"finca_id": "Requerido. ID de la finca a activar."}
            )

        try:
            target_finca_id = int(target_finca_id)
        except (ValueError, TypeError):
            return APIResponse.validation_error(
                {"finca_id": "Debe ser un número entero válido"}
            )

        user_id, err = parse_jwt_user_id()
        if err:
            return err

        user = User.query.get(user_id)
        if not user:
            return APIResponse.error("Usuario no encontrado", status_code=404)

        target_finca = Finca.query.get(target_finca_id)
        if not target_finca:
            return APIResponse.error(
                "Finca no encontrada", status_code=404, error_code="FINCA_NOT_FOUND"
            )

        if not UserFinca.has_access(user_id, target_finca_id):
            logger.warning(
                f"Usuario {user_id} intentó acceder a finca {target_finca_id} sin permiso"
            )
            return APIResponse.error(
                "No tiene acceso a esta finca",
                status_code=403,
                error_code="ACCESS_DENIED",
            )

        role_in_finca = UserFinca.get_role_in_finca(user_id, target_finca_id)
        if not UserFinca.set_active_finca(user_id, target_finca_id):
            return APIResponse.error(
                "No se pudo cambiar la finca activa", status_code=500
            )

        user_claims = build_finca_claims(user, target_finca, role_in_finca)
        identity = str(user.id)
        new_access_token = create_access_token(
            identity=identity, additional_claims=user_claims
        )
        new_refresh_token = create_refresh_token(
            identity=identity, additional_claims=user_claims
        )

        logger.info(
            f"Usuario {user_id} cambió a finca {target_finca_id} (rol: {role_in_finca})"
        )

        api_response_dict, status_code = APIResponse.success(
            message=f"Cambiado a {target_finca.name} exitosamente",
            data=sanitize_auth_response_data(
                {
                    "finca": {
                        "id": None,
                        "finca_id": target_finca_id,
                        "finca_name": target_finca.name,
                        "finca_type": target_finca.type.value
                        if target_finca.type
                        else None,
                        "role": role_in_finca,
                        "is_active": True,
                        "is_primary": True,
                    },
                    "access_token": new_access_token,
                    "refresh_token": new_refresh_token,
                    "token_type": "Bearer",
                }
            ),
        )

        resp = flask.jsonify(api_response_dict)
        set_access_cookies(resp, new_access_token)
        set_refresh_cookies(resp, new_refresh_token)
        resp.status_code = status_code
        return resp
    except Exception as exc:
        logger.error(f"Error al cambiar finca: {exc}", exc_info=True)
        return APIResponse.error(
            "Error al cambiar de finca", details={"error": str(exc)}, status_code=500
        )


def handle_create_finca():
    """Crea una nueva finca y asigna al usuario creador sin cambiar su finca activa."""
    try:
        data = flask.request.get_json() or {}
        name = data.get("name")
        finca_type_str = data.get("type")

        errors = {}
        if not name or not name.strip():
            errors["name"] = "El nombre de la finca es requerido"
        if not finca_type_str:
            errors["type"] = "El tipo de finca es requerido"
        elif finca_type_str not in ["Educativa", "Tradicional"]:
            errors["type"] = 'Debe ser "Educativa" o "Tradicional"'
        if errors:
            return APIResponse.validation_error(errors)

        name = name.strip()
        user_id, err = parse_jwt_user_id()
        if err:
            return err

        user = User.query.get(user_id)
        if not user:
            return APIResponse.error("Usuario no encontrado", status_code=404)

        if Finca.query.filter_by(name=name).first():
            return APIResponse.validation_error(
                {"name": f'Ya existe una finca con el nombre "{name}"'}
            )

        default_role_str = get_default_role_for_finca(finca_type_str)
        try:
            finca_type = FarmType(finca_type_str)
        except ValueError:
            return APIResponse.validation_error(
                {"type": f"Tipo inválido: {finca_type_str}"}
            )

        finca = Finca(
            name=name,
            type=finca_type,
            nit=data.get("nit"),
            department=data.get("department"),
            municipality=data.get("municipality"),
            address=data.get("address"),
            is_active=True,
        )
        db.session.add(finca)
        db.session.flush()

        UserFinca.assign(
            user_id=user.id,
            finca_id=finca.id,
            role=default_role_str,
            is_active=True,
            is_primary=False,
            commit=False,
        )
        db.session.commit()

        try:
            from app.services.system_initializer import initialize_finca_defaults

            initialize_finca_defaults(finca.id)
        except Exception as seed_err:
            logger.warning(
                "Error al sembrar configs para finca %s: %s", finca.id, seed_err
            )

        logger.info(
            f"Usuario {user.id} creó nueva finca: {finca.name} (ID: {finca.id}) "
            f"como {default_role_str}"
        )
        return APIResponse.success(
            message="Finca creada exitosamente",
            data={
                "finca_id": finca.id,
                "finca_name": finca.name,
                "finca_type": finca.type.value,
                "role": default_role_str,
                "message": f'Finca "{finca.name}" creada. Puedes cambiar a ella desde Mis Fincas.',
            },
            status_code=201,
        )
    except Exception as exc:
        db.session.rollback()
        logger.error(f"Error al crear finca: {exc}", exc_info=True)
        return APIResponse.error(
            "Error al crear la finca", details={"error": str(exc)}, status_code=500
        )


def handle_invite_user():
    """Agrega un usuario existente a una finca (solo Administradores/Propietarios)."""
    try:
        data = flask.request.get_json() or {}
        target_user_id = data.get("user_id")
        email = data.get("email")
        target_finca_id = data.get("finca_id")
        role = data.get("role")

        if not any([target_user_id, email]) or not all([target_finca_id, role]):
            return APIResponse.validation_error(
                {
                    "user_id": "Requerido si no se envía email",
                    "email": "Requerido si no se envía user_id",
                    "finca_id": "Requerido",
                    "role": "Requerido",
                }
            )

        try:
            Role(role)
        except ValueError:
            valid_roles = [r.value for r in Role]
            return APIResponse.validation_error(
                {"role": f"Rol inválido. Roles válidos: {valid_roles}"}
            )

        current_user_id, err = parse_jwt_user_id()
        if err:
            return err

        role_in_target = UserFinca.get_role_in_finca(current_user_id, target_finca_id)
        if not role_in_target:
            return APIResponse.error("No tiene acceso a esta finca", status_code=403)

        if role_in_target not in ADMIN_ROLES:
            return APIResponse.error(
                "No tienes permisos para agregar usuarios a esta finca",
                status_code=403,
            )

        target_user = None
        if target_user_id:
            target_user = User.query.get(target_user_id)
        elif email:
            target_user = User.query.filter_by(email=email.strip().lower()).first()
            if target_user:
                target_user_id = target_user.id

        if not target_user:
            if email:
                return APIResponse.error(
                    f"No se encontró ningún usuario con el correo {email}. "
                    "El usuario debe estar registrado en el sistema primero.",
                    status_code=404,
                )
            return APIResponse.error("Usuario no encontrado", status_code=404)

        finca = Finca.query.get(target_finca_id)
        if not finca:
            return APIResponse.error("Finca no encontrada", status_code=404)

        from app.models.user import is_role_valid_for_finca

        if not is_role_valid_for_finca(role, finca.type.value):
            return APIResponse.validation_error(
                {"role": f"Rol {role} no es válido para finca {finca.type.value}"}
            )

        membership = UserFinca.assign(
            user_id=target_user_id,
            finca_id=target_finca_id,
            role=role,
            is_active=True,
            is_primary=False,
        )

        logger.info(
            f"Usuario {current_user_id} agregó usuario {target_user_id} "
            f"a finca {target_finca_id} con rol {role}"
        )
        return APIResponse.success(
            message=f"{target_user.fullname} agregado a {finca.name} como {role}",
            data=membership.to_dict(),
            status_code=201,
        )
    except Exception as exc:
        logger.error(f"Error al invitar usuario: {exc}", exc_info=True)
        return APIResponse.error(
            "Error al invitar usuario", details={"error": str(exc)}, status_code=500
        )
