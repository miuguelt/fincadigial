"""Construcción de consultas multi-tenant, búsqueda, orden y paginación."""

import logging

from sqlalchemy import String as sa_String, and_, asc, cast as sa_cast, desc, or_
from sqlalchemy.orm import selectinload

logger = logging.getLogger(__name__)


def _apply_eager_loads(cls, query, include_relations: bool):
    relations_to_load: list[str] = []
    if include_relations:
        relations_to_load = list(cls._namespace_relations.keys())
    else:
        import flask

        requested_fields = (
            flask.request.args.get("fields", "").split(",")
            if flask.has_request_context()
            else []
        )
        dependency_map = getattr(cls, "_property_dependencies", {})
        for field in requested_fields:
            if field in dependency_map:
                rel = dependency_map[field]
                if rel not in relations_to_load:
                    relations_to_load.append(rel)

    if relations_to_load:
        try:
            for relation_name in relations_to_load:
                if not hasattr(cls, relation_name):
                    continue
                relation_attr = getattr(cls, relation_name)
                if (
                    hasattr(relation_attr.property, "lazy")
                    and relation_attr.property.lazy == "dynamic"
                ):
                    continue
                query = query.options(selectinload(relation_attr))
        except Exception as exc:
            logger.debug("Error aplicando eager loading en %s: %s", cls.__name__, exc)
    return query


def _apply_filters(cls, query, filters: dict):
    filter_conditions = []
    range_filter_fields = getattr(cls, "_range_filter_fields", {})
    for key, value in filters.items():
        if key == "_since":
            if hasattr(cls, "updated_at"):
                filter_conditions.append(cls.updated_at >= value)
                logger.debug("Delta sync filter: %s.updated_at >= %s", cls.__name__, value)
            continue

        source_field = range_filter_fields.get(key)
        if source_field and hasattr(cls, source_field):
            column = getattr(cls, source_field)
            if key.endswith("_from"):
                filter_conditions.append(column >= value)
            elif key.endswith("_to"):
                filter_conditions.append(column <= value)
            else:
                filter_conditions.append(column == value)
            continue

        if key in cls._filterable_fields and hasattr(cls, key):
            if isinstance(value, list):
                filter_conditions.append(getattr(cls, key).in_(value))
            else:
                filter_conditions.append(getattr(cls, key) == value)
        else:
            logger.warning(
                "Filtro ignorado: %s no está en _filterable_fields de %s",
                key,
                cls.__name__,
            )

    if filter_conditions:
        query = query.filter(and_(*filter_conditions))
    return query


def _apply_search(cls, query, search):
    search_str = str(search).strip()
    if not search_str:
        return query
    search_conditions = []
    clean_num = search_str.lstrip("#").strip()
    if clean_num.isdigit() and hasattr(cls, "id"):
        try:
            search_conditions.append(cls.id == int(clean_num))
        except Exception:
            pass
    for field in cls._searchable_fields:
        if hasattr(cls, field):
            col = getattr(cls, field)
            search_conditions.append(sa_cast(col, sa_String).ilike(f"%{search_str}%"))
    if search_conditions:
        query = query.filter(or_(*search_conditions))
    return query


def build_namespace_query(
    cls,
    filters=None,
    search=None,
    search_type: str = "auto",
    sort_by=None,
    sort_order: str = "asc",
    page=None,
    per_page=None,
    include_relations: bool = False,
):
    """Construye una consulta filtrada por tenant, soft-delete, búsqueda, orden y página."""
    _ = search_type  # Conservado por compatibilidad de firma histórica.
    from app.utils.tenant_context import apply_tenant_filter

    query = apply_tenant_filter(cls.query, cls)
    if hasattr(cls, "is_deleted"):
        query = query.filter(cls.is_deleted == False)  # noqa: E712

    query = _apply_eager_loads(cls, query, include_relations)
    if filters:
        query = _apply_filters(cls, query, filters)
    if search:
        query = _apply_search(cls, query, search)

    if sort_by and sort_by in cls._sortable_fields and hasattr(cls, sort_by):
        order_func = asc if sort_order.lower() == "asc" else desc
        query = query.order_by(order_func(getattr(cls, sort_by)))
    else:
        try:
            query = query.order_by(desc(cls.updated_at))
        except Exception:
            query = query.order_by(desc(cls.id))

    if page and per_page:
        query = query.paginate(page=page, per_page=per_page, error_out=False)
    return query


def format_paginated_response(query_result, include_relations: bool = False, depth: int = 1) -> dict:
    """Convierte un resultado paginado o lista a la estructura estándar de namespace."""
    if hasattr(query_result, "items"):
        items = [
            item.to_namespace_dict(include_relations=include_relations, depth=depth)
            for item in query_result.items
        ]
        return {
            "items": items,
            "total_items": query_result.total,
            "limit": query_result.per_page,
            "per_page": query_result.per_page,
            "page": query_result.page,
            "total_pages": query_result.pages,
            "has_next_page": query_result.has_next,
            "has_previous_page": query_result.has_prev,
        }
    items = [
        item.to_namespace_dict(include_relations=include_relations, depth=depth)
        for item in query_result
    ]
    return {
        "items": items,
        "total_items": len(items),
        "limit": len(items),
        "per_page": len(items),
        "page": 1,
        "total_pages": 1,
        "has_next_page": False,
        "has_previous_page": False,
    }
