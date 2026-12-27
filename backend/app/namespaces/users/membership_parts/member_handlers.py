"""Handlers de miembros de finca, búsqueda de usuarios y cambio de finca activa."""

import logging

import flask
from flask_jwt_extended import get_jwt_identity

from app import db
from app.models.user import User
from app.models.user_finca import UserFinca
from app.namespaces.users.membership_parts.helpers import get_admin_membership
from app.utils.response_handler import APIResponse

logger = logging.getLogger("app.namespaces.users.membership_namespace")


def handle_list_finca_members():
    """Listar todos los miembros de la finca activa del administrador."""
    try:
        user_id = get_jwt_identity()
        user = db.session.get(User, user_id)
        if not user or not user.finca_id:
            return APIResponse.error("No tienes una finca activa seleccionada")

        if not get_admin_membership(user_id, user.finca_id):
            return APIResponse.error(
                "No tienes permisos para ver la lista de miembros", status_code=403
            )

        memberships = UserFinca.query.filter_by(finca_id=user.finca_id).all()
        return APIResponse.success(data=[m.to_dict() for m in memberships])
    except Exception as exc:
        logger.error(f"Error listando miembros: {exc}")
        return APIResponse.error("Error al obtener la lista de miembros")


def handle_remove_finca_member(member_id: int):
    """Eliminar un miembro de la finca (solo Administradores/Propietarios)."""
    try:
        current_user_id = get_jwt_identity()
        membership = db.session.get(UserFinca, member_id)
        if not membership:
            return APIResponse.error("Miembro no encontrado", status_code=404)

        if not get_admin_membership(current_user_id, membership.finca_id):
            return APIResponse.error(
                "No tienes permisos para eliminar miembros", status_code=403
            )

        if membership.user_id == current_user_id:
            return APIResponse.error(
                "No puedes eliminarte a ti mismo de la finca", status_code=400
            )

        db.session.delete(membership)
        db.session.commit()
        return APIResponse.success(
            message="Miembro eliminado de la finca correctamente"
        )
    except Exception as exc:
        db.session.rollback()
        logger.error(f"Error eliminando miembro: {exc}")
        return APIResponse.error("Error al eliminar al miembro")


def handle_search_users():
    """Buscar usuarios para invitar (por nombre, identificación o email)."""
    try:
        q = flask.request.args.get("q", "")
        if len(q) < 3:
            return APIResponse.success(data=[])

        users = (
            User.query.filter(
                db.or_(
                    User.fullname.ilike(f"%{q}%"),
                    User.identification.cast(db.String).ilike(f"%{q}%"),
                    User.email.ilike(f"%{q}%"),
                )
            )
            .limit(15)
            .all()
        )
        return APIResponse.success(
            data=[
                {
                    "id": u.id,
                    "fullname": u.fullname,
                    "identification": u.identification,
                    "email": u.email,
                    "role": u.role.value
                    if hasattr(u.role, "value")
                    else str(u.role),
                }
                for u in users
            ]
        )
    except Exception as exc:
        logger.error(f"Error buscando usuarios: {exc}")
        return APIResponse.error("Error en la búsqueda")


def handle_switch_finca():
    """Cambiar la finca activa del usuario (contextos multi-finca)."""
    try:
        user_id = get_jwt_identity()
        data = flask.request.get_json() or {}
        finca_id = data.get("finca_id")

        if not finca_id:
            return APIResponse.validation_error({"finca_id": "Requerido"})

        if UserFinca.set_active_finca(user_id, finca_id):
            return APIResponse.success(message="Finca activa cambiada correctamente")

        return APIResponse.error("No tienes acceso a esta finca", status_code=403)
    except Exception as exc:
        logger.error(f"Error al cambiar de finca: {exc}")
        return APIResponse.error("Error al cambiar de finca")
