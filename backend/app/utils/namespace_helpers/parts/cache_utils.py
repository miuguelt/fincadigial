"""Helpers de caché, ETag por alcance tenant y respuestas condicionales."""

import logging
from typing import Any

from flask import jsonify, make_response as flask_make_response

from app.utils.cache_helpers import (
    _cache_clear,
    _cache_get,
    _cache_set,
    _check_conditional_request,
    _detail_cache_clear,
    _detail_cache_get,
    _detail_cache_set,
    _generate_cache_headers,
    register_cache_endpoint,
)

logger = logging.getLogger(__name__)

# Versión de la API para headers
API_VERSION = "1.0.0"

__all__ = [
    "API_VERSION",
    "_cache_clear",
    "_cache_get",
    "_cache_set",
    "_check_conditional_request",
    "_detail_cache_clear",
    "_detail_cache_get",
    "_detail_cache_set",
    "_generate_cache_headers",
    "register_cache_endpoint",
    "_is_cache_busted",
    "_apply_related_invalidations",
    "_etag_scope",
    "_scoped_etag",
    "extract_max_updated",
    "build_cached_response",
    "build_stale_fallback_response",
]


def _is_cache_busted(req) -> bool:
    """Detecta si el cliente solicitó omitir caché mediante query param o header."""
    if not req:
        return False
    for param in ("cache_bust", "nocache", "_nocache"):
        val = req.args.get(param)
        if val is not None:
            val_str = str(val).strip().lower()
            if val_str not in ("", "0", "false", "no"):
                return True
    cc = req.headers.get("Cache-Control", "").lower()
    pragma = req.headers.get("Pragma", "").lower()
    if "no-cache" in cc or "no-store" in cc or "no-cache" in pragma:
        return True
    return bool(req.headers.get("X-Cache-Bust"))


def _apply_related_invalidations(model_class, instance) -> None:
    """Invalida caché y publica eventos de modelos relacionados tras una escritura."""
    hook = getattr(model_class, "related_invalidations", None)
    if not hook or not instance:
        return
    try:
        from flask import current_app

        bus = current_app.extensions.get("event_bus")
        for rel in hook(instance) or []:
            model_name = rel.get("model")
            if model_name:
                _cache_clear(model_name)
                if rel.get("record_id") is not None:
                    _detail_cache_clear(model_name, rel["record_id"])
                logger.info(
                    "[cache] Invalidada caché de %s por write de %s (record_id=%s)",
                    model_name,
                    model_class.__name__,
                    rel.get("record_id"),
                )
            if bus and rel.get("endpoint"):
                bus.publish(rel["endpoint"], "update", rel.get("record_id"))
    except Exception:
        logger.debug(
            "No se pudieron aplicar invalidaciones relacionadas de %s",
            model_class.__name__,
            exc_info=True,
        )


def _etag_scope(model_class) -> str:
    """Segmenta ETag por usuario/finca para evitar 304 cruzados entre fincas."""
    try:
        cache_config = getattr(model_class, "_cache_config", {}) or {}
        if cache_config.get("type") == "public":
            return "public"

        from flask_jwt_extended import get_jwt, get_jwt_identity, verify_jwt_in_request

        verify_jwt_in_request(optional=True)
        jwt_data = get_jwt() or {}
        user_id = get_jwt_identity() or "anonymous"
        finca_id = jwt_data.get("finca_id") or "none"
        return f"user:{user_id}:finca:{finca_id}"
    except Exception:
        return "anonymous"


def _scoped_etag(model_class, *parts: Any) -> str:
    safe_parts = [str(part) if part is not None else "none" for part in parts]
    return f'"{_etag_scope(model_class)}:{"-".join(safe_parts)}"'


def extract_max_updated(items) -> str | None:
    """Retorna el ``updated_at`` máximo de una lista de diccionarios si existe."""
    try:
        if items:
            upd_vals = [
                item.get("updated_at")
                for item in items
                if isinstance(item, dict) and item.get("updated_at")
            ]
            if upd_vals:
                return max(upd_vals)
    except Exception:
        pass
    return None


def build_cached_response(
    cached_payload: dict,
    model_class,
    etag_parts: tuple[Any, ...],
    max_updated_cached: Any,
    cache_is_stale: bool,
    stale_warning: str,
):
    """Construye una respuesta 304 o 200 HIT/STALE con headers de caché."""
    etag = _scoped_etag(model_class, *etag_parts)
    cache_headers = _generate_cache_headers(model_class, max_updated_cached)
    cache_headers["X-Cache-Status"] = "STALE" if cache_is_stale else "HIT"
    if cache_is_stale:
        cache_headers["Warning"] = stale_warning

    if _check_conditional_request(etag, cache_headers.get("Last-Modified")):
        resp = flask_make_response("", 304)
    else:
        resp = flask_make_response(jsonify(cached_payload), 200)

    resp.headers["ETag"] = etag
    for key, val in cache_headers.items():
        resp.headers[key] = val
    return resp


def build_stale_fallback_response(
    cached_payload: dict,
    model_class,
    etag_parts: tuple[Any, ...],
    max_updated_cached: Any,
    warning_text: str,
):
    """Construye respuesta STALE-FALLBACK (200) cuando falla la consulta al backend."""
    etag = _scoped_etag(model_class, *etag_parts)
    cache_headers = _generate_cache_headers(model_class, max_updated_cached)
    cache_headers["X-Cache-Status"] = "STALE-FALLBACK"
    cache_headers["Warning"] = warning_text
    cache_headers["X-Offline-Fallback"] = "true"
    resp = flask_make_response(jsonify(cached_payload), 200)
    resp.headers["ETag"] = etag
    for key, val in cache_headers.items():
        resp.headers[key] = val
    return resp
