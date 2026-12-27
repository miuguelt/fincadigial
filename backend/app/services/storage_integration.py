"""Adaptador multi-tenant de alto nivel sobre ``storage_provider``.

Asegura aislamiento estricto por finca (``finca_{id}/...``), validación de
tipos MIME y límite de tamaño configurable antes de delegar en el backend
activo (``STORAGE_BACKEND=local`` o ``s3``).
"""

from __future__ import annotations

import re
from collections.abc import Iterable, Mapping
from typing import Any

from app.services.storage_provider import (
    StorageError,
    StorageProvider,
    StorageSecurityError,
    get_storage_provider,
    normalize_storage_key,
)

DEFAULT_MAX_UPLOAD_BYTES = 10 * 1024 * 1024  # 10 MiB

DEFAULT_ALLOWED_MIME_TYPES: frozenset[str] = frozenset(
    {
        "image/jpeg",
        "image/png",
        "image/webp",
        "image/gif",
        "application/pdf",
        "text/plain",
        "text/csv",
        "application/json",
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    }
)

_SAFE_SEGMENT_RE = re.compile(r"^[a-zA-Z0-9._-]+$")


class StorageValidationError(StorageError):
    """Error de validación de carga (tamaño, MIME o formato de clave)."""


def validate_tenant_finca_id(finca_id: int) -> int:
    """Valida que ``finca_id`` sea un entero positivo no booleano."""
    if isinstance(finca_id, bool) or not isinstance(finca_id, int) or finca_id <= 0:
        raise StorageSecurityError(
            "finca_id debe ser un entero positivo para aislar el almacenamiento."
        )
    return finca_id


def tenant_prefix(finca_id: int) -> str:
    """Retorna el prefijo canónico de almacenamiento para una finca."""
    return f"finca_{validate_tenant_finca_id(finca_id)}"


def validate_tenant_key(key: str, finca_id: int) -> str:
    """Normaliza ``key`` y exige aislamiento estricto bajo ``finca_{id}/``."""
    prefix = f"{tenant_prefix(finca_id)}/"
    normalized = normalize_storage_key(key)
    if not normalized.startswith(prefix):
        raise StorageSecurityError(
            f"La clave '{normalized}' no pertenece al espacio aislado '{prefix}'."
        )
    relative_part = normalized[len(prefix) :]
    if not relative_part or relative_part.endswith("/"):
        raise StorageSecurityError(
            "La clave de almacenamiento debe incluir un nombre de archivo válido."
        )
    return normalized


def build_tenant_storage_key(finca_id: int, category: str, filename: str) -> str:
    """Construye una clave segura con formato ``finca_{id}/{category}/{filename}``."""
    prefix = tenant_prefix(finca_id)
    clean_category = normalize_storage_key(category)
    clean_filename = normalize_storage_key(filename)
    if "/" in clean_filename:
        raise StorageSecurityError(
            "El nombre de archivo no debe contener separadores de carpeta."
        )
    for segment in clean_category.split("/"):
        if not _SAFE_SEGMENT_RE.match(segment):
            raise StorageValidationError(
                f"Categoría de almacenamiento inválida: '{segment}'."
            )
    if not _SAFE_SEGMENT_RE.match(clean_filename):
        raise StorageValidationError(
            f"Nombre de archivo inválido para almacenamiento: '{clean_filename}'."
        )
    return validate_tenant_key(f"{prefix}/{clean_category}/{clean_filename}", finca_id)


def _normalize_mime_type(content_type: str | None) -> str:
    if not content_type or not isinstance(content_type, str):
        return ""
    return content_type.split(";", 1)[0].strip().lower()


def resolve_max_upload_bytes(config: Mapping[str, Any] | None) -> int:
    """Obtiene el límite de bytes desde configuración o usa el valor por defecto."""
    if not config or config.get("STORAGE_MAX_UPLOAD_BYTES") in (None, ""):
        return DEFAULT_MAX_UPLOAD_BYTES
    raw = config["STORAGE_MAX_UPLOAD_BYTES"]
    try:
        limit = int(raw)
    except (TypeError, ValueError) as exc:
        raise StorageValidationError(
            f"STORAGE_MAX_UPLOAD_BYTES inválido: '{raw}'."
        ) from exc
    if limit <= 0:
        raise StorageValidationError(
            "STORAGE_MAX_UPLOAD_BYTES debe ser mayor que cero."
        )
    return limit


def resolve_allowed_mime_types(config: Mapping[str, Any] | None) -> frozenset[str]:
    """Obtiene el conjunto permitido de MIME types desde configuración o default."""
    if not config or not config.get("STORAGE_ALLOWED_MIME_TYPES"):
        return DEFAULT_ALLOWED_MIME_TYPES
    raw = config["STORAGE_ALLOWED_MIME_TYPES"]
    if isinstance(raw, str):
        items = [part.strip().lower() for part in raw.split(",") if part.strip()]
    else:
        items = [_normalize_mime_type(str(part)) for part in raw]
        items = [item for item in items if item]
    if not items:
        raise StorageValidationError(
            "STORAGE_ALLOWED_MIME_TYPES no puede estar vacío."
        )
    return frozenset(items)


def validate_upload_payload(
    data: bytes,
    content_type: str | None,
    *,
    allowed_mime_types: Iterable[str] | None = None,
    max_bytes: int = DEFAULT_MAX_UPLOAD_BYTES,
) -> tuple[str, int]:
    """Valida el contenido binario, su tamaño máximo y su tipo MIME."""
    if not isinstance(data, (bytes, bytearray)):
        raise StorageValidationError("El contenido del archivo debe ser binario (bytes).")
    size_bytes = len(data)
    if size_bytes == 0:
        raise StorageValidationError("No se permite almacenar archivos vacíos.")
    if size_bytes > max_bytes:
        raise StorageValidationError(
            f"El archivo ({size_bytes} bytes) supera el máximo permitido ({max_bytes} bytes)."
        )

    normalized_mime = _normalize_mime_type(content_type)
    allowed = (
        frozenset(_normalize_mime_type(item) for item in allowed_mime_types)
        if allowed_mime_types is not None
        else DEFAULT_ALLOWED_MIME_TYPES
    )
    if not normalized_mime or normalized_mime not in allowed:
        raise StorageValidationError(
            f"Tipo MIME no permitido: '{normalized_mime or 'vacío'}'."
        )
    return normalized_mime, size_bytes


def _get_provider(
    provider: StorageProvider | None,
    config: Mapping[str, Any] | None,
) -> StorageProvider:
    return provider if provider is not None else get_storage_provider(config)


def save_upload_bytes(
    *,
    finca_id: int,
    key: str,
    data: bytes,
    content_type: str | None = None,
    allowed_mime_types: Iterable[str] | None = None,
    max_bytes: int | None = None,
    provider: StorageProvider | None = None,
    config: Mapping[str, Any] | None = None,
) -> dict[str, Any]:
    """Valida aislamiento/MIME/tamaño y persiste ``data`` en el proveedor activo."""
    safe_finca_id = validate_tenant_finca_id(finca_id)
    safe_key = validate_tenant_key(key, safe_finca_id)
    effective_max = (
        max_bytes if max_bytes is not None else resolve_max_upload_bytes(config)
    )
    effective_allowed = (
        allowed_mime_types
        if allowed_mime_types is not None
        else resolve_allowed_mime_types(config)
    )
    normalized_mime, size_bytes = validate_upload_payload(
        data,
        content_type,
        allowed_mime_types=effective_allowed,
        max_bytes=effective_max,
    )
    active_provider = _get_provider(provider, config)
    saved_key = active_provider.put_bytes(
        safe_key, bytes(data), content_type=normalized_mime
    )
    return {
        "key": saved_key,
        "finca_id": safe_finca_id,
        "size_bytes": size_bytes,
        "content_type": normalized_mime,
        "url": active_provider.get_url(saved_key),
    }


def read_upload_bytes(
    *,
    finca_id: int,
    key: str,
    provider: StorageProvider | None = None,
    config: Mapping[str, Any] | None = None,
) -> bytes:
    """Lee un archivo verificando estrictamente su aislamiento ``finca_{id}/``."""
    safe_key = validate_tenant_key(key, finca_id)
    return _get_provider(provider, config).get_bytes(safe_key)


def delete_upload(
    *,
    finca_id: int,
    key: str,
    provider: StorageProvider | None = None,
    config: Mapping[str, Any] | None = None,
) -> bool:
    """Elimina un archivo verificando estrictamente su aislamiento ``finca_{id}/``."""
    safe_key = validate_tenant_key(key, finca_id)
    return _get_provider(provider, config).delete(safe_key)


def upload_exists(
    *,
    finca_id: int,
    key: str,
    provider: StorageProvider | None = None,
    config: Mapping[str, Any] | None = None,
) -> bool:
    """Verifica existencia de un archivo dentro del espacio ``finca_{id}/``."""
    safe_key = validate_tenant_key(key, finca_id)
    return _get_provider(provider, config).exists(safe_key)
