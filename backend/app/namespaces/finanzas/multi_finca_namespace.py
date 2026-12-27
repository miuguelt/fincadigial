"""Multi-Finca Namespace (fachada compacta).

Los modelos Swagger, helpers de claims/JWT y handlers residen en
``app.namespaces.finanzas.multi_finca_parts``; este módulo preserva intactos
``multi_finca_ns``, todas las rutas HTTP, RBAC, aislamiento multi-tenant y exports.
"""

from flask_jwt_extended import jwt_required
from flask_restx import Namespace, Resource

from app.namespaces.finanzas.multi_finca_parts.finca_mutations import (
    handle_create_finca,
    handle_invite_user,
    handle_switch_finca,
)
from app.namespaces.finanzas.multi_finca_parts.finca_queries import (
    handle_check_access,
    handle_compare_kpis,
    handle_get_current_finca,
    handle_list_my_fincas,
)
from app.namespaces.finanzas.multi_finca_parts.models import (
    register_multi_finca_models,
)

multi_finca_ns = Namespace("multi-finca", description="Gestión multi-finca por usuario")

# =============================================================================
# Modelos para documentación Swagger
# =============================================================================

_models = register_multi_finca_models(multi_finca_ns)
finca_summary_model = _models["finca_summary_model"]
switch_finca_model = _models["switch_finca_model"]
current_finca_model = _models["current_finca_model"]
switch_response_model = _models["switch_response_model"]


# =============================================================================
# Endpoints
# =============================================================================


@multi_finca_ns.route("/my-fincas")
class MyFincasResource(Resource):
    """Obtener todas las fincas del usuario autenticado."""

    @jwt_required()
    @multi_finca_ns.doc("list_user_fincas", security="jwt")
    @multi_finca_ns.response(200, "Lista de fincas", [finca_summary_model])
    @multi_finca_ns.response(401, "No autenticado")
    def get(self):
        """Listar fincas del usuario autenticado."""
        return handle_list_my_fincas()


@multi_finca_ns.route("/current")
class CurrentFincaResource(Resource):
    """Obtener la finca activa del usuario."""

    @jwt_required()
    @multi_finca_ns.doc("get_current_finca", security="jwt")
    @multi_finca_ns.response(200, "Finca actual", current_finca_model)
    @multi_finca_ns.response(401, "No autenticado")
    @multi_finca_ns.response(404, "No tiene finca asignada")
    def get(self):
        """Obtener la finca activa/principal del usuario."""
        return handle_get_current_finca()


@multi_finca_ns.route("/switch")
class SwitchFincaResource(Resource):
    """Cambiar la finca activa del usuario."""

    @jwt_required()
    @multi_finca_ns.doc("switch_finca", security="jwt")
    @multi_finca_ns.expect(switch_finca_model)
    @multi_finca_ns.response(200, "Finca cambiada", switch_response_model)
    @multi_finca_ns.response(400, "Datos inválidos")
    @multi_finca_ns.response(401, "No autenticado")
    @multi_finca_ns.response(403, "No tiene acceso a esta finca")
    @multi_finca_ns.response(404, "Finca no encontrada")
    def post(self):
        """Cambiar la finca activa del usuario y emitir nuevos tokens JWT."""
        return handle_switch_finca()


@multi_finca_ns.route("/check-access/<int:finca_id>")
class CheckAccessResource(Resource):
    """Verificar si el usuario tiene acceso a una finca específica."""

    @jwt_required()
    @multi_finca_ns.doc("check_finca_access", security="jwt")
    @multi_finca_ns.response(200, "Resultado de verificación")
    @multi_finca_ns.response(401, "No autenticado")
    def get(self, finca_id: int):
        """Verificar si el usuario autenticado tiene acceso a una finca."""
        return handle_check_access(finca_id)


@multi_finca_ns.route("/create")
class CreateFincaResource(Resource):
    """Crear una nueva finca como usuario existente (logueado)."""

    create_finca_model = _models["create_finca_model"]
    create_finca_response = _models["create_finca_response"]

    @jwt_required()
    @multi_finca_ns.doc(
        "create_finca",
        security="jwt",
        description="Crear una nueva finca como usuario existente. "
        "El usuario se asigna como Propietario (Tradicional) o "
        "Administrador (Educativa). La finca activa no cambia automáticamente.",
    )
    @multi_finca_ns.expect(create_finca_model)
    @multi_finca_ns.response(201, "Finca creada exitosamente", create_finca_response)
    @multi_finca_ns.response(400, "Datos inválidos")
    @multi_finca_ns.response(401, "No autenticado")
    def post(self):
        """Crear una nueva finca como usuario existente."""
        return handle_create_finca()


@multi_finca_ns.route("/invite-user")
class InviteUserResource(Resource):
    """Invitar/Agregar un usuario existente a una finca."""

    invite_model = _models["invite_model"]

    @jwt_required()
    @multi_finca_ns.doc("invite_user_to_finca", security="jwt")
    @multi_finca_ns.expect(invite_model)
    @multi_finca_ns.response(201, "Usuario agregado a la finca")
    @multi_finca_ns.response(403, "No tiene permisos")
    @multi_finca_ns.response(404, "Usuario o finca no encontrados")
    def post(self):
        """Agregar un usuario existente a una finca con un rol específico."""
        return handle_invite_user()


@multi_finca_ns.route("/compare-kpis")
class CompareKPIsResource(Resource):
    """Comparar KPIs básicos entre todas las fincas del usuario."""

    @jwt_required()
    @multi_finca_ns.doc("compare_fincas_kpis", security="jwt")
    def get(self):
        """Obtener un reporte comparativo de KPIs entre las fincas del usuario."""
        return handle_compare_kpis()


__all__ = [
    "CheckAccessResource",
    "CompareKPIsResource",
    "CreateFincaResource",
    "CurrentFincaResource",
    "InviteUserResource",
    "MyFincasResource",
    "SwitchFincaResource",
    "current_finca_model",
    "finca_summary_model",
    "multi_finca_ns",
    "switch_finca_model",
    "switch_response_model",
]
