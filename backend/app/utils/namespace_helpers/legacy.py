"""Fachada compatible de ``namespace_helpers.legacy``.

El monolito original fue dividido en submódulos cohesivos bajo ``parts/``:
  - parts/cache_utils.py    (caché, ETag por tenant y respuestas condicionales)
  - parts/schema.py         (validación SQL, Swagger models, parsing booleano)
  - parts/errors.py         (errores de validación, integridad y versión 409)
  - parts/payload.py        (normalización de writes y efectos colaterales)
  - parts/query_params.py   (paginación, filtros, delta sync y export CSV)
  - parts/crud_resources.py (GET/HEAD/POST listado y GET/PUT/PATCH/DELETE detalle)
  - parts/aux_resources.py  (dependencies, batch-dependencies, metadata, bulk, stats)
  - parts/factory.py        (create_optimized_namespace)
"""

from app.utils.namespace_helpers.parts.cache_utils import (
    API_VERSION,
    _apply_related_invalidations,
    _cache_clear,
    _cache_get,
    _cache_set,
    _check_conditional_request,
    _detail_cache_clear,
    _detail_cache_get,
    _detail_cache_set,
    _etag_scope,
    _generate_cache_headers,
    _is_cache_busted,
    _scoped_etag,
    register_cache_endpoint,
)
from app.utils.namespace_helpers.parts.factory import create_optimized_namespace
from app.utils.namespace_helpers.parts.schema import (
    _build_models,
    _field_definitions_for_model,
    _parse_bool,
    _validate_sql_identifier,
)

__all__ = [
    "API_VERSION",
    "create_optimized_namespace",
    "_cache_clear",
    "_cache_set",
    "_cache_get",
    "_detail_cache_get",
    "_detail_cache_set",
    "_detail_cache_clear",
    "_generate_cache_headers",
    "_check_conditional_request",
    "register_cache_endpoint",
    "_is_cache_busted",
    "_apply_related_invalidations",
    "_validate_sql_identifier",
    "_field_definitions_for_model",
    "_build_models",
    "_parse_bool",
    "_etag_scope",
    "_scoped_etag",
]
