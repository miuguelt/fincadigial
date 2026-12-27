"""Parsing de paginación, filtros, sincronización delta, selección de campos y CSV."""

import csv
import datetime as dt
import io
import logging

from flask import make_response as flask_make_response
from sqlalchemy import Date, DateTime, Enum as SQLEnum

from app.utils.namespace_helpers.parts.cache_utils import _scoped_etag

logger = logging.getLogger(__name__)

_FRONTEND_TO_BACKEND_MAP = {
    "father_id": "idFather",
    "mother_id": "idMother",
}


def extract_pagination(request_args, max_page_size: int):
    """Extrae y valida ``page`` y ``limit``/``per_page``."""
    page = request_args.get("page", type=int)
    per_page = request_args.get("limit", type=int) or request_args.get(
        "per_page", type=int
    )
    if page is not None and page < 1:
        return None, None, (
            {
                "success": False,
                "error": "Invalid pagination",
                "message": "page debe ser >= 1",
            },
            400,
        )
    if per_page is not None and per_page < 1:
        return None, None, (
            {
                "success": False,
                "error": "Invalid pagination",
                "message": "limit debe ser >= 1",
            },
            400,
        )
    if per_page is not None:
        per_page = min(per_page, max_page_size)
    return (page if page is not None else 1), (per_page if per_page is not None else 50), None


def _convert_filter_value(model_class, field: str, column_type, value):
    if column_type is None:
        return value
    if isinstance(column_type, SQLEnum) and field in getattr(
        model_class, "_enum_fields", {}
    ):
        enum_class = model_class._enum_fields[field]
        try:
            return enum_class(value)
        except (ValueError, KeyError):
            try:
                return enum_class[str(value).upper()]
            except KeyError:
                logger.warning("Valor enum inválido para %s: %s", field, value)
                return value
    if isinstance(column_type, (Date, DateTime)):
        try:
            if isinstance(column_type, DateTime):
                return dt.datetime.fromisoformat(value)
            return dt.date.fromisoformat(value)
        except (ValueError, TypeError):
            logger.warning("Fecha inválida para %s: %s", field, value)
            return value
    if hasattr(column_type, "python_type"):
        py_type = column_type.python_type
        if py_type is int:
            return int(value)
        if py_type is float:
            return float(value)
        if py_type is bool:
            return value.lower() in ("true", "1", "yes")
    return value


def extract_list_filters(model_class, request_args) -> dict:
    """Construye el diccionario de filtros convertidos más ``_since`` delta sync."""
    combined_args = dict(request_args)
    for fe_field, be_field in _FRONTEND_TO_BACKEND_MAP.items():
        if fe_field in request_args:
            combined_args[be_field] = request_args[fe_field]

    range_filter_fields = getattr(model_class, "_range_filter_fields", {})
    filterable_fields = list(getattr(model_class, "_filterable_fields", []))
    filterable_fields.extend(range_filter_fields.keys())

    filters: dict = {}
    for field in filterable_fields:
        if field not in combined_args:
            continue
        raw = combined_args.get(field)
        try:
            source_field = range_filter_fields.get(field, field)
            column = getattr(model_class, source_field, None)
            column_type = getattr(column, "type", None) if column is not None else None

            if raw and "," in raw:
                converted = []
                for item in (v.strip() for v in raw.split(",") if v.strip()):
                    try:
                        converted.append(
                            _convert_filter_value(model_class, field, column_type, item)
                        )
                    except (ValueError, TypeError):
                        converted.append(item)
                filters[field] = converted
            else:
                filters[field] = _convert_filter_value(
                    model_class, field, column_type, raw
                )
        except Exception as exc:
            logger.warning("No se pudo convertir filtro %s=%s: %s", field, raw, exc)
            filters[field] = (
                [v.strip() for v in raw.split(",") if v.strip()]
                if raw and "," in raw
                else raw
            )

    since_param = request_args.get("since", type=str)
    if since_param:
        try:
            filters["_since"] = dt.datetime.fromisoformat(
                since_param.replace("Z", "+00:00")
            )
            logger.debug("Delta sync enabled: since=%s", filters["_since"])
        except (ValueError, TypeError) as exc:
            logger.warning("Parámetro 'since' inválido: %s - %s", since_param, exc)

    return filters


def _looks_like_date(text: str) -> bool:
    s = (text or "").strip()
    if not s:
        return False
    if s.isdigit() and len(s) == 4:
        return True
    if "-" in s or "/" in s:
        parts = s.replace("/", "-").split("-")
        return len(parts) in (2, 3) and all(p.isdigit() for p in parts)
    return False


def resolve_fields_param(request_args) -> str | None:
    """Devuelve ``fields`` salvo cuando la búsqueda es por fechas (objeto completo)."""
    fields_param = request_args.get("fields")
    try:
        raw_search = request_args.get("search", type=str) or ""
        search_type = (
            request_args.get("search_type", default="auto", type=str) or "auto"
        ).lower()
        if fields_param and (
            search_type in ("dates", "all")
            or (search_type == "auto" and _looks_like_date(raw_search))
        ):
            return None
    except Exception:
        pass
    return fields_param


def build_csv_response(model_class, items: list, data_struct: dict, max_updated):
    """Genera una respuesta CSV preservando orden de columnas y ETag débil."""
    output = io.StringIO()
    headers: list[str] = []
    for item in items:
        for key in item.keys():
            if key not in headers:
                headers.append(key)
    writer = csv.DictWriter(output, fieldnames=headers)
    writer.writeheader()
    for row in items:
        writer.writerow(row)
    resp = flask_make_response(output.getvalue(), 200)
    resp.headers["Content-Type"] = "text/csv; charset=utf-8"
    resp.headers["Content-Disposition"] = (
        f"attachment; filename={model_class.__name__.lower()}_export.csv"
    )
    if max_updated:
        total = data_struct.get("total", data_struct.get("total_items", len(items)))
        resp.headers["ETag"] = f"W/{_scoped_etag(model_class, total, max_updated)}"
    return resp
