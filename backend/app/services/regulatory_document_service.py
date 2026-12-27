"""Servicio de bóveda privada de documentos regulatorios (ICA/SINIGAN).

Almacena adjuntos fuera de ``static/``, valida allowlist de tipos MIME y tamaño
máximo (10 MB), sanitiza nombres de archivo, evita *path traversal*, calcula
hash SHA-256 y exige coincidencia estricta de ``finca_id`` en cada operación.
"""

from __future__ import annotations

import hashlib
import os
import re
import uuid
from datetime import UTC, date, datetime
from pathlib import Path
from typing import Any

from werkzeug.utils import secure_filename

from app import db
from app.models.regulatory import RegulatoryDocument

MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024  # 10 MB

ALLOWED_MIME_TYPES: dict[str, str] = {
    "application/pdf": ".pdf",
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp",
}

ALLOWED_EXTENSIONS_BY_MIME: dict[str, frozenset[str]] = {
    "application/pdf": frozenset({".pdf"}),
    "image/jpeg": frozenset({".jpg", ".jpeg"}),
    "image/png": frozenset({".png"}),
    "image/webp": frozenset({".webp"}),
}

INTERNAL_SOURCE_MIME_TYPES: dict[str, str] = {
    "text/csv": ".csv",
    "application/csv": ".csv",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": ".xlsx",
}

VALID_DOC_TYPES = frozenset(
    {
        "RSPP",
        "HIERRO",
        "RUV",
        "APNV",
        "GSMI",
        "BONO_VENTA",
        "DIN_SOPORTE",
        "CONCILIACION_SINIGAN",
        "OTRO",
    }
)

_RE_SAFE_FINCA_DIR = re.compile(r"^\d+$")


class DocumentValidationError(ValueError):
    """Error de validación de archivo regulatorio."""


class DocumentNotFoundError(LookupError):
    """Documento no encontrado o fuera de la finca activa."""


class DocumentStorageSecurityError(ValueError):
    """Violación de seguridad de almacenamiento (ruta insegura o traversal)."""


def _enum_str(value: Any) -> str:
    return str(getattr(value, "value", value) or "").strip()


def sanitize_original_filename(filename: str | None) -> str:
    """Limpia el nombre original de archivo evitando rutas y caracteres inseguros."""
    raw = (filename or "").replace("\x00", "").strip()
    base = raw.replace("\\", "/").split("/")[-1]
    cleaned = secure_filename(base)
    if not cleaned:
        return "documento"
    return cleaned[:180]


def compute_sha256(data: bytes) -> str:
    """Calcula el resumen hexadecimal SHA-256 (64 caracteres)."""
    return hashlib.sha256(data).hexdigest()


def validate_document_upload(
    filename: str | None,
    mime_type: str | None,
    size_bytes: int,
    *,
    allow_internal_tabular: bool = False,
) -> tuple[str, str, str]:
    """Valida nombre, tipo MIME y tamaño. Retorna ``(safe_name, norm_mime, ext)``."""
    safe_name = sanitize_original_filename(filename)
    norm_mime = (mime_type or "").split(";", 1)[0].strip().lower()

    allowed_map = dict(ALLOWED_MIME_TYPES)
    if allow_internal_tabular:
        allowed_map.update(INTERNAL_SOURCE_MIME_TYPES)

    if norm_mime not in allowed_map:
        permitidos = ", ".join(sorted(ALLOWED_MIME_TYPES))
        raise DocumentValidationError(
            f"Tipo MIME no permitido ('{norm_mime or 'desconocido'}'). Permitidos: {permitidos}."
        )

    ext = Path(safe_name).suffix.lower()
    if norm_mime in ALLOWED_EXTENSIONS_BY_MIME:
        valid_exts = ALLOWED_EXTENSIONS_BY_MIME[norm_mime]
        if ext and ext not in valid_exts:
            raise DocumentValidationError(
                f"La extensión '{ext}' no coincide con el tipo MIME '{norm_mime}'."
            )
    canonical_ext = allowed_map[norm_mime]

    if size_bytes <= 0:
        raise DocumentValidationError("El archivo está vacío.")
    if size_bytes > MAX_FILE_SIZE_BYTES:
        raise DocumentValidationError(
            "El archivo supera el límite máximo permitido de 10 MB."
        )

    return safe_name, norm_mime, canonical_ext


def resolve_private_storage_root(
    configured_dir: str | None = None,
    *,
    base_dir: str | None = None,
) -> str:
    """Resuelve la carpeta privada estrictamente fuera de ``static/``."""
    env_dir = (
        configured_dir
        if configured_dir is not None
        else os.getenv("REGULATORY_DOCS_DIR")
    )
    anchor = os.path.abspath(
        base_dir or os.path.join(os.path.dirname(__file__), "..", "..")
    )
    target = env_dir.strip() if env_dir and env_dir.strip() else os.path.join(
        anchor, "instance", "private_regulatory_docs"
    )
    resolved = os.path.abspath(target if os.path.isabs(target) else os.path.join(anchor, target))

    parts_lower = [p.lower() for p in Path(resolved).parts]
    if "static" in parts_lower:
        raise DocumentStorageSecurityError(
            "REGULATORY_DOCS_DIR no puede ubicarse dentro de un directorio 'static'."
        )
    return resolved


def resolve_safe_storage_path(storage_root: str, storage_key: str) -> str:
    """Valida que ``storage_key`` permanezca confinado dentro de ``storage_root``."""
    if not storage_key or "\x00" in storage_key:
        raise DocumentStorageSecurityError("Clave de almacenamiento inválida.")
    normalized_key = storage_key.replace("\\", "/")
    if normalized_key.startswith("/") or ".." in Path(normalized_key).parts:
        raise DocumentStorageSecurityError("Intento de path traversal bloqueado.")

    root_real = os.path.realpath(storage_root)
    candidate_real = os.path.realpath(os.path.join(root_real, *normalized_key.split("/")))
    if os.path.commonpath([root_real, candidate_real]) != root_real:
        raise DocumentStorageSecurityError("La ruta del documento excede la bóveda privada.")
    return candidate_real


def _coerce_doc_type(raw_doc_type: str | None):
    normalized = str(raw_doc_type or "OTRO").strip().upper()
    if normalized not in VALID_DOC_TYPES:
        raise DocumentValidationError(
            f"Tipo de documento inválido ('{normalized}'). Permitidos: {', '.join(sorted(VALID_DOC_TYPES))}."
        )
    col = getattr(RegulatoryDocument.__table__.c, "doc_type", None)
    enum_cls = getattr(col.type, "enum_class", None) if col is not None else None
    if enum_cls is not None and hasattr(enum_cls, normalized):
        return getattr(enum_cls, normalized)
    return normalized


def serialize_document(doc: RegulatoryDocument) -> dict[str, Any]:
    return {
        "id": doc.id,
        "finca_id": doc.finca_id,
        "doc_type": _enum_str(doc.doc_type),
        "original_filename": doc.original_filename,
        "mime_type": doc.mime_type,
        "size_bytes": doc.size_bytes,
        "sha256_hash": doc.sha256_hash,
        "uploaded_by": doc.uploaded_by,
        "uploaded_at": doc.uploaded_at.isoformat() if doc.uploaded_at else None,
        "expires_at": doc.expires_at.isoformat() if doc.expires_at else None,
    }


class RegulatoryDocumentService:
    """Bóveda privada de soportes regulatorios aislada por finca."""

    @classmethod
    def save_document_bytes(
        cls,
        finca_id: int,
        raw_bytes: bytes,
        *,
        original_filename: str,
        mime_type: str,
        doc_type: str,
        uploaded_by: int | None = None,
        expires_at: date | None = None,
        allow_internal_tabular: bool = False,
        storage_root_override: str | None = None,
    ) -> dict[str, Any]:
        """Valida, persiste en almacenamiento privado y registra metadatos + SHA-256."""
        safe_name, norm_mime, canonical_ext = validate_document_upload(
            original_filename,
            mime_type,
            len(raw_bytes),
            allow_internal_tabular=allow_internal_tabular,
        )
        finca_segment = str(int(finca_id))
        if not _RE_SAFE_FINCA_DIR.match(finca_segment):
            raise DocumentStorageSecurityError("Identificador de finca inválido.")

        coerced_type = _coerce_doc_type(doc_type)
        digest = compute_sha256(raw_bytes)
        storage_root = resolve_private_storage_root(storage_root_override)
        storage_key = f"{finca_segment}/{uuid.uuid4().hex}{canonical_ext}"
        full_path = resolve_safe_storage_path(storage_root, storage_key)

        os.makedirs(os.path.dirname(full_path), exist_ok=True)
        with open(full_path, "wb") as handle:
            handle.write(raw_bytes)

        doc = RegulatoryDocument(
            finca_id=finca_id,
            doc_type=coerced_type,
            original_filename=safe_name,
            storage_key=storage_key,
            mime_type=norm_mime,
            size_bytes=len(raw_bytes),
            sha256_hash=digest,
            uploaded_by=uploaded_by,
            uploaded_at=datetime.now(UTC),
            expires_at=expires_at,
            created_by=uploaded_by,
            updated_by=uploaded_by,
        )
        db.session.add(doc)
        db.session.commit()
        return serialize_document(doc)

    @staticmethod
    def list_documents(finca_id: int, *, doc_type: str | None = None) -> list[dict[str, Any]]:
        query = RegulatoryDocument.query.filter_by(
            finca_id=finca_id, is_deleted=False
        )
        if doc_type:
            query = query.filter_by(doc_type=_coerce_doc_type(doc_type))
        docs = query.order_by(RegulatoryDocument.uploaded_at.desc()).all()
        return [serialize_document(doc) for doc in docs]

    @staticmethod
    def get_document_for_download(
        finca_id: int,
        doc_id: int,
        *,
        storage_root_override: str | None = None,
    ) -> tuple[RegulatoryDocument, str]:
        doc = RegulatoryDocument.query.filter_by(
            id=doc_id, finca_id=finca_id, is_deleted=False
        ).first()
        if not doc:
            raise DocumentNotFoundError("Documento regulatorio no encontrado.")
        storage_root = resolve_private_storage_root(storage_root_override)
        full_path = resolve_safe_storage_path(storage_root, doc.storage_key)
        if not os.path.isfile(full_path):
            raise DocumentNotFoundError(
                "El archivo físico del documento no está disponible en la bóveda."
            )
        return doc, full_path

    @staticmethod
    def delete_document(
        finca_id: int, doc_id: int, *, user_id: int | None = None
    ) -> dict[str, Any]:
        doc = RegulatoryDocument.query.filter_by(
            id=doc_id, finca_id=finca_id, is_deleted=False
        ).first()
        if not doc:
            raise DocumentNotFoundError("Documento regulatorio no encontrado.")
        doc.is_deleted = True
        doc.deleted_at = datetime.now(UTC)
        doc.updated_by = user_id
        db.session.add(doc)
        db.session.commit()
        return serialize_document(doc)
