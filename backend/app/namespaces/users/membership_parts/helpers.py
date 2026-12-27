"""Helpers de permisos, serialización y notificaciones para membresía multi-finca."""

import logging

from app import db
from app.models.join_request import JoinRequest, JoinRequestStatus
from app.models.user import User
from app.models.user_finca import UserFinca
from app.services.push_notification_service import PushNotificationService

logger = logging.getLogger("app.namespaces.users.membership_namespace")

# Roles que pueden administrar una finca (invitar, aprobar, gestionar miembros)
ADMIN_ROLES = ("Administrador", "Propietario")


def get_admin_membership(user_id, finca_id):
    """Retorna la membresía administradora del usuario en la finca, si existe."""
    return UserFinca.query.filter(
        UserFinca.user_id == user_id,
        UserFinca.finca_id == finca_id,
        UserFinca.role.in_(ADMIN_ROLES),
    ).first()


def get_managed_finca_ids(user_id, include_active_finca: bool = False) -> list:
    """Obtiene los IDs de fincas donde el usuario tiene rol administrador/propietario."""
    admin_memberships = UserFinca.query.filter(
        UserFinca.user_id == user_id,
        UserFinca.role.in_(ADMIN_ROLES),
    ).all()
    managed_finca_ids = [m.finca_id for m in admin_memberships]

    if include_active_finca:
        current_user = db.session.get(User, user_id)
        if (
            current_user
            and current_user.finca_id
            and getattr(current_user.role, "value", str(current_user.role))
            in ADMIN_ROLES
            and current_user.finca_id not in managed_finca_ids
        ):
            managed_finca_ids.append(current_user.finca_id)

    return managed_finca_ids


def find_pending_request(user_id, finca_id):
    """Busca una solicitud o invitación pendiente para el par ``(user_id, finca_id)``."""
    return JoinRequest.query.filter_by(
        user_id=user_id,
        finca_id=finca_id,
        status=JoinRequestStatus.PENDING,
    ).first()


def close_duplicate_pending_requests(req, new_status, processed_by, processed_at):
    """Cierra automáticamente otras gestiones pendientes del mismo usuario y finca."""
    duplicate_pending = JoinRequest.query.filter(
        JoinRequest.id != req.id,
        JoinRequest.user_id == req.user_id,
        JoinRequest.finca_id == req.finca_id,
        JoinRequest.status == JoinRequestStatus.PENDING,
    ).all()
    for dup in duplicate_pending:
        dup.status = new_status
        dup.processed_by = processed_by
        dup.processed_at = processed_at


def serialize_frontend_request(req, user=None) -> dict:
    """Serializa una solicitud al formato exacto esperado por el frontend."""
    resolved_user = user if user is not None else req.user
    return {
        "id": req.id,
        "user_id": req.user_id,
        "finca_id": req.finca_id,
        "requested_role": req.requested_role,
        "message": req.notes,
        "status": "Pending",
        "created_at": req.created_at.isoformat() if req.created_at else None,
        "user": {
            "fullname": resolved_user.fullname if resolved_user else "N/A",
            "identification": str(resolved_user.identification)
            if resolved_user
            else "N/A",
            "email": resolved_user.email if resolved_user else "N/A",
        }
        if resolved_user
        else None,
    }


def notify_user_push(user_id, title: str, body: str, data: dict, warning_msg: str | None = None):
    """Envía notificación push al usuario sin interrumpir el flujo principal."""
    try:
        PushNotificationService.send_to_user(
            user_id=user_id,
            title=title,
            body=body,
            data=data,
        )
    except Exception as exc:
        if warning_msg:
            logger.warning(f"{warning_msg}: {exc}")


def notify_finca_admins_request(request_id, finca_id, user_name: str):
    """Notifica por push a los administradores de la finca sobre una nueva solicitud."""
    try:
        PushNotificationService.send_membership_request_notification(
            request_id=request_id,
            finca_id=finca_id,
            user_name=user_name,
        )
    except Exception as exc:
        logger.warning(f"No se pudo enviar notificación de solicitud: {exc}")


def emit_membership_sse(user_id, event_type: str, data: dict, error_label: str):
    """Emite evento SSE en tiempo real sin bloquear la confirmación en BD."""
    try:
        from app.services.event_service import EventService

        EventService.emit_to_user(user_id=user_id, event_type=event_type, data=data)
    except Exception as exc:
        logger.error(f"{error_label}: {exc}")
