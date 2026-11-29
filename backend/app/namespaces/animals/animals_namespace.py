import flask
from flask_restx import Resource, fields
import sqlalchemy as sa
from app import db
from flask_jwt_extended import jwt_required

# Asumir que animal_model está definido en modelos o utils
from app.models.animals import Animals
from app.utils.response_handler import APIResponse
from app.utils.cache_utils import safe_cached
from app.utils.namespace_helpers import create_optimized_namespace, _cache_clear
from app.utils.tree_builder import build_ancestor_tree, build_descendant_tree

animals_ns = create_optimized_namespace(
    name="animals",
    description="Animals operations",
    model_class=Animals,
    path="/animals",
)

animal_model = animals_ns.model(
    "Animal",
    {
        "record": fields.String(required=True),
        "sex": fields.String(required=True),
        "birth_date": fields.Date(required=True),
        "weight": fields.Float(required=True),
        "status": fields.String(default="Vivo"),
        "breeds_id": fields.Integer(required=True),
        "entry_date": fields.Date(),
        "purchase_date": fields.Date(),
        "sale_date": fields.Date(),
        "exit_date": fields.Date(),
        "exit_reason": fields.String(),
    },
)

# Note: Standard CRUD, dependencies, and batch checking are now handled by create_optimized_namespace
# custom routes like tree and status are kept below.


@animals_ns.route("/tree/ancestors")
class AnimalAncestorsTree(Resource):
    @jwt_required()
    def get(self):
        try:
            animal_id = flask.request.args.get("animal_id", type=int)
            if not animal_id:
                return APIResponse.error(
                    message="Parámetro animal_id es requerido", status_code=400
                )

            max_depth = flask.request.args.get("max_depth", default=5, type=int)
            if max_depth is None:
                max_depth = 5
            max_depth = max(0, min(max_depth, 12))
            fields_param = flask.request.args.get("fields")
            fields = (
                [f.strip() for f in fields_param.split(",") if f.strip()]
                if fields_param
                else None
            )

            tree = build_ancestor_tree(
                root_id=animal_id, max_depth=max_depth, fields=fields
            )

            return APIResponse.success(
                data=tree, message="Árbol de ancestros generado exitosamente"
            )
        except Exception as e:
            return APIResponse.error(
                message=f"Error al generar árbol de ancestros: {str(e)}"
            )


@animals_ns.route("/tree/descendants")
class AnimalDescendantsTree(Resource):
    @jwt_required()
    def get(self):
        try:
            animal_id = flask.request.args.get("animal_id", type=int)
            if not animal_id:
                return APIResponse.error(
                    message="Parámetro animal_id es requerido", status_code=400
                )

            max_depth = flask.request.args.get("max_depth", default=5, type=int)
            if max_depth is None:
                max_depth = 5
            max_depth = max(0, min(max_depth, 12))
            fields_param = flask.request.args.get("fields")
            fields = (
                [f.strip() for f in fields_param.split(",") if f.strip()]
                if fields_param
                else None
            )

            tree = build_descendant_tree(
                root_id=animal_id, max_depth=max_depth, fields=fields
            )

            return APIResponse.success(
                data=tree, message="Árbol de descendientes generado exitosamente"
            )
        except Exception as e:
            return APIResponse.error(
                message=f"Error al generar árbol de descendientes: {str(e)}"
            )


from app.utils.tenant_context import apply_tenant_filter


@animals_ns.route("/status")
class AnimalStatus(Resource):
    @jwt_required()
    @safe_cached(timeout=60, key_prefix="animals_status_stats")
    def get(self):
        try:
            # Aplicar aislamiento multi-inquilino (tenant isolation)
            query = db.session.query(Animals.status, sa.func.count(Animals.id))
            query = apply_tenant_filter(query, Animals)

            rows = query.group_by(Animals.status).all()
            total = sum(cnt for _status, cnt in rows)
            activos = 0
            try:
                from app.models.animals import AnimalStatus as AnimalStatusEnum

                for status, cnt in rows:
                    if str(status) == str(AnimalStatusEnum.Vivo) or status == "Vivo":
                        activos = cnt
                        break
            except Exception:
                for status, cnt in rows:
                    if status == "Vivo":
                        activos = cnt
                        break
            inactivos = total - activos
            return APIResponse.success(
                data={"total": total, "activos": activos, "inactivos": inactivos}
            )
        except Exception as e:
            return APIResponse.error(message=f"Error al obtener estadísticas: {str(e)}")


@animals_ns.route("/bulk-delete")
class AnimalBulkDelete(Resource):
    @animals_ns.doc("bulk_delete_animals")
    @jwt_required()
    def post(self):
        """Eliminar múltiples animales informando los que quedan bloqueados."""
        from app.utils.deletion.bulk import bulk_delete_message, bulk_delete_records

        try:
            data = flask.request.get_json() or {}
            ids = data.get("ids", [])
            if not ids:
                return APIResponse.validation_error("Se requieren IDs de animales")

            result = bulk_delete_records(Animals, [int(item) for item in ids])
            _cache_clear("Animals")

            return APIResponse.success(
                data=result,
                message=bulk_delete_message(result, "animales"),
            )
        except Exception as e:
            db.session.rollback()
            return APIResponse.error(
                message="No se pudo completar la eliminación masiva de animales.",
                details={"error": str(e)},
                status_code=500,
            )


@animals_ns.route("/batch-weight")
class AnimalBatchWeight(Resource):
    @jwt_required()
    def post(self):
        try:
            data = flask.request.get_json() or {}
            animal_ids = data.get("animal_ids")
            weight = data.get("weight")
            checkup_date = data.get("checkup_date")
            notes = data.get("notes")

            if not animal_ids or not isinstance(animal_ids, list):
                return APIResponse.validation_error(
                    {"animal_ids": "Se requiere lista de IDs"}
                )
            if weight is None:
                return APIResponse.validation_error({"weight": "Se requiere el peso"})

            from app.utils.tenant_context import get_current_finca_id

            finca_id = get_current_finca_id()

            results = Animals.batch_weight(
                animal_ids=animal_ids,
                weight=weight,
                checkup_date=checkup_date,
                notes=notes,
                finca_id=finca_id,
            )

            db.session.commit()
            _cache_clear("Animals")
            _cache_clear("Control")

            # Tiempo real: publicar el evento por cada animal para que los
            # clientes conectados por SSE refresquen sus tarjetas.
            try:
                from flask import current_app

                bus = current_app.extensions.get("event_bus")
                if bus:
                    for result in results:
                        bus.publish("animals", "update", result.id)
            except Exception:
                pass

            return APIResponse.success(
                data=[r.to_namespace_dict() for r in results],
                message=f"Pesaje masivo registrado para {len(results)} animales",
            )
        except Exception as e:
            db.session.rollback()
            return APIResponse.error(message=f"Error en pesaje masivo: {str(e)}")


@animals_ns.route("/batch-vaccinate")
class AnimalBatchVaccinate(Resource):
    @jwt_required()
    def post(self):
        try:
            data = flask.request.get_json() or {}
            animal_ids = data.get("animal_ids")
            vaccine_id = data.get("vaccine_id")
            vaccination_date = data.get("vaccination_date")
            dosis = data.get("dosis")
            batch_number = data.get("batch_number")
            next_due_date = data.get("next_due_date")
            notes = data.get("notes")

            if not animal_ids or not isinstance(animal_ids, list):
                return APIResponse.validation_error(
                    {"animal_ids": "Se requiere lista de IDs"}
                )
            if not vaccine_id:
                return APIResponse.validation_error(
                    {"vaccine_id": "Se requiere ID de vacuna"}
                )

            from app.utils.tenant_context import (
                get_current_finca_id,
                get_current_user_id,
            )

            finca_id = get_current_finca_id()
            user_id = get_current_user_id()

            results = Animals.batch_vaccinate(
                animal_ids=animal_ids,
                vaccine_id=vaccine_id,
                vaccination_date=vaccination_date,
                dosis=dosis,
                batch_number=batch_number,
                next_due_date=next_due_date,
                notes=notes,
                finca_id=finca_id,
                performed_by=user_id,
            )

            db.session.commit()
            _cache_clear("Animals")
            _cache_clear("Vaccinations")

            return APIResponse.success(
                data=[r.to_namespace_dict() for r in results],
                message=f"Vacunación masiva registrada para {len(results)} animales",
            )
        except Exception as e:
            db.session.rollback()
            return APIResponse.error(message=f"Error en vacunación masiva: {str(e)}")


sinigan_payload_model = animals_ns.model(
    "AnimalSiniganPayload",
    {
        "arete_sinigan": fields.String(
            required=True,
            description="Arete oficial SINIGAN (15 dígitos ISO 11784 ej: 170000123456789 o visual COL-XXX-XXXX)",
        ),
        "guia_movilizacion": fields.String(
            description="Guía Sanitaria de Movilización (GSMI) si ampara el ingreso oficial"
        ),
        "fecha_registro": fields.Date(
            description="Fecha de colocación o registro del arete (YYYY-MM-DD)"
        ),
        "predio_origen": fields.String(
            description="Nombre o RPP del predio de origen del animal"
        ),
        "notes": fields.String(description="Observaciones o referencia de chapeteo"),
    },
)


@animals_ns.route("/<int:animal_id>/sinigan")
class AnimalSiniganResource(Resource):
    """Consulta y asignación del arete oficial SINIGAN e identidad del animal."""

    @animals_ns.doc("get_animal_sinigan", description="Obtener datos oficiales SINIGAN del animal")
    @jwt_required()
    def get(self, animal_id):
        from app.utils.tenant_context import get_current_finca_id
        from app.services.sinigan_service import SiniganService

        finca_id = get_current_finca_id()
        data = SiniganService.get_animal_sinigan_details(animal_id, finca_id=finca_id)
        if not data:
            return APIResponse.error("Animal no encontrado o no pertenece a la finca activa", status_code=404)
        return APIResponse.success(data=data, message="Detalles SINIGAN obtenidos exitosamente")

    @animals_ns.doc("assign_animal_sinigan", description="Registrar o actualizar arete oficial SINIGAN")
    @animals_ns.expect(sinigan_payload_model)
    @jwt_required()
    def put(self, animal_id):
        from app.utils.tenant_context import get_current_finca_id
        from app.services.sinigan_service import (
            SiniganService,
            SiniganValidationError,
            SiniganConflictError,
        )

        finca_id = get_current_finca_id()
        payload = flask.request.get_json() or {}

        arete_sinigan = payload.get("arete_sinigan")
        if not arete_sinigan:
            return APIResponse.validation_error({"arete_sinigan": "El código de arete SINIGAN es requerido"})

        fecha_reg = None
        if payload.get("fecha_registro"):
            try:
                from datetime import datetime
                fecha_reg = datetime.strptime(str(payload["fecha_registro"])[:10], "%Y-%m-%d").date()
            except ValueError:
                return APIResponse.validation_error({"fecha_registro": "Formato de fecha inválido. Usar YYYY-MM-DD"})

        try:
            reg, identity = SiniganService.assign_sinigan_to_animal(
                animal_id=animal_id,
                arete_sinigan=arete_sinigan,
                finca_id=finca_id,
                guia_movilizacion=payload.get("guia_movilizacion"),
                fecha_registro=fecha_reg,
                predio_origen=payload.get("predio_origen"),
                notes=payload.get("notes"),
                commit=True,
            )
            _cache_clear("Animals")
            _cache_clear("SiniganRegistrations")

            details = SiniganService.get_animal_sinigan_details(animal_id, finca_id=finca_id)
            return APIResponse.success(
                data=details,
                message=f"Arete SINIGAN {reg.arete_sinigan} asignado exitosamente (Identidad: {identity.status.value})",
            )
        except SiniganValidationError as ve:
            return APIResponse.validation_error({"arete_sinigan": str(ve)})
        except SiniganConflictError as ce:
            return APIResponse.error(message=str(ce), status_code=409, error_code="SINIGAN_CONFLICT")
        except Exception as e:
            db.session.rollback()
            return APIResponse.error(message=f"Error asignando arete SINIGAN: {str(e)}", status_code=500)
