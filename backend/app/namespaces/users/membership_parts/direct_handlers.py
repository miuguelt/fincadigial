"""Handlers directos de membresía requeridos por el frontend (`/request`, `/pending*`, approve/reject)."""

from datetime import UTC, datetime
import logging

import flask
from flask_jwt_extended import get_jwt_identity

from app import db
from app.models.finca import Finca
from app.models.join_request import JoinRequest, JoinRequestStatus, JoinRequestType
from app.models.user import User
from app.models.user_finca import UserFinca
from app.namespaces.users.membership_parts.helpers import (
    ADMIN_ROLES,
    close_duplicate_pending_requests,
    emit_membership_sse,
    find_pending_request,
    get_admin_membership,
    get_managed_finca_ids,
    notify_finca_admins_request,
    notify_user_push,
    serialize_frontend_request,
)
from app.utils.response_handler import APIResponse

logger = logging.getLogger("app.namespaces.users.membership_namespace")


def handle_direct_request_create():
    """Enviar una solicitud directa para unirse a una finca (Frontend API)."""
    try:
        current_user_id = get_jwt_identity()
        data = flask.request.get_json() or {}
        finca_id = data.get("finca_id")
        role = data.get("requested_role", "Operario")
        notes = data.get("message") or data.get("notes")

        if not finca_id:
            return APIResponse.validation_error({"finca_id": "Requerido"})

        finca = db.session.get(Finca, finca_id)
        if not finca:
            return APIResponse.error("Finca no encontrada", status_code=404)

        if UserFinca.has_access(current_user_id, finca_id):
            return APIResponse.error("Ya eres miembro de esta finca", status_code=400)

        if find_pending_request(current_user_id, finca_id):
            return APIResponse.error(
                "Ya tienes una solicitud pendiente para esta finca", status_code=400
            )

        req = JoinRequest(
            user_id=current_user_id,
            finca_id=finca_id,
            request_type=JoinRequestType.REQUEST,
            requested_role=role,
            notes=notes,
        )
        db.session.add(req)
        db.session.commit()

        user = db.session.get(User, current_user_id)
        user_name = user.fullname if user else "Un usuario"

        notify_finca_admins_request(
            request_id=req.id, finca_id=finca_id, user_name=user_name
        )

        admin_memberships = UserFinca.query.filter(
            UserFinca.finca_id == finca_id, UserFinca.role.in_(ADMIN_ROLES)
        ).all()
        for membership in admin_memberships:
            emit_membership_sse(
                user_id=membership.user_id,
                event_type="membership_request",
                data={
                    "title": "Nueva Solicitud de Membresía",
                    "message": f"{user_name} ha solicitado unirse a tu finca.",
                    "type": "info",
                    "action": {"label": "Ver Solicitudes", "url": "/admin/membership"},
                },
                error_label="Error al emitir evento SSE de membresía",
            )

        return APIResponse.created(
            data=serialize_frontend_request(req, user=user),
            message="Solicitud enviada correctamente",
        )
    except Exception as exc:
        db.session.rollback()
        logger.error(f"Error en creación directa de membresía: {exc}")
        return APIResponse.error(
            "Error al procesar la solicitud",
            details={"error": str(exc)},
            status_code=500,
        )


def handle_direct_pending_list():
    """Listar solicitudes pendientes para fincas administradas (formato array frontend)."""
    try:
        user_id = get_jwt_identity()
        managed_finca_ids = get_managed_finca_ids(user_id, include_active_finca=True)
        if not managed_finca_ids:
            return APIResponse.success(data=[])

        incoming = JoinRequest.query.filter(
            JoinRequest.finca_id.in_(managed_finca_ids),
            JoinRequest.request_type == JoinRequestType.REQUEST,
            JoinRequest.status == JoinRequestStatus.PENDING,
        ).all()
        return APIResponse.success(
            data=[serialize_frontend_request(r) for r in incoming]
        )
    except Exception as exc:
        logger.error(f"Error listando solicitudes pendientes directa: {exc}")
        return APIResponse.error("Error al obtener solicitudes pendientes")


def handle_direct_pending_count():
    """Obtener conteo de solicitudes pendientes (Frontend)."""
    try:
        user_id = get_jwt_identity()
        managed_finca_ids = get_managed_finca_ids(user_id, include_active_finca=True)
        if not managed_finca_ids:
            return APIResponse.success(data={"count": 0})

        incoming = JoinRequest.query.filter(
            JoinRequest.finca_id.in_(managed_finca_ids),
            JoinRequest.request_type == JoinRequestType.REQUEST,
            JoinRequest.status == JoinRequestStatus.PENDING,
        ).count()
        return APIResponse.success(data={"count": incoming})
    except Exception as exc:
        logger.error(f"Error al obtener conteo de solicitudes pendientes: {exc}")
        return APIResponse.error("Error al obtener conteo")


def handle_direct_approve(request_id: int):
    """Aprobar una solicitud de membresía directa (Frontend)."""
    try:
        current_user_id = get_jwt_identity()
        data = flask.request.get_json() or {}
        role = data.get("role")

        req = db.session.get(JoinRequest, request_id)
        if not req:
            return APIResponse.error("Solicitud no encontrada", status_code=404)

        if req.status == JoinRequestStatus.APPROVED:
            return APIResponse.success(
                message="Esta solicitud ya ha sido aprobada previamente"
            )

        if req.status != JoinRequestStatus.PENDING:
            return APIResponse.error(
                "Esta solicitud ya ha sido procesada", status_code=400
            )

        if not get_admin_membership(current_user_id, req.finca_id):
            return APIResponse.error(
                "No tienes permisos para aprobar solicitudes en esta finca",
                status_code=403,
            )

        final_role = role or req.requested_role
        now_utc = datetime.now(UTC)
        req.status = JoinRequestStatus.APPROVED
        req.processed_at = now_utc
        req.processed_by = current_user_id
        req.requested_role = final_role
        close_duplicate_pending_requests(
            req, JoinRequestStatus.APPROVED, current_user_id, now_utc
        )

        UserFinca.assign(
            user_id=req.user_id,
            finca_id=req.finca_id,
            role=final_role,
            is_active=True,
            commit=False,
        )

        from app.models.user import ApprovalStatus

        target_user = db.session.get(User, req.user_id)
        if target_user:
            target_user.approval_status = ApprovalStatus.Approved
            target_user.status = True
            if not target_user.finca_id:
                target_user.finca_id = req.finca_id

        notify_user_push(
            user_id=req.user_id,
            title="¡Solicitud Aprobada!",
            body=f"Has sido aceptado en la finca {req.finca.name} como {final_role}.",
            data={
                "type": "membership_approved",
                "finca_id": req.finca_id,
                "url": "/dashboard",
            },
        )
        emit_membership_sse(
            user_id=req.user_id,
            event_type="membership_approved",
            data={
                "title": "¡Solicitud Aprobada!",
                "message": f"Tu solicitud para unirte a la finca {req.finca.name} ha sido aprobada como {final_role}.",
                "type": "success",
                "action": {"label": "Ir al Dashboard", "url": "/dashboard"},
            },
            error_label="Error al emitir evento SSE",
        )

        db.session.commit()
        return APIResponse.success(message="Solicitud aprobada correctamente")
    except Exception as exc:
        db.session.rollback()
        logger.error(f"Error al aprobar solicitud: {exc}")
        return APIResponse.error("Error al procesar la aprobación")


def handle_direct_reject(request_id: int):
    """Rechazar una solicitud de membresía directa (Frontend)."""
    try:
        current_user_id = get_jwt_identity()
        req = db.session.get(JoinRequest, request_id)
        if not req:
            return APIResponse.error("Solicitud no encontrada", status_code=404)

        if req.status == JoinRequestStatus.REJECTED:
            return APIResponse.success(
                message="Esta solicitud ya ha sido rechazada previamente"
            )

        if req.status != JoinRequestStatus.PENDING:
            return APIResponse.error(
                "Esta solicitud ya ha sido procesada", status_code=400
            )

        if not get_admin_membership(current_user_id, req.finca_id):
            return APIResponse.error(
                "No tienes permisos para rechazar solicitudes en esta finca",
                status_code=403,
            )

        req.status = JoinRequestStatus.REJECTED
        req.processed_at = datetime.now(UTC)
        req.processed_by = current_user_id

        notify_user_push(
            user_id=req.user_id,
            title="Solicitud Rechazada",
            body=f"Tu solicitud para unirte a la finca {req.finca.name} ha sido rechazada.",
            data={"type": "membership_rejected", "finca_id": req.finca_id},
        )
        emit_membership_sse(
            user_id=req.user_id,
            event_type="membership_rejected",
            data={
                "title": "Solicitud Declinada",
                "message": f"Tu solicitud para unirte a la finca {req.finca.name} ha sido rechazada.",
                "type": "warning",
            },
            error_label="Error al emitir evento SSE",
        )

        db.session.commit()
        return APIResponse.success(message="Solicitud rechazada correctamente")
    except Exception as exc:
        db.session.rollback()
        logger.error(f"Error al rechazar solicitud: {exc}")
        return APIResponse.error("Error al procesar el rechazo")
