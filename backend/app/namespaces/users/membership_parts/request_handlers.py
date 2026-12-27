"""Handlers de solicitudes e invitaciones de membresía (`/requests*`)."""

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
    close_duplicate_pending_requests,
    find_pending_request,
    get_admin_membership,
    get_managed_finca_ids,
    notify_finca_admins_request,
    notify_user_push,
)
from app.utils.response_handler import APIResponse

logger = logging.getLogger("app.namespaces.users.membership_namespace")


def handle_create_request_or_invitation():
    """Enviar una solicitud (User->Finca) o una invitación (Finca->User)."""
    try:
        current_user_id = get_jwt_identity()
        data = flask.request.get_json() or {}
        finca_id = data.get("finca_id")
        target_user_id = data.get("user_id")
        role = data.get("requested_role", "Operario")
        notes = data.get("notes") or data.get("message")

        if not finca_id:
            return APIResponse.validation_error({"finca_id": "Requerido"})

        finca = db.session.get(Finca, finca_id)
        if not finca:
            return APIResponse.error("Finca no encontrada", status_code=404)

        # CASO 1: INVITACIÓN (Finca Admin -> Usuario)
        if target_user_id:
            if not get_admin_membership(current_user_id, finca_id):
                return APIResponse.error(
                    "No tienes permisos para invitar usuarios a esta finca",
                    status_code=403,
                )

            target_user = db.session.get(User, target_user_id)
            if not target_user:
                return APIResponse.error(
                    "Usuario destino no encontrado", status_code=404
                )

            if UserFinca.has_access(target_user_id, finca_id):
                return APIResponse.error(
                    f"{target_user.fullname} ya es miembro de esta finca",
                    status_code=400,
                )

            if find_pending_request(target_user_id, finca_id):
                return APIResponse.error(
                    "Ya existe una gestión pendiente para este usuario",
                    status_code=400,
                )

            req = JoinRequest(
                user_id=target_user_id,
                finca_id=finca_id,
                request_type=JoinRequestType.INVITATION,
                requested_role=role,
                notes=notes,
            )
            db.session.add(req)
            db.session.commit()

            notify_user_push(
                user_id=target_user_id,
                title="Nueva Invitación",
                body=f"La finca {finca.name} te ha invitado a unirte como {role}.",
                data={
                    "type": "membership_invitation",
                    "request_id": req.id,
                    "url": "/dashboard/membership",
                },
                warning_msg="No se pudo enviar notificación de invitación",
            )
            return APIResponse.success(message="Invitación enviada correctamente")

        # CASO 2: SOLICITUD (Usuario -> Finca)
        if UserFinca.has_access(current_user_id, finca_id):
            return APIResponse.error("Ya eres miembro de esta finca", status_code=400)

        if find_pending_request(current_user_id, finca_id):
            return APIResponse.error(
                "Ya tienes una solicitud pendiente para esta finca",
                status_code=400,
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
        notify_finca_admins_request(
            request_id=req.id,
            finca_id=finca_id,
            user_name=user.fullname if user else "Un usuario",
        )
        return APIResponse.success(message="Solicitud enviada correctamente")
    except Exception as exc:
        db.session.rollback()
        logger.error(f"Error en creación de gestión de membresía: {exc}")
        return APIResponse.error(
            "Error al procesar la solicitud",
            details={"error": str(exc)},
            status_code=500,
        )


def handle_list_pending_requests():
    """Listar solicitudes a aprobar e invitaciones recibidas."""
    try:
        user_id = get_jwt_identity()
        managed_finca_ids = get_managed_finca_ids(user_id)

        incoming = (
            JoinRequest.query.filter(
                JoinRequest.finca_id.in_(managed_finca_ids),
                JoinRequest.request_type == JoinRequestType.REQUEST,
                JoinRequest.status == JoinRequestStatus.PENDING,
            ).all()
            if managed_finca_ids
            else []
        )

        my_invites = JoinRequest.query.filter_by(
            user_id=user_id,
            request_type=JoinRequestType.INVITATION,
            status=JoinRequestStatus.PENDING,
        ).all()

        return APIResponse.success(
            data={
                "requests_to_approve": [r.to_dict() for r in incoming],
                "invitations_received": [r.to_dict() for r in my_invites],
            }
        )
    except Exception as exc:
        logger.error(f"Error listando gestiones pendientes: {exc}")
        return APIResponse.error("Error al obtener datos")


def handle_respond_request(request_id: int):
    """Aprobar o rechazar una solicitud o invitación."""
    try:
        current_user_id = get_jwt_identity()
        data = flask.request.get_json() or {}
        approve = data.get("approve")
        if approve is None and "action" in data:
            approve = data.get("action") in ("accept", "approved", True)
        else:
            approve = bool(approve)

        req = db.session.get(JoinRequest, request_id)
        if not req:
            return APIResponse.error("Gestión no encontrada", status_code=404)

        target_status = (
            JoinRequestStatus.APPROVED if approve else JoinRequestStatus.REJECTED
        )
        if req.status == target_status:
            return APIResponse.success(
                message="Esta gestión ya ha sido procesada exitosamente"
            )

        if req.status != JoinRequestStatus.PENDING:
            return APIResponse.error(
                "Esta gestión ya ha sido procesada", status_code=400
            )

        if req.request_type == JoinRequestType.REQUEST:
            if not get_admin_membership(current_user_id, req.finca_id):
                return APIResponse.error(
                    "No tienes permisos para aprobar solicitudes en esta finca",
                    status_code=403,
                )
        elif req.user_id != current_user_id:
            return APIResponse.error(
                "No puedes responder a una invitación que no es para ti",
                status_code=403,
            )

        now_utc = datetime.now(UTC)
        req.status = target_status
        req.processed_at = now_utc
        req.processed_by = current_user_id
        close_duplicate_pending_requests(req, target_status, current_user_id, now_utc)

        if approve:
            UserFinca.assign(
                user_id=req.user_id,
                finca_id=req.finca_id,
                role=req.requested_role,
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

            if req.request_type == JoinRequestType.REQUEST:
                notify_user_push(
                    user_id=req.user_id,
                    title="Solicitud Aprobada",
                    body=f"Has sido aceptado en la finca {req.finca.name}.",
                    data={
                        "type": "membership_approved",
                        "finca_id": req.finca_id,
                        "url": "/dashboard",
                    },
                )
        elif req.request_type == JoinRequestType.REQUEST:
            notify_user_push(
                user_id=req.user_id,
                title="Solicitud Rechazada",
                body=f"Tu solicitud para unirte a {req.finca.name} ha sido declinada.",
                data={"type": "membership_rejected", "finca_id": req.finca_id},
            )

        db.session.commit()
        return APIResponse.success(message="Gestión procesada exitosamente")
    except Exception as exc:
        db.session.rollback()
        logger.error(f"Error procesando respuesta de membresía: {exc}")
        return APIResponse.error("Error al procesar la respuesta")
