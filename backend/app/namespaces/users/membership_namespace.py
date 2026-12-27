"""Namespace de gestión de membresía multi-finca (fachada compacta).

Los modelos Swagger, helpers de permisos/notificaciones y handlers residen en
``app.namespaces.users.membership_parts``; este módulo preserva exactamente
``membership_ns``, ``ADMIN_ROLES``, todas las rutas HTTP, RBAC y exports.
"""

from flask_jwt_extended import jwt_required
from flask_restx import Namespace, Resource

from app.namespaces.users.membership_parts.direct_handlers import (
    handle_direct_approve,
    handle_direct_pending_count,
    handle_direct_pending_list,
    handle_direct_reject,
    handle_direct_request_create,
)
from app.namespaces.users.membership_parts.helpers import ADMIN_ROLES
from app.namespaces.users.membership_parts.member_handlers import (
    handle_list_finca_members,
    handle_remove_finca_member,
    handle_search_users,
    handle_switch_finca,
)
from app.namespaces.users.membership_parts.models import register_membership_models
from app.namespaces.users.membership_parts.request_handlers import (
    handle_create_request_or_invitation,
    handle_list_pending_requests,
    handle_respond_request,
)

membership_ns = Namespace(
    "users/membership", description="👥 Gestión de Membresía Multi-Finca"
)

# Modelos para Swagger
_models = register_membership_models(membership_ns)
request_model = _models["request_model"]
respond_model = _models["respond_model"]


@membership_ns.route("/requests")
class JoinRequestCollection(Resource):
    @membership_ns.doc("create_membership_gestion", security=["Bearer"])
    @membership_ns.expect(request_model)
    @jwt_required()
    def post(self):
        """Enviar una solicitud (User->Finca) o una invitación (Finca->User)."""
        return handle_create_request_or_invitation()


@membership_ns.route("/requests/pending")
class PendingRequests(Resource):
    @membership_ns.doc("get_pending_gestions", security=["Bearer"])
    @jwt_required()
    def get(self):
        """Listar gestiones pendientes (solicitudes a aprobar e invitaciones recibidas)."""
        return handle_list_pending_requests()


@membership_ns.route("/requests/<int:request_id>/respond")
class RespondRequest(Resource):
    @membership_ns.doc("respond_membership_request", security=["Bearer"])
    @membership_ns.expect(respond_model)
    @jwt_required()
    def post(self, request_id):
        """Aprobar o rechazar una solicitud/invitación."""
        return handle_respond_request(request_id)

    @membership_ns.doc("respond_membership_request_patch", security=["Bearer"])
    @jwt_required()
    def patch(self, request_id):
        return self.post(request_id)


@membership_ns.route("/members")
class FincaMembers(Resource):
    @membership_ns.doc("list_finca_members", security=["Bearer"])
    @jwt_required()
    def get(self):
        """Listar todos los miembros de la finca activa del administrador."""
        return handle_list_finca_members()


@membership_ns.route("/members/<int:member_id>/remove")
class RemoveMember(Resource):
    @membership_ns.doc("remove_finca_member", security=["Bearer"])
    @jwt_required()
    def post(self, member_id):
        """Eliminar un miembro de la finca (solo Administradores/Propietarios)."""
        return handle_remove_finca_member(member_id)


@membership_ns.route("/search-users")
class SearchUsers(Resource):
    @membership_ns.doc("search_users_to_invite", security=["Bearer"])
    @jwt_required()
    def get(self):
        """Buscar usuarios para invitar (por nombre, identificación o email)."""
        return handle_search_users()


@membership_ns.route("/switch")
class SwitchFinca(Resource):
    @membership_ns.doc("switch_active_finca", security=["Bearer"])
    @jwt_required()
    def post(self):
        """Cambiar la finca activa del usuario (para contextos multi-finca)."""
        return handle_switch_finca()


# ── Rutas de Membresía Requeridas por el Frontend ──


@membership_ns.route("/request")
class MembershipRequestCreateDirect(Resource):
    @membership_ns.doc("create_membership_request_direct", security=["Bearer"])
    @membership_ns.expect(request_model)
    @jwt_required()
    def post(self):
        """Enviar una solicitud directa para unirse a una finca (Frontend API)."""
        return handle_direct_request_create()


@membership_ns.route("/pending")
class MembershipPendingDirect(Resource):
    @membership_ns.doc("get_pending_requests_direct", security=["Bearer"])
    @jwt_required()
    def get(self):
        """Listar solicitudes pendientes para fincas administradas (formato array frontend)."""
        return handle_direct_pending_list()


@membership_ns.route("/pending/count")
class MembershipPendingCountDirect(Resource):
    @membership_ns.doc("get_pending_count_direct", security=["Bearer"])
    @jwt_required()
    def get(self):
        """Obtener conteo de solicitudes pendientes (Frontend)."""
        return handle_direct_pending_count()


@membership_ns.route("/<int:request_id>/approve")
class ApproveMembershipDirect(Resource):
    @membership_ns.doc("approve_membership_direct", security=["Bearer"])
    @jwt_required()
    def post(self, request_id):
        """Aprobar una solicitud de membresía directa (Frontend)."""
        return handle_direct_approve(request_id)


@membership_ns.route("/<int:request_id>/reject")
class RejectMembershipDirect(Resource):
    @membership_ns.doc("reject_membership_direct", security=["Bearer"])
    @jwt_required()
    def post(self, request_id):
        """Rechazar una solicitud de membresía directa (Frontend)."""
        return handle_direct_reject(request_id)


__all__ = [
    "ADMIN_ROLES",
    "ApproveMembershipDirect",
    "FincaMembers",
    "JoinRequestCollection",
    "MembershipPendingCountDirect",
    "MembershipPendingDirect",
    "MembershipRequestCreateDirect",
    "PendingRequests",
    "RejectMembershipDirect",
    "RemoveMember",
    "RespondRequest",
    "SearchUsers",
    "SwitchFinca",
    "membership_ns",
    "request_model",
    "respond_model",
]
