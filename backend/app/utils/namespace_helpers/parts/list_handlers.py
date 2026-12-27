"""Handlers HTTP de listado y creación para ``namespace_helpers.parts``."""

import logging

import flask
from flask import jsonify, make_response as flask_make_response
from sqlalchemy.exc import IntegrityError

from app import db
from app.models.base_model import ValidationError
from app.utils.namespace_helpers.parts import (
    cache_utils,
    errors,
    payload as payload_utils,
    query_params,
)
from app.utils.namespace_helpers.parts.schema import _parse_bool
from app.utils.response_handler import APIResponse, ResponseFormatter

logger = logging.getLogger(__name__)


def _handle_list_get(ctx):
    model_class = ctx.model_class
    name = ctx.name
    cached_payload = None
    stale_if_error = 0
    try:
        args_items = sorted(
            (k, v)
            for k, v in flask.request.args.items()
            if k not in ("cache_bust", "nocache", "_nocache", "_", "t")
        )
        cache_key = str(args_items)
        model_key = model_class.__name__
        cache_config = getattr(model_class, "_cache_config", {})
        stale_if_error = cache_config.get("stale_if_error", 0)
        prefer_cache = _parse_bool(flask.request.args.get("prefer_cache")) or _parse_bool(
            flask.request.args.get("offline_fallback")
        )
        allow_cache = ctx.cache_enabled and not cache_utils._is_cache_busted(flask.request)

        cache_is_stale = False
        if ctx.cache_enabled or stale_if_error > 0 or prefer_cache:
            cached_payload, cache_is_stale = cache_utils._cache_get(
                model_key,
                cache_key,
                model_class,
                allow_stale=(prefer_cache or stale_if_error > 0),
                allow_stale_seconds=stale_if_error,
            )

        if allow_cache and cached_payload and (prefer_cache or not cache_is_stale):
            cached_total = (
                cached_payload.get("meta", {}).get("pagination", {}).get("total_items", 0)
            )
            max_updated_cached = cache_utils.extract_max_updated(cached_payload.get("data"))
            return cache_utils.build_cached_response(
                cached_payload,
                model_class,
                (cached_total, max_updated_cached),
                max_updated_cached,
                cache_is_stale,
                '110 - "Contenido en caché expirado usado por prefer_cache/offline"',
            )

        max_page_size = int(flask.current_app.config.get("API_MAX_PAGE_SIZE", 500))
        page, per_page, pag_err = query_params.extract_pagination(
            flask.request.args, max_page_size
        )
        if pag_err is not None:
            return pag_err

        search_raw = flask.request.args.get("search", type=str) or flask.request.args.get(
            "q", type=str
        )
        search = search_raw.strip() if search_raw else None
        search_type = flask.request.args.get("search_type", default="auto", type=str)
        sort_by = flask.request.args.get("sort_by", type=str) or flask.request.args.get(
            "sort", type=str
        )
        sort_order = (
            flask.request.args.get("sort_order", type=str)
            or flask.request.args.get("sort_dir", type=str)
            or flask.request.args.get("order", type=str)
            or "desc"
        )
        include_rel = _parse_bool(flask.request.args.get("include_relations"))
        if not flask.request.args.get("include_relations") and search_type in ("dates", "all"):
            include_rel = True

        filters = query_params.extract_list_filters(model_class, flask.request.args)
        if filters:
            logger.debug("Filtros aplicados en %s: %s", model_class.__name__, filters)

        query_or_paginated = model_class.get_namespace_query(
            filters=filters or None,
            search=search,
            search_type=search_type,
            sort_by=sort_by,
            sort_order=sort_order,
            page=page,
            per_page=per_page,
            include_relations=include_rel,
        )
        data_struct = model_class.get_paginated_response(
            query_or_paginated, include_relations=include_rel
        )
        items = data_struct.get("items", [])
        page_val = data_struct.get("page", 1)
        per_page_val = data_struct.get("limit", data_struct.get("per_page", len(items)))
        total_val = data_struct.get("total_items", data_struct.get("total", len(items)))
        max_updated = cache_utils.extract_max_updated(items)

        fields_param = query_params.resolve_fields_param(flask.request.args)
        if fields_param:
            selected = {f.strip() for f in fields_param.split(",") if f.strip()}
            selected |= set(filters.keys()) if filters else set()
            if selected:
                items = [{k: v for k, v in obj.items() if k in selected} for obj in items]

        export_fmt = flask.request.args.get("export")
        if export_fmt and export_fmt.lower() == "csv":
            return query_params.build_csv_response(
                model_class, items, data_struct, max_updated
            )

        sanitized_items = ResponseFormatter.sanitize_for_frontend(items)
        response_payload, _ = APIResponse.paginated_success(
            data=sanitized_items,
            page=page_val,
            limit=per_page_val,
            total_items=total_val,
            message=f"Lista de {name} obtenida exitosamente",
        )
        etag = cache_utils._scoped_etag(model_class, total_val, max_updated)
        pwa_headers = cache_utils._generate_cache_headers(model_class, max_updated)

        if allow_cache and cache_utils._check_conditional_request(
            etag, pwa_headers.get("Last-Modified")
        ):
            resp = flask_make_response("", 304)
            resp.headers["ETag"] = etag
            for key, val in pwa_headers.items():
                resp.headers[key] = val
            return resp

        if ctx.cache_enabled:
            cache_utils._cache_set(model_key, cache_key, response_payload, model_class)

        resp = flask_make_response(jsonify(response_payload), 200)
        resp.headers["ETag"] = etag
        for key, val in pwa_headers.items():
            resp.headers[key] = val
        has_next = response_payload.get("meta", {}).get("pagination", {}).get(
            "has_next_page", False
        )
        resp.headers["X-Has-More"] = "true" if has_next else "false"
        resp.headers["X-Total-Count"] = str(total_val)
        return resp
    except Exception as exc:
        logger.error("Error listando %s: %s", model_class.__name__, exc, exc_info=True)
        if cached_payload and stale_if_error > 0:
            try:
                cached_total = (
                    cached_payload.get("meta", {})
                    .get("pagination", {})
                    .get("total_items", 0)
                )
                max_updated_cached = cache_utils.extract_max_updated(
                    cached_payload.get("data")
                )
                return cache_utils.build_stale_fallback_response(
                    cached_payload,
                    model_class,
                    (cached_total, max_updated_cached),
                    max_updated_cached,
                    '111 - "Respuesta en caché servida por error de backend"',
                )
            except Exception:
                logger.debug(
                    "No se pudo usar fallback de caché tras error de backend",
                    exc_info=True,
                )
        body, status = APIResponse.error(
            "Error interno del servidor",
            details={"context": f"list {model_class.__name__}"},
            status_code=500,
        )
        return flask_make_response(jsonify(body), status)


def _handle_list_post(ctx):
    model_class = ctx.model_class
    try:
        payload = flask.request.get_json(force=True, silent=True)
        if not payload or not isinstance(payload, dict):
            return errors.validation_error_response(
                {"payload": "Se requiere un objeto JSON válido y no vacío."},
                ctx.validation_error_status,
                ctx.is_public_create,
            )

        payload_utils.inject_jwt_finca_id(model_class, payload)
        payload_utils.normalize_write_payload(model_class, payload)
        instance = model_class.create(**payload)
        instance, result, instance_id = payload_utils.serialize_after_write(
            model_class, instance
        )

        cache_utils._cache_clear(model_class.__name__)
        cache_utils._detail_cache_clear(model_class.__name__, instance_id)
        cache_utils._apply_related_invalidations(model_class, instance)
        payload_utils.record_write_activity(
            model_class,
            instance,
            "create",
            instance_id,
            f"{model_class.__name__} creado",
            "Creacion desde API",
        )
        payload_utils.publish_event_bus(ctx.name, "create", instance_id)
        payload_utils.notify_new_user_if_needed(model_class, instance, instance_id)

        response = APIResponse.created(
            result, message=f"{model_class.__name__} creado exitosamente"
        )
        if isinstance(response, tuple) and len(response) >= 2:
            resp = flask_make_response(jsonify(response[0]), response[1])
            payload_utils.attach_no_cache_headers(resp, f'"{instance_id}"')
            return resp
        return response
    except ValidationError as ve:
        db.session.rollback()
        logger.warning("Validation error creating %s: %s", model_class.__name__, ve.message)
        formatted = errors.format_validation_errors(ve)
        conflict_detected = getattr(ve, "code", "").lower() in ("conflict", "unique")
        if not conflict_detected:
            err_items = (
                formatted.values()
                if isinstance(formatted, dict)
                else (formatted if isinstance(formatted, list) else [formatted])
            )
            conflict_detected = any(
                isinstance(err, str) and "ya existe" in err.lower() for err in err_items
            )
        if conflict_detected:
            return APIResponse.conflict(
                "Violación de unicidad", details={"validation_errors": formatted}
            )
        return errors.validation_error_response(
            formatted, ctx.validation_error_status, ctx.is_public_create
        )
    except IntegrityError as ie:
        return errors.handle_integrity_error(model_class, ie, "create")
    except Exception as exc:
        db.session.rollback()
        logger.error("Error creando %s: %s", model_class.__name__, exc, exc_info=True)
        return APIResponse.error(
            "Error interno del servidor",
            details={"context": f"create {model_class.__name__}"},
            status_code=500,
        )
