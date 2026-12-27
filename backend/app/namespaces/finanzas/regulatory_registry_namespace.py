"""Namespace REST para registro oficial predial (ICA / SINIGAN V6).

Expone rutas bajo ``/api/v1/regulatory`` con aislamiento estricto por
``finca_id``, bóveda documental privada y conciliación asistida por lote.
"""

from __future__ import annotations

import logging
from datetime import date

import flask
from flask import send_file
from flask_jwt_extended import jwt_required
from flask_restx import Namespace, Resource, fields

from app.services.regulatory_document_service import (
    MAX_FILE_SIZE_BYTES,
    DocumentNotFoundError,
    DocumentStorageSecurityError,
    DocumentValidationError,
    RegulatoryDocumentService,
)
from app.services.regulatory_profile_service import (
    DEFAULT_WARNING_DAYS,
    RegulatoryConflictError,
    RegulatoryNotFoundError,
    RegulatoryProfileService,
    RegulatoryValidationError,
)
from app.services.sinigan_reconciliation_service import (
    MAX_IMPORT_BYTES,
    ReconciliationForbiddenError,
    ReconciliationNotFoundError,
    ReconciliationValidationError,
    SiniganReconciliationService,
    can_apply_reconciliation,
    can_resolve_reconciliation,
)
from app.utils.response_handler import APIResponse
from app.utils.tenant_context import (
    get_current_finca_id,
    get_current_user_id,
    get_current_user_role,
)

logger = logging.getLogger(__name__)

regulatory_registry_ns = Namespace(
    "regulatory",
    description="Perfil regulatorio predial (RSPP, Hierro, RUV, documentos y conciliación SINIGAN)",
    path="/regulatory",
)

WRITE_ROLES = frozenset({"Administrador", "Propietario", "Capataz"})
ADMIN_ROLES = frozenset({"Administrador", "Propietario"})

profile_model = regulatory_registry_ns.model(
    "FarmRegulatoryProfileInput",
    {
        "rspp_code": fields.String(required=True, description="Código RSPP de 12 dígitos"),
        "rspp_status": fields.String(description="ACTIVO | EN_TRAMITE | VENCIDO | SUSPENDIDO"),
        "rspp_issued_at": fields.String(description="Fecha de expedición YYYY-MM-DD"),
        "rspp_expires_at": fields.String(description="Fecha de vencimiento YYYY-MM-DD"),
        "ica_office": fields.String(description="Oficina local ICA"),
        "municipality_dane_code": fields.String(description="Código DANE de 5 dígitos"),
        "holder_name": fields.String(description="Titular del predio"),
        "holder_document_type": fields.String(description="Tipo de documento del titular"),
        "holder_document_number": fields.String(description="Número de documento del titular"),
        "rspp_document_id": fields.Integer(description="ID de documento soporte RSPP"),
    },
)

brand_model = regulatory_registry_ns.model(
    "FarmBrandInput",
    {
        "brand_name": fields.String(required=True, description="Nombre o descripción del hierro"),
        "registration_number": fields.String(description="Número de registro municipal"),
        "municipality": fields.String(description="Municipio"),
        "department": fields.String(description="Departamento"),
        "authority_office": fields.String(description="Autoridad (Alcaldía/UMATA)"),
        "registered_at": fields.String(description="Fecha de registro YYYY-MM-DD"),
        "expires_at": fields.String(description="Fecha de vencimiento YYYY-MM-DD"),
        "is_active": fields.Boolean(description="Vigencia activa"),
        "document_id": fields.Integer(description="ID de documento soporte"),
    },
)

ruv_cycle_model = regulatory_registry_ns.model(
    "RuvCycleInput",
    {
        "ruv_number": fields.String(required=True, description="Número de acta RUV/APNV"),
        "cycle_code": fields.String(description="Código de ciclo (ej. 2026-C1)"),
        "record_type": fields.String(description="RUV | APNV"),
        "vaccinated_at": fields.String(required=True, description="Fecha vacunación YYYY-MM-DD"),
        "next_cycle_due_at": fields.String(description="Próximo ciclo YYYY-MM-DD"),
        "executing_entity": fields.String(description="Entidad ejecutora"),
        "bovine_count": fields.Integer(description="Bovinos vacunados"),
        "buffalo_count": fields.Integer(description="Bufalinos vacunados"),
        "declared_inventory_total": fields.Integer(description="Inventario total declarado"),
        "document_id": fields.Integer(description="ID de documento soporte"),
        "notes": fields.String(description="Observaciones"),
    },
)

resolve_item_model = regulatory_registry_ns.model(
    "ReconciliationResolutionInput",
    {
        "resolution": fields.String(
            required=True,
            description="PENDING | ACCEPT_OFFICIAL | KEEP_LOCAL | CREATE_DRAFT_ANIMAL | IGNORE",
        ),
    },
)


def _require_finca() -> tuple[int | None, tuple | None]:
    finca_id = get_current_finca_id()
    if not finca_id:
        return None, APIResponse.error("No hay finca seleccionada.", status_code=400)
    return finca_id, None


def _require_role(allowed_roles: frozenset[str], message: str) -> tuple | None:
    role = (get_current_user_role() or "").strip()
    if role not in allowed_roles:
        return APIResponse.forbidden(message)
    return None


def read_bounded_upload(stream, max_bytes: int, label: str) -> bytes:
    """Lee un stream acotado a ``max_bytes + 1`` para evitar agotar memoria."""
    data = stream.read(max_bytes + 1)
    if len(data) > max_bytes:
        limit_mb = max_bytes // (1024 * 1024)
        raise ValueError(
            f"El archivo {label} supera el límite máximo permitido de {limit_mb} MB."
        )
    return data


def _parse_expires_arg(raw_value: str | None) -> date | None:
    if not raw_value:
        return None
    try:
        return date.fromisoformat(raw_value.strip()[:10])
    except ValueError as exc:
        raise DocumentValidationError(
            "La fecha de vencimiento debe tener formato YYYY-MM-DD."
        ) from exc


@regulatory_registry_ns.route("/profile")
class RegulatoryProfileResource(Resource):
    @jwt_required()
    def get(self):
        finca_id, err = _require_finca()
        if err:
            return err
        profile = RegulatoryProfileService.get_profile(finca_id)
        return APIResponse.success(
            data=profile,
            message="Perfil regulatorio consultado." if profile else "La finca aún no tiene perfil RSPP configurado.",
        )

    @jwt_required()
    @regulatory_registry_ns.expect(profile_model)
    def put(self):
        finca_id, err = _require_finca()
        if err:
            return err
        role_err = _require_role(
            WRITE_ROLES, "No tienes permiso para modificar el perfil regulatorio."
        )
        if role_err:
            return role_err
        try:
            payload = flask.request.get_json(silent=True) or {}
            profile = RegulatoryProfileService.upsert_profile(
                finca_id, payload, user_id=get_current_user_id()
            )
            return APIResponse.success(data=profile, message="Perfil regulatorio guardado.")
        except RegulatoryValidationError as exc:
            return APIResponse.validation_error(str(exc), status_code=400)
        except RegulatoryNotFoundError as exc:
            return APIResponse.not_found(str(exc))
        except Exception as exc:
            logger.error("Error guardando perfil regulatorio: %s", exc, exc_info=True)
            return APIResponse.error("No fue posible guardar el perfil regulatorio.", status_code=500)


@regulatory_registry_ns.route("/brands")
class FarmBrandsResource(Resource):
    @jwt_required()
    def get(self):
        finca_id, err = _require_finca()
        if err:
            return err
        active_only = flask.request.args.get("active_only", "").lower() in {"1", "true", "yes"}
        brands = RegulatoryProfileService.list_brands(finca_id, active_only=active_only)
        return APIResponse.success(data=brands, message=f"{len(brands)} hierro(s) encontrados.")

    @jwt_required()
    @regulatory_registry_ns.expect(brand_model)
    def post(self):
        finca_id, err = _require_finca()
        if err:
            return err
        role_err = _require_role(WRITE_ROLES, "No tienes permiso para registrar hierros.")
        if role_err:
            return role_err
        try:
            payload = flask.request.get_json(silent=True) or {}
            brand = RegulatoryProfileService.create_brand(
                finca_id, payload, user_id=get_current_user_id()
            )
            return APIResponse.created(data=brand, message="Hierro municipal registrado.")
        except RegulatoryValidationError as exc:
            return APIResponse.validation_error(str(exc), status_code=400)


@regulatory_registry_ns.route("/brands/<int:brand_id>")
class FarmBrandItemResource(Resource):
    @jwt_required()
    def patch(self, brand_id: int):
        finca_id, err = _require_finca()
        if err:
            return err
        role_err = _require_role(WRITE_ROLES, "No tienes permiso para actualizar hierros.")
        if role_err:
            return role_err
        try:
            payload = flask.request.get_json(silent=True) or {}
            brand = RegulatoryProfileService.update_brand(
                finca_id, brand_id, payload, user_id=get_current_user_id()
            )
            return APIResponse.success(data=brand, message="Hierro municipal actualizado.")
        except RegulatoryNotFoundError as exc:
            return APIResponse.not_found(str(exc))
        except RegulatoryValidationError as exc:
            return APIResponse.validation_error(str(exc), status_code=400)


@regulatory_registry_ns.route("/ruv-cycles")
class RuvCyclesResource(Resource):
    @jwt_required()
    def get(self):
        finca_id, err = _require_finca()
        if err:
            return err
        cycles = RegulatoryProfileService.list_ruv_cycles(finca_id)
        return APIResponse.success(data=cycles, message=f"{len(cycles)} ciclo(s) RUV encontrados.")

    @jwt_required()
    @regulatory_registry_ns.expect(ruv_cycle_model)
    def post(self):
        finca_id, err = _require_finca()
        if err:
            return err
        role_err = _require_role(WRITE_ROLES, "No tienes permiso para registrar ciclos RUV.")
        if role_err:
            return role_err
        try:
            payload = flask.request.get_json(silent=True) or {}
            cycle = RegulatoryProfileService.create_ruv_cycle(
                finca_id, payload, user_id=get_current_user_id()
            )
            return APIResponse.created(data=cycle, message="Ciclo RUV registrado.")
        except RegulatoryConflictError as exc:
            return APIResponse.conflict(str(exc))
        except RegulatoryValidationError as exc:
            return APIResponse.validation_error(str(exc), status_code=400)


@regulatory_registry_ns.route("/ruv-cycles/<int:cycle_id>")
class RuvCycleItemResource(Resource):
    @jwt_required()
    def patch(self, cycle_id: int):
        finca_id, err = _require_finca()
        if err:
            return err
        role_err = _require_role(WRITE_ROLES, "No tienes permiso para actualizar ciclos RUV.")
        if role_err:
            return role_err
        try:
            payload = flask.request.get_json(silent=True) or {}
            cycle = RegulatoryProfileService.update_ruv_cycle(
                finca_id, cycle_id, payload, user_id=get_current_user_id()
            )
            return APIResponse.success(data=cycle, message="Ciclo RUV actualizado.")
        except RegulatoryNotFoundError as exc:
            return APIResponse.not_found(str(exc))
        except RegulatoryConflictError as exc:
            return APIResponse.conflict(str(exc))
        except RegulatoryValidationError as exc:
            return APIResponse.validation_error(str(exc), status_code=400)


@regulatory_registry_ns.route("/documents")
class RegulatoryDocumentsResource(Resource):
    @jwt_required()
    def get(self):
        finca_id, err = _require_finca()
        if err:
            return err
        try:
            doc_type = flask.request.args.get("doc_type")
            docs = RegulatoryDocumentService.list_documents(finca_id, doc_type=doc_type)
            return APIResponse.success(data=docs, message=f"{len(docs)} documento(s) encontrados.")
        except DocumentValidationError as exc:
            return APIResponse.validation_error(str(exc), status_code=400)

    @jwt_required()
    def post(self):
        finca_id, err = _require_finca()
        if err:
            return err
        role_err = _require_role(WRITE_ROLES, "No tienes permiso para subir documentos.")
        if role_err:
            return role_err
        upload = flask.request.files.get("file")
        if not upload or not upload.filename:
            return APIResponse.error("Debes adjuntar un archivo en el campo 'file'.", status_code=400)
        try:
            raw_bytes = read_bounded_upload(
                upload.stream, MAX_FILE_SIZE_BYTES, "regulatorio"
            )
            expires_at = _parse_expires_arg(flask.request.form.get("expires_at"))
            doc = RegulatoryDocumentService.save_document_bytes(
                finca_id,
                raw_bytes,
                original_filename=upload.filename,
                mime_type=upload.mimetype or "",
                doc_type=flask.request.form.get("doc_type") or "OTRO",
                uploaded_by=get_current_user_id(),
                expires_at=expires_at,
            )
            return APIResponse.created(data=doc, message="Documento regulatorio cargado.")
        except (DocumentValidationError, DocumentStorageSecurityError, ValueError) as exc:
            return APIResponse.error(str(exc), status_code=400)


@regulatory_registry_ns.route("/documents/<int:doc_id>/download")
class RegulatoryDocumentDownloadResource(Resource):
    @jwt_required()
    def get(self, doc_id: int):
        finca_id, err = _require_finca()
        if err:
            return err
        try:
            doc, full_path = RegulatoryDocumentService.get_document_for_download(
                finca_id, doc_id
            )
            response = send_file(
                full_path,
                mimetype=doc.mime_type,
                as_attachment=True,
                download_name=doc.original_filename,
            )
            response.headers["X-Content-Type-Options"] = "nosniff"
            response.headers["Cache-Control"] = "private, no-store"
            return response
        except DocumentNotFoundError as exc:
            return APIResponse.not_found(str(exc))
        except DocumentStorageSecurityError as exc:
            return APIResponse.error(str(exc), status_code=400)


@regulatory_registry_ns.route("/documents/<int:doc_id>")
class RegulatoryDocumentItemResource(Resource):
    @jwt_required()
    def delete(self, doc_id: int):
        finca_id, err = _require_finca()
        if err:
            return err
        role_err = _require_role(
            ADMIN_ROLES, "Solo Propietario o Administrador pueden eliminar documentos."
        )
        if role_err:
            return role_err
        try:
            doc = RegulatoryDocumentService.delete_document(
                finca_id, doc_id, user_id=get_current_user_id()
            )
            return APIResponse.success(data=doc, message="Documento eliminado.")
        except DocumentNotFoundError as exc:
            return APIResponse.not_found(str(exc))


@regulatory_registry_ns.route("/alerts")
class RegulatoryAlertsResource(Resource):
    @jwt_required()
    def get(self):
        finca_id, err = _require_finca()
        if err:
            return err
        warning_days = flask.request.args.get(
            "warning_days", default=DEFAULT_WARNING_DAYS, type=int
        )
        payload = RegulatoryProfileService.build_regulatory_alerts(
            finca_id, warning_days=max(0, min(warning_days, 365))
        )
        return APIResponse.success(
            data=payload,
            message=f"{payload['total']} alerta(s) preventiva(s) encontrada(s).",
        )


@regulatory_registry_ns.route("/reconciliation/batches")
class ReconciliationBatchesResource(Resource):
    @jwt_required()
    def get(self):
        finca_id, err = _require_finca()
        if err:
            return err
        batches = SiniganReconciliationService.list_batches(finca_id)
        return APIResponse.success(data=batches, message=f"{len(batches)} lote(s) encontrados.")

    @jwt_required()
    def post(self):
        finca_id, err = _require_finca()
        if err:
            return err
        role = get_current_user_role()
        if not can_resolve_reconciliation(role):
            return APIResponse.forbidden("No tienes permiso para cargar lotes de conciliación.")
        upload = flask.request.files.get("file")
        if not upload or not upload.filename:
            return APIResponse.error("Debes adjuntar un archivo CSV o XLSX en 'file'.", status_code=400)
        try:
            raw_bytes = read_bounded_upload(
                upload.stream, MAX_IMPORT_BYTES, "de conciliación"
            )
            batch = SiniganReconciliationService.create_batch_from_upload(
                finca_id,
                raw_bytes,
                filename=upload.filename,
                user_id=get_current_user_id(),
            )
            return APIResponse.created(
                data=batch,
                message="Lote analizado en staging. No se modificó ningún animal.",
            )
        except (
            ReconciliationValidationError,
            DocumentValidationError,
            DocumentStorageSecurityError,
            ValueError,
        ) as exc:
            return APIResponse.error(str(exc), status_code=400)


@regulatory_registry_ns.route("/reconciliation/batches/<int:batch_id>")
class ReconciliationBatchDetailResource(Resource):
    @jwt_required()
    def get(self, batch_id: int):
        finca_id, err = _require_finca()
        if err:
            return err
        try:
            batch = SiniganReconciliationService.get_batch_detail(finca_id, batch_id)
            return APIResponse.success(data=batch, message="Detalle del lote de conciliación.")
        except ReconciliationNotFoundError as exc:
            return APIResponse.not_found(str(exc))


@regulatory_registry_ns.route("/reconciliation/batches/<int:batch_id>/items/<int:item_id>")
class ReconciliationItemResource(Resource):
    @jwt_required()
    @regulatory_registry_ns.expect(resolve_item_model)
    def patch(self, batch_id: int, item_id: int):
        finca_id, err = _require_finca()
        if err:
            return err
        payload = flask.request.get_json(silent=True) or {}
        try:
            item = SiniganReconciliationService.resolve_item(
                finca_id,
                batch_id,
                item_id,
                resolution=payload.get("resolution") or "",
                user_id=get_current_user_id(),
                role=get_current_user_role(),
            )
            return APIResponse.success(data=item, message="Resolución registrada.")
        except ReconciliationForbiddenError as exc:
            return APIResponse.forbidden(str(exc))
        except ReconciliationNotFoundError as exc:
            return APIResponse.not_found(str(exc))
        except ReconciliationValidationError as exc:
            return APIResponse.error(str(exc), status_code=400)


@regulatory_registry_ns.route("/reconciliation/batches/<int:batch_id>/apply")
class ReconciliationBatchApplyResource(Resource):
    @jwt_required()
    def post(self, batch_id: int):
        finca_id, err = _require_finca()
        if err:
            return err
        if not can_apply_reconciliation(get_current_user_role()):
            return APIResponse.forbidden(
                "Solo Propietario o Administrador pueden aplicar un lote de conciliación."
            )
        try:
            result = SiniganReconciliationService.apply_batch(
                finca_id,
                batch_id,
                user_id=get_current_user_id(),
                role=get_current_user_role(),
            )
            return APIResponse.success(
                data=result,
                message="Lote aplicado. Los códigos importados permanecen sin verificar por la API oficial.",
            )
        except ReconciliationForbiddenError as exc:
            return APIResponse.forbidden(str(exc))
        except ReconciliationNotFoundError as exc:
            return APIResponse.not_found(str(exc))
        except ReconciliationValidationError as exc:
            return APIResponse.error(str(exc), status_code=400)
