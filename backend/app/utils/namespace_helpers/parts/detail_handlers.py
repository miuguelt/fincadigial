"""Handlers HTTP de detalle (GET/PUT/PATCH/DELETE) para ``namespace_helpers.parts``."""

from datetime import UTC, datetime
import logging
from typing import Any

import flask
from flask import jsonify, make_response as flask_make_response
from sqlalchemy.exc import IntegrityError

from app import db
from app.models.base_model import ValidationError
from app.services.task_completion_service import TaskCompletionNotAllowed
from app.utils.activity_logger import build_relations_from_instance
from app.utils.namespace_helpers.parts import (
    cache_utils,
    errors,
    payload as payload_utils,
)
from app.utils.namespace_helpers.parts.schema import _parse_bool
from app.utils.response_handler import APIResponse

logger = logging.getLogger(__name__)


def _handle_detail_get(ctx, record_id: int):
    model_class = ctx.model_class
    name = ctx.name
    cached_payload = None
    stale_if_error = 0
    try:
        cache_config = getattr(model_class, "_cache_config", {})
        stale_if_error = cache_config.get("stale_if_error", 0)
        prefer_cache = _parse_bool(flask.request.args.get("prefer_cache")) or _parse_bool(
            flask.request.args.get("offline_fallback")
        )
        allow_cache = ctx.cache_enabled and not cache_utils._is_cache_busted(flask.request)

        cache_is_stale = False
        if ctx.cache_enabled or stale_if_error > 0 or prefer_cache:
            cached_payload, cache_is_stale = cache_utils._detail_cache_get(
                model_class.__name__,
                record_id,
                model_class,
                allow_stale=(prefer_cache or stale_if_error > 0),
                allow_stale_seconds=stale_if_error,
            )

        if allow_cache and cached_payload and (prefer_cache or not cache_is_stale):
            max_updated_cached = (cached_payload.get("data") or {}).get("updated_at")
            return cache_utils.build_cached_response(
                cached_payload,
                model_class,
                (record_id, max_updated_cached),
                max_updated_cached,
                cache_is_stale,
                '110 - "Detalle en caché expirado usado por prefer_cache/offline"',
            )

        include_relations = (
            flask.request.args.get("include_relations", "false").lower() == "true"
        )
        instance = model_class.get_by_id(record_id, include_relations=include_relations)
        if not instance:
            body, status = APIResponse.not_found(name.capitalize())
            return flask_make_response(jsonify(body), status)

        data_obj = instance.to_namespace_dict(include_relations=include_relations)
        fields_param = flask.request.args.get("fields")
        if fields_param:
            selected = {f.strip() for f in fields_param.split(",") if f.strip()}
            data_obj = {k: v for k, v in data_obj.items() if k in selected}

        body, status = APIResponse.success(
            data=data_obj, message=f"{name.capitalize()} obtenido exitosamente"
        )
        resp = flask_make_response(jsonify(body), status)
        try:
            updated_at = data_obj.get("updated_at") if isinstance(data_obj, dict) else None
            etag = cache_utils._scoped_etag(model_class, record_id, updated_at)
            pwa_headers = cache_utils._generate_cache_headers(model_class, updated_at)
            pwa_headers["X-Cache-Status"] = "MISS"
            resp.headers["ETag"] = etag
            for key, val in pwa_headers.items():
                resp.headers[key] = val
            if ctx.cache_enabled:
                cache_utils._detail_cache_set(
                    model_class.__name__, record_id, body, model_class
                )
        except Exception:
            logger.debug("No se pudo cachear/etiquetar respuesta de detalle", exc_info=True)
        return resp
    except Exception as exc:
        logger.error(
            "Error obteniendo %s ID %s: %s", model_class.__name__, record_id, exc, exc_info=True
        )
        if cached_payload and stale_if_error > 0:
            try:
                max_updated_cached = (cached_payload.get("data") or {}).get("updated_at")
                return cache_utils.build_stale_fallback_response(
                    cached_payload,
                    model_class,
                    (record_id, max_updated_cached),
                    max_updated_cached,
                    '111 - "Detalle en caché servido por error de backend"',
                )
            except Exception:
                logger.debug(
                    "No se pudo usar fallback de caché para detalle tras error",
                    exc_info=True,
                )
        body, status = APIResponse.error(
            "Error interno del servidor",
            details={"context": f"get {model_class.__name__}"},
            status_code=500,
        )
        return flask_make_response(jsonify(body), status)


def _handle_detail_write(ctx, record_id: int, *, is_patch: bool):
    model_class = ctx.model_class
    name = ctx.name
    action_name = "patch" if is_patch else "update"
    instance = None
    expected_version = None
    try:
        instance = model_class.get_by_id(record_id)
        if not instance:
            return APIResponse.not_found(name.capitalize())

        raw_json = flask.request.get_json(force=True, silent=True)
        payload = (raw_json or {}) if is_patch else raw_json
        if (not is_patch and not payload) or not isinstance(payload, dict):
            msg = (
                "Se requiere un objeto JSON."
                if is_patch
                else "Se requiere un objeto JSON válido y no vacío."
            )
            return APIResponse.validation_error({"payload": msg})

        expected_version = errors.pop_expected_version(payload)
        if expected_version is not None and expected_version != getattr(
            instance, "version_id", None
        ):
            return errors.version_conflict_response(model_class, instance, expected_version)

        payload_utils.normalize_write_payload(model_class, payload)
        instance.update(**payload)
        instance, result, _ = payload_utils.serialize_after_write(
            model_class, instance, record_id=record_id
        )

        cache_utils._cache_clear(model_class.__name__)
        cache_utils._detail_cache_clear(model_class.__name__, record_id)
        cache_utils._apply_related_invalidations(model_class, instance)

        updated_fields = ", ".join(sorted(payload.keys()))
        fallback_desc = "Actualizacion parcial desde API" if is_patch else "Actualizacion desde API"
        payload_utils.record_write_activity(
            model_class,
            instance,
            "update",
            record_id,
            f"{model_class.__name__} actualizado",
            f"Campos actualizados: {updated_fields}" if updated_fields else fallback_desc,
        )
        payload_utils.publish_event_bus(name, "update", record_id)

        success_msg = (
            f"{name.capitalize()} actualizado parcialmente"
            if is_patch
            else f"{name.capitalize()} actualizado exitosamente"
        )
        response = APIResponse.success(data=result, message=success_msg)
        if isinstance(response, tuple) and len(response) >= 2:
            resp = flask_make_response(jsonify(response[0]), response[1])
            etag = (
                f'"{instance.id}-{instance.updated_at}"'
                if hasattr(instance, "updated_at")
                else f'"{instance.id}"'
            )
            payload_utils.attach_no_cache_headers(resp, etag)
            return resp
        return response
    except ValidationError as ve:
        db.session.rollback()
        logger.warning(
            "Validation error %s %s id=%s: %s",
            action_name,
            model_class.__name__,
            record_id,
            ve.message,
        )
        return APIResponse.validation_error(errors.format_validation_errors(ve))
    except TaskCompletionNotAllowed as exc:
        db.session.rollback()
        return APIResponse.conflict(str(exc))
    except IntegrityError as ie:
        return errors.handle_integrity_error(model_class, ie, action_name, record_id)
    except Exception as exc:
        db.session.rollback()
        from sqlalchemy.orm.exc import StaleDataError

        if isinstance(exc, StaleDataError):
            return errors.version_conflict_response(model_class, instance, expected_version)
        logger.error(
            "Error %s %s id=%s: %s", action_name, model_class.__name__, record_id, exc, exc_info=True
        )
        return APIResponse.error(
            "Error interno del servidor",
            details={"context": f"{action_name} {model_class.__name__}"},
            status_code=500,
        )


def _handle_detail_delete(ctx, record_id: int):
    model_class = ctx.model_class
    name = ctx.name
    try:
        instance = model_class.get_by_id(record_id)
        if not instance:
            body, status = APIResponse.not_found(name.capitalize())
            return flask_make_response(jsonify(body), status)

        from app.utils.deletion import (
            blocked_delete_response,
            build_deletion_report,
            integrity_error_response,
        )

        report = build_deletion_report(model_class, record_id, instance=instance)
        if not report.can_delete:
            body, status = blocked_delete_response(report)
            return flask_make_response(jsonify(body), status)

        cascading = report.cascading
        if cascading:
            logger.info(
                "Eliminando %s id=%s con %s registro(s) en cascada",
                model_class.__name__,
                record_id,
                report.cascade_total,
            )
        try:
            build_relations_from_instance(instance)
        except Exception:
            logger.debug("No se pudo preparar relations para delete", exc_info=True)

        try:
            instance.delete()
        except IntegrityError as ie:
            db.session.rollback()
            logger.warning(
                "La BD rechazó eliminar %s id=%s: %s", model_class.__name__, record_id, ie
            )
            body, status = integrity_error_response(ie, report.record_label)
            return flask_make_response(jsonify(body), status)

        cache_utils._cache_clear(model_class.__name__)
        cache_utils._detail_cache_clear(model_class.__name__, record_id)
        cache_utils._apply_related_invalidations(model_class, instance)

        response_data: dict[str, Any] = {"deleted_id": record_id}
        if cascading:
            response_data["cascade_deletions"] = {
                "total_records": report.cascade_total,
                "details": [dep.to_dict() for dep in cascading],
            }

        body, status = APIResponse.success(
            data=response_data,
            message=f"{name.capitalize()} eliminado exitosamente"
            + (
                f" con {report.cascade_total} registro(s) relacionados"
                if cascading
                else ""
            ),
        )
        resp = flask_make_response(jsonify(body), status)
        now = datetime.now(UTC).isoformat()
        payload_utils.attach_no_cache_headers(resp, f'"deleted-{record_id}-{now}"')
        payload_utils.publish_event_bus(name, "delete", record_id)
        return resp
    except Exception as exc:
        db.session.rollback()
        logger.error(
            "Error eliminando %s id=%s: %s", model_class.__name__, record_id, exc, exc_info=True
        )
        body, status = APIResponse.error(
            "Error interno del servidor",
            details={"context": f"delete {model_class.__name__}"},
            status_code=500,
        )
        return flask_make_response(jsonify(body), status)
