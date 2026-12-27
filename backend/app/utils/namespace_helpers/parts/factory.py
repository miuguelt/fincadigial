"""Factory ``create_optimized_namespace`` y contexto compartido."""

from collections.abc import Callable
from dataclasses import dataclass
from typing import Any

from flask_restx import Namespace

from app.utils.namespace_helpers.parts.aux_resources import register_aux_resources
from app.utils.namespace_helpers.parts.cache_utils import register_cache_endpoint
from app.utils.namespace_helpers.parts.crud_resources import (
    register_list_and_detail_resources,
)
from app.utils.namespace_helpers.parts.schema import _build_models


@dataclass(frozen=True)
class NamespaceContext:
    """Contexto inmutable compartido entre los recursos CRUD y auxiliares."""

    name: str
    entity: str
    model_class: type
    input_model: Any
    response_model: Any
    list_model: Any
    cache_enabled: bool
    enable_bulk: bool
    enable_patch: bool
    enable_stats: bool
    validation_error_status: int | None
    is_public_create: bool
    maybe_rate_limit: Callable


def _document_list_params(ns: Namespace, model_class: type) -> None:
    filter_params = list(getattr(model_class, "_filterable_fields", [])) + list(
        getattr(model_class, "_range_filter_fields", {}).keys()
    )
    ns.doc(
        params={
            "page": "Página (int)",
            "limit": "Elementos por página (int)",
            "search": "Texto de búsqueda simple (coincide por texto, ID exacto y fechas)",
            "sort_by": "Campo para ordenar (alias: sort)",
            "sort_order": "asc o desc (alias: sort_dir, order)",
            "include_relations": "true para incluir relaciones configuradas",
            "cache_bust": "1 para ignorar caché",
            "prefer_cache": "true para usar respuesta en caché incluso expirada (modo offline)",
            "offline_fallback": "alias de prefer_cache para conexiones inestables",
            "fields": "Lista de campos separados por coma a incluir en items (ej: id,name,status)",
            "export": "Exportar formato (csv); si se usa, ignora paginación salvo page/limit explícitos",
            **{f: f"Filtro por campo {f}" for f in filter_params},
        }
    )


def create_optimized_namespace(
    name: str,
    description: str,
    model_class: type,
    path: str | None = None,
    *,
    rbac_entity: str | None = None,
    permissions: dict[str, list[str]] | None = None,
    enable_bulk: bool = True,
    enable_patch: bool = True,
    enable_stats: bool = True,
    cache_enabled: bool = True,
    rate_limit_decorator: Callable | None = None,
    public_create: bool = False,
) -> Namespace:
    """Crea un namespace con CRUD auto-registrado y contratos consistentes."""
    _ = permissions  # Conservado por compatibilidad de firma histórica.
    ns = Namespace(name=name, description=description, path=path or f"/{name}")
    entity = rbac_entity or name
    register_cache_endpoint(name, model_class.__name__)

    input_model, response_model, list_model = _build_models(ns, model_class)
    validation_error_status = getattr(model_class, "_validation_error_status", None)
    is_public_create = public_create or getattr(model_class, "_public_create", False)

    def maybe_rate_limit(func):
        return rate_limit_decorator(func) if rate_limit_decorator else func

    ctx = NamespaceContext(
        name=name,
        entity=entity,
        model_class=model_class,
        input_model=input_model,
        response_model=response_model,
        list_model=list_model,
        cache_enabled=cache_enabled,
        enable_bulk=enable_bulk,
        enable_patch=enable_patch,
        enable_stats=enable_stats,
        validation_error_status=validation_error_status,
        is_public_create=is_public_create,
        maybe_rate_limit=maybe_rate_limit,
    )

    _document_list_params(ns, model_class)
    register_list_and_detail_resources(ns, ctx)
    register_aux_resources(ns, ctx)
    return ns
