"""Recursos auxiliares: dependencies, batch-dependencies, metadata, bulk y stats."""

import logging
from typing import Any

import flask
from flask import jsonify, make_response as flask_make_response
from flask_restx import Resource

from app import db
from app.models.base_model import ValidationError
from app.utils.namespace_helpers.parts import cache_utils, errors
from app.utils.rbac import require_permission
from app.utils.response_handler import APIResponse

logger = logging.getLogger(__name__)


def _register_dependencies_resources(ns, ctx) -> None:
    model_class = ctx.model_class
    name = ctx.name
    maybe_rate_limit = ctx.maybe_rate_limit

    @ns.route("/<int:record_id>/dependencies")
    class ModelDependenciesResource(Resource):
        @ns.doc(
            "get_dependencies_" + name,
            description="Verificar dependencias de un registro antes de eliminar",
        )
        @maybe_rate_limit
        def get(self, record_id: int):
            try:
                instance = model_class.get_by_id(record_id)
                if not instance:
                    body, status = APIResponse.not_found(name.capitalize())
                    return flask_make_response(jsonify(body), status)

                from app.utils.deletion import build_deletion_report, dependencies_payload

                report = build_deletion_report(
                    model_class, record_id, with_samples=True, instance=instance
                )
                body, status = APIResponse.success(
                    data=dependencies_payload(report),
                    message="Dependencias verificadas exitosamente",
                )
                return flask_make_response(jsonify(body), status)
            except Exception as exc:
                logger.error(
                    "Error verificando dependencias de %s ID %s: %s",
                    model_class.__name__,
                    record_id,
                    exc,
                    exc_info=True,
                )
                body, status = APIResponse.error(
                    message="Error al verificar dependencias", status_code=500
                )
                return flask_make_response(jsonify(body), status)

    @ns.route("/batch-dependencies")
    class ModelBatchDependenciesResource(Resource):
        @ns.doc(
            "post_batch_dependencies_" + name,
            description="Verificación batch de dependencias para múltiples registros",
        )
        @maybe_rate_limit
        def post(self):
            try:
                data = flask.request.get_json() or {}
                record_ids = (
                    data.get("ids") or data.get(f"{name}_ids") or data.get("record_ids")
                )
                if not record_ids:
                    return APIResponse.error(
                        message="Se requiere lista de ids", status_code=400
                    )
                if not isinstance(record_ids, list):
                    return APIResponse.error(
                        message="ids debe ser una lista", status_code=400
                    )
                if len(record_ids) > 100:
                    return APIResponse.error(
                        message="Máximo 100 registros por consulta", status_code=400
                    )

                from app.utils.deletion import build_deletion_report

                existing_records = model_class.query.filter(
                    model_class.id.in_(record_ids)
                ).all()
                existing_by_id = {record.id: record for record in existing_records}
                results: dict[int, dict[str, Any]] = {}

                for record_id in record_ids:
                    instance = existing_by_id.get(record_id)
                    if instance is None:
                        results[record_id] = {
                            "exists": False,
                            "hasDependencies": False,
                            "canDelete": False,
                            "message": "Registro no encontrado",
                        }
                        continue
                    report = build_deletion_report(
                        model_class, record_id, instance=instance
                    )
                    results[record_id] = {
                        "exists": True,
                        "hasDependencies": report.total_dependents > 0,
                        "canDelete": report.can_delete,
                        "totalDependencies": report.total_dependents,
                        "message": report.message,
                        "blocking": [dep.to_dict() for dep in report.blocking],
                    }

                return APIResponse.success(
                    data={
                        "results": results,
                        "processed": len(record_ids),
                        "found": len(existing_by_id),
                    },
                    message="Verificación batch completada",
                )
            except Exception as exc:
                logger.error(
                    "Error en verificación batch de %s: %s",
                    model_class.__name__,
                    exc,
                    exc_info=True,
                )
                return APIResponse.error(
                    message="Error en verificación batch", status_code=500
                )


def _register_metadata_resource(ns, ctx) -> None:
    model_class = ctx.model_class
    name = ctx.name
    maybe_rate_limit = ctx.maybe_rate_limit

    @ns.route("/metadata")
    class ModelMetadataResource(Resource):
        @ns.doc(
            "metadata_" + name,
            description="Obtener metadatos del recurso (total, last_modified) sin body completo - optimizado para PWA",
        )
        @maybe_rate_limit
        def get(self):
            try:
                from sqlalchemy import func

                result = db.session.query(
                    func.count(model_class.id).label("total"),
                    func.max(model_class.updated_at).label("last_modified"),
                ).first()

                total_count = result.total if result else 0
                max_updated = None
                if result and result.last_modified:
                    max_updated = (
                        result.last_modified.isoformat()
                        if hasattr(result.last_modified, "isoformat")
                        else str(result.last_modified)
                    )

                allow_cache = not cache_utils._is_cache_busted(flask.request)
                etag = cache_utils._scoped_etag(model_class, total_count, max_updated)
                pwa_headers = cache_utils._generate_cache_headers(model_class, max_updated)
                pwa_headers["Cache-Control"] = "private, max-age=0, must-revalidate"

                if allow_cache and cache_utils._check_conditional_request(
                    etag, pwa_headers.get("Last-Modified")
                ):
                    resp = flask_make_response("", 304)
                else:
                    metadata = {
                        "success": True,
                        "data": {
                            "resource": name,
                            "total_count": total_count,
                            "last_modified": max_updated,
                            "etag": etag,
                        },
                    }
                    resp = flask_make_response(jsonify(metadata), 200)

                resp.headers["ETag"] = etag
                for key, val in pwa_headers.items():
                    resp.headers[key] = val
                return resp
            except Exception as exc:
                logger.error(
                    "Error obteniendo metadata de %s: %s",
                    model_class.__name__,
                    exc,
                    exc_info=True,
                )
                body, status = APIResponse.error(
                    "Error interno del servidor", details=None, status_code=500
                )
                return flask_make_response(jsonify(body), status)


def _register_bulk_resource(ns, ctx) -> None:
    model_class = ctx.model_class
    name = ctx.name
    entity = ctx.entity
    maybe_rate_limit = ctx.maybe_rate_limit

    @ns.route("/bulk")
    class ModelBulkResource(Resource):
        @ns.doc(
            "bulk_create_" + name,
            description="Crear múltiples registros (soporta shared data)",
        )
        @require_permission(entity, "create")
        @maybe_rate_limit
        def post(self):
            try:
                payload = flask.request.get_json() or {}
                if isinstance(payload, dict) and "items" in payload:
                    shared = payload.get("shared", {})
                    items = payload.get("items", [])
                    payload = [{**shared, **item} for item in items]

                if not isinstance(payload, list) or not payload:
                    return APIResponse.validation_error(
                        {"items": "Se requiere lista de objetos no vacía"}
                    )

                instances = model_class.bulk_create(payload)
                results = [inst.to_namespace_dict() for inst in instances]
                cache_utils._cache_clear(model_class.__name__)
                for instance in instances:
                    cache_utils._apply_related_invalidations(model_class, instance)
                return APIResponse.created(
                    results, message=f"{len(results)} registros creados"
                )
            except ValidationError as ve:
                db.session.rollback()
                return APIResponse.validation_error(errors.format_validation_errors(ve))
            except Exception as exc:
                db.session.rollback()
                logger.error("Error bulk create %s: %s", model_class.__name__, exc, exc_info=True)
                return APIResponse.error(
                    "Error interno del servidor", details=None, status_code=500
                )

        @ns.doc(
            "bulk_update_" + name,
            description="Actualizar múltiples registros (requiere ID en cada item)",
        )
        @require_permission(entity, "update")
        @maybe_rate_limit
        def put(self):
            try:
                payload = flask.request.get_json() or []
                if not isinstance(payload, list) or not payload:
                    return APIResponse.validation_error(
                        {"items": "Se requiere lista de objetos con ID"}
                    )

                instances = model_class.bulk_update(payload)
                results = [inst.to_namespace_dict() for inst in instances]
                cache_utils._cache_clear(model_class.__name__)
                for instance in instances:
                    cache_utils._apply_related_invalidations(model_class, instance)
                return APIResponse.success(
                    results, message=f"{len(results)} registros actualizados"
                )
            except ValidationError as ve:
                db.session.rollback()
                return APIResponse.validation_error(errors.format_validation_errors(ve))
            except Exception as exc:
                db.session.rollback()
                logger.error("Error bulk update %s: %s", model_class.__name__, exc, exc_info=True)
                return APIResponse.error(
                    "Error interno del servidor", details=None, status_code=500
                )

        @ns.doc("bulk_delete_" + name, description="Eliminar múltiples registros por ID")
        @require_permission(entity, "delete")
        @maybe_rate_limit
        def delete(self):
            try:
                data = flask.request.get_json() or {}
                ids = data.get("ids")
                if not ids or not isinstance(ids, list):
                    return APIResponse.error("Se requiere lista de IDs", status_code=400)

                from app.utils.tenant_context import apply_tenant_filter

                related_instances = (
                    apply_tenant_filter(model_class.query, model_class)
                    .filter(model_class.id.in_(ids))
                    .all()
                )
                count = model_class.bulk_delete(ids)
                cache_utils._cache_clear(model_class.__name__)
                for instance in related_instances:
                    cache_utils._apply_related_invalidations(model_class, instance)
                return APIResponse.success(
                    {"deleted_count": count}, message=f"{count} registros eliminados"
                )
            except Exception as exc:
                db.session.rollback()
                logger.error("Error bulk delete %s: %s", model_class.__name__, exc, exc_info=True)
                return APIResponse.error(
                    "Error interno del servidor", details=None, status_code=500
                )


def _register_stats_resource(ns, ctx) -> None:
    model_class = ctx.model_class
    name = ctx.name
    maybe_rate_limit = ctx.maybe_rate_limit

    @ns.route("/stats")
    class ModelStatsResource(Resource):
        @ns.doc("stats_" + name, description="Obtener estadísticas básicas del modelo")
        @maybe_rate_limit
        def get(self):
            try:
                stats = model_class.get_stats()
                body, status = APIResponse.success(
                    stats, message="Estadísticas obtenidas"
                )
                return flask_make_response(jsonify(body), status)
            except Exception as exc:
                logger.error(
                    "Error obteniendo stats %s: %s", model_class.__name__, exc, exc_info=True
                )
                body, status = APIResponse.error(
                    "Error interno del servidor", details=None, status_code=500
                )
                return flask_make_response(jsonify(body), status)


def register_aux_resources(ns, ctx) -> None:
    """Registra rutas auxiliares según las banderas habilitadas del namespace."""
    _register_dependencies_resources(ns, ctx)
    _register_metadata_resource(ns, ctx)
    if ctx.enable_bulk:
        _register_bulk_resource(ns, ctx)
    if ctx.enable_stats and hasattr(ctx.model_class, "get_stats"):
        _register_stats_resource(ns, ctx)
