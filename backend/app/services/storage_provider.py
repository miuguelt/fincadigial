"""Abstracción de almacenamiento de objetos (local y compatible con S3).

Permite operar con disco local en desarrollo Windows y migrar a AWS S3,
Cloudflare R2 o MinIO en producción sin acoplar los servicios al proveedor.
"""

from __future__ import annotations

import io
import os
import posixpath
from abc import ABC, abstractmethod
from collections.abc import Mapping
from pathlib import Path
from typing import Any
from urllib.parse import quote, unquote


class StorageError(RuntimeError):
    """Error base para operaciones de almacenamiento."""


class StorageSecurityError(StorageError):
    """Se lanza cuando una clave intenta escapar del directorio raíz permitido."""


class StorageNotFoundError(FileNotFoundError):
    """Se lanza cuando el objeto solicitado no existe en el almacenamiento."""


def normalize_storage_key(key: str) -> str:
    """Normaliza y valida una clave relativa de almacenamiento.

    Rechaza rutas vacías, bytes nulos, prefijos de unidad Windows, rutas
    absolutas con recorrido ascendente y segmentos ``..`` (incluyendo codificación
    porcentual).
    """
    if not isinstance(key, str):
        raise StorageSecurityError("La clave de almacenamiento debe ser una cadena.")

    raw = key.strip()
    if not raw:
        raise StorageSecurityError("La clave de almacenamiento no puede estar vacía.")
    if "\x00" in raw:
        raise StorageSecurityError("La clave de almacenamiento contiene bytes nulos.")

    decoded = unquote(raw)
    if "\x00" in decoded:
        raise StorageSecurityError(
            "La clave de almacenamiento codificada contiene bytes nulos."
        )

    unified = raw.replace("\\", "/")
    decoded_unified = decoded.replace("\\", "/")

    # Rechazar letras de unidad Windows (ej. C:/archivo) o prefijos UNC
    for candidate in (unified, decoded_unified):
        if len(candidate) >= 2 and candidate[1] == ":" and candidate[0].isalpha():
            raise StorageSecurityError(
                "No se permiten rutas absolutas de unidad en la clave de almacenamiento."
            )
        if candidate.startswith("//"):
            raise StorageSecurityError(
                "No se permiten rutas UNC en la clave de almacenamiento."
            )
        parts = [part for part in candidate.split("/") if part not in ("", ".")]
        if any(part == ".." for part in parts):
            raise StorageSecurityError(
                "La clave de almacenamiento contiene un intento de path traversal."
            )

    cleaned = unified.lstrip("/")
    normalized = posixpath.normpath(cleaned)
    if normalized in ("", ".", "/") or normalized.startswith("../"):
        raise StorageSecurityError("La clave de almacenamiento normalizada no es válida.")
    return normalized


class StorageProvider(ABC):
    """Contrato común para proveedores de almacenamiento de archivos."""

    @abstractmethod
    def put_bytes(
        self, key: str, data: bytes, content_type: str | None = None
    ) -> str:
        """Guarda un arreglo de bytes bajo ``key`` y retorna la clave normalizada."""

    @abstractmethod
    def get_bytes(self, key: str) -> bytes:
        """Lee y retorna el contenido completo almacenado bajo ``key``."""

    @abstractmethod
    def delete(self, key: str) -> bool:
        """Elimina ``key``. Retorna ``True`` si existía y fue eliminado."""

    @abstractmethod
    def exists(self, key: str) -> bool:
        """Indica si ``key`` existe actualmente en el proveedor."""

    @abstractmethod
    def get_url(self, key: str, expires_in: int = 3600) -> str:
        """Retorna una URL de acceso (relativa o prefirmada) para ``key``."""


class LocalStorageProvider(StorageProvider):
    """Proveedor de almacenamiento en sistema de archivos local (default en dev)."""

    def __init__(
        self,
        base_dir: str | Path,
        base_url_prefix: str = "/api/v1/public/images",
    ) -> None:
        if not base_dir:
            raise ValueError("base_dir es obligatorio para LocalStorageProvider.")
        self.base_dir = Path(base_dir).resolve()
        self.base_url_prefix = base_url_prefix.rstrip("/")

    def _resolve_safe_path(self, key: str) -> Path:
        normalized_key = normalize_storage_key(key)
        candidate = (self.base_dir / Path(*normalized_key.split("/"))).resolve()
        if not candidate.is_relative_to(self.base_dir):
            raise StorageSecurityError(
                "La ruta resuelta queda fuera del directorio base de almacenamiento."
            )
        if candidate == self.base_dir:
            raise StorageSecurityError(
                "La clave de almacenamiento no puede apuntar al directorio raíz."
            )
        return candidate

    def put_bytes(
        self, key: str, data: bytes, content_type: str | None = None
    ) -> str:
        del content_type  # El sistema de archivos local no persiste MIME en el archivo.
        normalized_key = normalize_storage_key(key)
        target = self._resolve_safe_path(normalized_key)
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(data)
        return normalized_key

    def get_bytes(self, key: str) -> bytes:
        target = self._resolve_safe_path(key)
        if not target.exists() or not target.is_file():
            raise StorageNotFoundError(f"No se encontró el archivo '{key}'.")
        return target.read_bytes()

    def delete(self, key: str) -> bool:
        target = self._resolve_safe_path(key)
        if not target.exists() or not target.is_file():
            return False
        target.unlink()
        return True

    def exists(self, key: str) -> bool:
        target = self._resolve_safe_path(key)
        return target.exists() and target.is_file()

    def get_url(self, key: str, expires_in: int = 3600) -> str:
        del expires_in
        normalized_key = normalize_storage_key(key)
        encoded = quote(normalized_key, safe="/")
        return f"{self.base_url_prefix}/{encoded}"


def _is_not_found_client_error(exc: Exception) -> bool:
    """Detecta errores de objeto inexistente provenientes de clientes S3/boto3."""
    response = getattr(exc, "response", None)
    if not isinstance(response, Mapping):
        return False
    error = response.get("Error", {})
    code = str(error.get("Code", ""))
    status = str(response.get("ResponseMetadata", {}).get("HTTPStatusCode", ""))
    return code in {"404", "NoSuchKey", "NotFound"} or status == "404"


class S3StorageProvider(StorageProvider):
    """Proveedor compatible con AWS S3, Cloudflare R2 y MinIO.

    Realiza la importación de ``boto3`` de forma perezosa para no exigir la
    dependencia en entornos de desarrollo local Windows que usan disco local.
    """

    def __init__(
        self,
        bucket: str,
        *,
        endpoint_url: str | None = None,
        region_name: str | None = None,
        access_key_id: str | None = None,
        secret_access_key: str | None = None,
        prefix: str = "",
        public_base_url: str | None = None,
        client: Any | None = None,
    ) -> None:
        clean_bucket = (bucket or "").strip()
        if not clean_bucket:
            raise ValueError("S3_BUCKET es obligatorio cuando STORAGE_BACKEND=s3.")

        self.bucket = clean_bucket
        self.endpoint_url = (endpoint_url or "").strip() or None
        self.region_name = (region_name or "").strip() or None
        self.access_key_id = (access_key_id or "").strip() or None
        self.secret_access_key = (secret_access_key or "").strip() or None
        self.prefix = normalize_storage_key(prefix) if prefix and prefix.strip() else ""
        self.public_base_url = (public_base_url or "").strip().rstrip("/") or None
        self._client = client

    def _get_client(self) -> Any:
        if self._client is not None:
            return self._client

        try:
            import boto3  # type: ignore[import-not-found]
        except ImportError as exc:
            raise RuntimeError(
                "boto3 no está instalado. Instálalo en el entorno de producción "
                "para usar STORAGE_BACKEND=s3."
            ) from exc

        kwargs: dict[str, Any] = {}
        if self.endpoint_url:
            kwargs["endpoint_url"] = self.endpoint_url
        if self.region_name:
            kwargs["region_name"] = self.region_name
        if self.access_key_id:
            kwargs["aws_access_key_id"] = self.access_key_id
        if self.secret_access_key:
            kwargs["aws_secret_access_key"] = self.secret_access_key

        self._client = boto3.client("s3", **kwargs)
        return self._client

    def _full_key(self, key: str) -> str:
        normalized = normalize_storage_key(key)
        if not self.prefix:
            return normalized
        return f"{self.prefix}/{normalized}"

    def put_bytes(
        self, key: str, data: bytes, content_type: str | None = None
    ) -> str:
        normalized = normalize_storage_key(key)
        full_key = self._full_key(normalized)
        params: dict[str, Any] = {
            "Bucket": self.bucket,
            "Key": full_key,
            "Body": io.BytesIO(data),
        }
        if content_type:
            params["ContentType"] = content_type
        self._get_client().put_object(**params)
        return normalized

    def get_bytes(self, key: str) -> bytes:
        full_key = self._full_key(key)
        try:
            response = self._get_client().get_object(Bucket=self.bucket, Key=full_key)
        except Exception as exc:
            if _is_not_found_client_error(exc):
                raise StorageNotFoundError(
                    f"No se encontró el objeto S3 '{full_key}'."
                ) from exc
            raise
        body = response["Body"]
        return body.read()

    def delete(self, key: str) -> bool:
        full_key = self._full_key(key)
        if not self.exists(key):
            return False
        self._get_client().delete_object(Bucket=self.bucket, Key=full_key)
        return True

    def exists(self, key: str) -> bool:
        full_key = self._full_key(key)
        try:
            self._get_client().head_object(Bucket=self.bucket, Key=full_key)
            return True
        except Exception as exc:
            if _is_not_found_client_error(exc):
                return False
            raise

    def get_url(self, key: str, expires_in: int = 3600) -> str:
        full_key = self._full_key(key)
        if self.public_base_url:
            return f"{self.public_base_url}/{quote(full_key, safe='/')}"
        return self._get_client().generate_presigned_url(
            "get_object",
            Params={"Bucket": self.bucket, "Key": full_key},
            ExpiresIn=expires_in,
        )


def _resolve_config_source(config: Mapping[str, Any] | None) -> Mapping[str, Any]:
    if config is not None:
        return config
    try:
        import flask

        if flask.has_app_context():
            return flask.current_app.config
    except ImportError:
        pass
    return os.environ


def get_storage_provider(
    config: Mapping[str, Any] | None = None,
) -> StorageProvider:
    """Construye el proveedor de almacenamiento según ``STORAGE_BACKEND``."""
    source = _resolve_config_source(config)
    backend = str(source.get("STORAGE_BACKEND") or "local").strip().lower()

    if backend == "local":
        base_dir = (
            source.get("LOCAL_STORAGE_DIR")
            or source.get("UPLOAD_FOLDER")
            or "static/uploads"
        )
        prefix = str(source.get("LOCAL_STORAGE_URL_PREFIX") or "/api/v1/public/images")
        return LocalStorageProvider(base_dir=str(base_dir), base_url_prefix=prefix)

    if backend == "s3":
        return S3StorageProvider(
            bucket=str(source.get("S3_BUCKET") or ""),
            endpoint_url=source.get("S3_ENDPOINT_URL"),
            region_name=source.get("S3_REGION"),
            access_key_id=source.get("S3_ACCESS_KEY_ID"),
            secret_access_key=source.get("S3_SECRET_ACCESS_KEY"),
            prefix=str(source.get("S3_PREFIX") or ""),
            public_base_url=source.get("S3_PUBLIC_BASE_URL"),
        )

    raise ValueError(
        f"STORAGE_BACKEND no soportado: '{backend}'. Valores válidos: 'local' o 's3'."
    )
