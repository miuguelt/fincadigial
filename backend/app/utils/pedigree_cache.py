"""Caché e invalidación multi-tenant por finca para árboles genealógicos."""

from __future__ import annotations

import hashlib
import threading
import flask
import sqlalchemy as sa
from app import cache
from app.utils.tenant_context import get_current_finca_id

_LOCAL_VERSIONS: dict[str, int] = {}
_VERSION_LOCK = threading.Lock()
_LISTENERS_REGISTERED = False
_VERSION_TTL_SECONDS = 86400 * 30


def _cache_timeout() -> int:
    try:
        return int(flask.current_app.config.get("CACHE_DEFAULT_TIMEOUT", 600))
    except Exception:
        return 600


def _safe_cache_get(key: str):
    """Lectura de caché con respaldo silencioso si Redis no está disponible."""
    try:
        return cache.get(key)
    except Exception:
        return None


def _safe_cache_set(key: str, value, timeout: int | None = None) -> None:
    """Escritura de caché con respaldo silencioso si Redis no está disponible."""
    try:
        if timeout is None:
            timeout = _cache_timeout()
        cache.set(key, value, timeout=timeout)
    except Exception:
        pass


def _safe_cache_delete(key: str) -> None:
    """Borrado de caché con respaldo silencioso si Redis no está disponible."""
    try:
        cache.delete(key)
    except Exception:
        pass


def resolve_tree_finca_scope(finca_id: int | None = None) -> str:
    """Resuelve el identificador de aislamiento por finca para claves de caché."""
    resolved = finca_id if finca_id is not None else get_current_finca_id()
    if resolved is None:
        return "global"
    try:
        return str(int(resolved))
    except (TypeError, ValueError):
        return "global"


def _version_key(finca_scope: str) -> str:
    return f"animal_tree:ver:{finca_scope}"


def get_tree_cache_version(finca_id: int | None = None) -> int:
    """Obtiene la versión actual de caché genealógica para la finca indicada."""
    scope = resolve_tree_finca_scope(finca_id)
    vkey = _version_key(scope)
    cached = _safe_cache_get(vkey)
    if cached is not None:
        try:
            ver = int(cached)
            with _VERSION_LOCK:
                local = _LOCAL_VERSIONS.get(scope, 1)
                if ver < local:
                    ver = local
                _LOCAL_VERSIONS[scope] = ver
            return ver
        except (TypeError, ValueError):
            pass
    with _VERSION_LOCK:
        ver = _LOCAL_VERSIONS.setdefault(scope, 1)
    _safe_cache_set(vkey, ver, timeout=_VERSION_TTL_SECONDS)
    return ver


def _bump_scope_version(scope: str) -> int:
    vkey = _version_key(scope)
    with _VERSION_LOCK:
        cached = _safe_cache_get(vkey)
        base = _LOCAL_VERSIONS.get(scope, 1)
        if cached is not None:
            try:
                base = max(base, int(cached))
            except (TypeError, ValueError):
                pass
        new_ver = base + 1
        _LOCAL_VERSIONS[scope] = new_ver
    _safe_cache_set(vkey, new_ver, timeout=_VERSION_TTL_SECONDS)
    return new_ver


def invalidate_finca_tree_cache(finca_id: int | None = None) -> None:
    """Incrementa la versión de caché genealógica de la finca y del alcance global."""
    scope = resolve_tree_finca_scope(finca_id)
    _bump_scope_version(scope)
    if scope != "global":
        _bump_scope_version("global")


def _cache_key(
    kind: str,
    root_id: int,
    max_depth: int,
    fields: list[str] | None,
    finca_id: int | None = None,
    version: int | None = None,
) -> str:
    """Construye la clave de caché aislada por finca, versión, tipo, raíz y campos."""
    scope = resolve_tree_finca_scope(finca_id)
    ver = version if version is not None else get_tree_cache_version(finca_id)
    fields_sig = "all"
    if fields:
        try:
            fields_sig = hashlib.sha1(
                (",".join(sorted(fields))).encode("utf-8")
            ).hexdigest()[:10]
        except Exception:
            fields_sig = "fields"
    return f"animal_tree:f{scope}:v{ver}:{kind}:{root_id}:d{max_depth}:{fields_sig}"


def invalidate_animal_tree_cache_for(
    root_id: int | None = None, finca_id: int | None = None
) -> None:
    """Invalida árboles genealógicos de la finca (soporta cambios en padres, hijos o fotos)."""
    try:
        invalidate_finca_tree_cache(finca_id=finca_id)
        if root_id is not None:
            for d in (1, 2, 3, 4, 5, 6):
                for kind in ("ancestors", "descendants"):
                    _safe_cache_delete(_cache_key(kind, root_id, d, None, finca_id=finca_id))
    except Exception:
        pass


def invalidate_all_animal_trees() -> None:
    """Invalida todas las fincas registradas en memoria y el alcance global."""
    with _VERSION_LOCK:
        scopes = list(_LOCAL_VERSIONS.keys())
    if "global" not in scopes:
        scopes.append("global")
    for scope in scopes:
        _bump_scope_version(scope)


def _on_animal_mutation(mapper, connection, target) -> None:
    finca_id = getattr(target, "finca_id", None)
    animal_id = getattr(target, "id", None)
    invalidate_animal_tree_cache_for(animal_id, finca_id=finca_id)


def _on_image_mutation(mapper, connection, target) -> None:
    finca_id = getattr(target, "finca_id", None)
    animal_id = getattr(target, "animal_id", None)
    invalidate_animal_tree_cache_for(animal_id, finca_id=finca_id)


def register_pedigree_cache_listeners() -> None:
    """Registra eventos SQLAlchemy para invalidar árboles ante altas, cambios o borrados."""
    global _LISTENERS_REGISTERED
    if _LISTENERS_REGISTERED:
        return
    try:
        from app.models.animals import Animals
        from app.models.animal_images import AnimalImages

        for ev_name in ("after_insert", "after_update", "after_delete"):
            sa.event.listen(Animals, ev_name, _on_animal_mutation)
            sa.event.listen(AnimalImages, ev_name, _on_image_mutation)
        _LISTENERS_REGISTERED = True
    except Exception:
        pass
