"""Pruebas unitarias para storage_integration (Tier 1/2/3)."""

from __future__ import annotations

from pathlib import Path

import pytest

from app.services.storage_integration import (
    DEFAULT_MAX_UPLOAD_BYTES,
    StorageValidationError,
    build_tenant_storage_key,
    delete_upload,
    read_upload_bytes,
    resolve_allowed_mime_types,
    resolve_max_upload_bytes,
    save_upload_bytes,
    tenant_prefix,
    upload_exists,
    validate_tenant_finca_id,
    validate_tenant_key,
    validate_upload_payload,
)
from app.services.storage_provider import (
    LocalStorageProvider,
    StorageNotFoundError,
    StorageSecurityError,
)


# ---------------------------------------------------------------------------
# Tier 1: aislamiento por finca, construcción de claves y validaciones MIME/tamaño
# ---------------------------------------------------------------------------


@pytest.mark.parametrize("bad_finca", [None, True, False, 0, -5, "1"])
def test_validate_tenant_finca_id_rejects_invalid_values(bad_finca):
    with pytest.raises(StorageSecurityError):
        validate_tenant_finca_id(bad_finca)  # type: ignore[arg-type]


def test_tenant_prefix_and_key_builder():
    assert tenant_prefix(12) == "finca_12"
    assert (
        build_tenant_storage_key(12, "animals/photos", "vaca_01.webp")
        == "finca_12/animals/photos/vaca_01.webp"
    )

    with pytest.raises(StorageSecurityError):
        build_tenant_storage_key(12, "animals", "sub/vaca.webp")
    with pytest.raises(StorageSecurityError):
        build_tenant_storage_key(12, "../other", "vaca.webp")
    with pytest.raises(StorageValidationError):
        build_tenant_storage_key(12, "animales fotos", "vaca.webp")
    with pytest.raises(StorageValidationError):
        build_tenant_storage_key(12, "animals", "vaca 01.webp")


@pytest.mark.parametrize(
    "bad_key",
    [
        "animals/1/a.jpg",  # sin prefijo de finca
        "finca_99/animals/1/a.jpg",  # otra finca
        "finca_12/../finca_99/a.jpg",  # traversal
        "finca_12/",  # sin archivo
        "finca_12",  # solo prefijo
        "finca_120/animals/a.jpg",  # colisión de prefijo numérico
    ],
)
def test_validate_tenant_key_rejects_cross_tenant_or_traversal(bad_key):
    with pytest.raises(StorageSecurityError):
        validate_tenant_key(bad_key, 12)


def test_resolve_config_limits_and_mime_types():
    assert resolve_max_upload_bytes(None) == DEFAULT_MAX_UPLOAD_BYTES
    assert resolve_max_upload_bytes({"STORAGE_MAX_UPLOAD_BYTES": "2048"}) == 2048
    with pytest.raises(StorageValidationError):
        resolve_max_upload_bytes({"STORAGE_MAX_UPLOAD_BYTES": "abc"})
    with pytest.raises(StorageValidationError):
        resolve_max_upload_bytes({"STORAGE_MAX_UPLOAD_BYTES": 0})

    default_mimes = resolve_allowed_mime_types(None)
    assert "image/webp" in default_mimes
    assert resolve_allowed_mime_types(
        {"STORAGE_ALLOWED_MIME_TYPES": "image/png, application/pdf"}
    ) == frozenset({"image/png", "application/pdf"})
    assert resolve_allowed_mime_types(
        {"STORAGE_ALLOWED_MIME_TYPES": ["IMAGE/JPEG; charset=utf-8"]}
    ) == frozenset({"image/jpeg"})
    with pytest.raises(StorageValidationError):
        resolve_allowed_mime_types({"STORAGE_ALLOWED_MIME_TYPES": " , "})


def test_validate_upload_payload_rules():
    assert validate_upload_payload(b"ok", "text/csv; charset=utf-8", max_bytes=10) == (
        "text/csv",
        2,
    )
    with pytest.raises(StorageValidationError, match="binario"):
        validate_upload_payload("not-bytes", "text/plain")  # type: ignore[arg-type]
    with pytest.raises(StorageValidationError, match="vacíos"):
        validate_upload_payload(b"", "text/plain")
    with pytest.raises(StorageValidationError, match="supera el máximo"):
        validate_upload_payload(b"123456", "text/plain", max_bytes=5)
    with pytest.raises(StorageValidationError, match="MIME no permitido"):
        validate_upload_payload(b"bin", "application/x-msdownload")
    with pytest.raises(StorageValidationError, match="MIME no permitido"):
        validate_upload_payload(b"bin", None)


# ---------------------------------------------------------------------------
# Tier 2: round-trip real con LocalStorageProvider en tmp_path
# ---------------------------------------------------------------------------


def test_storage_integration_roundtrip_and_isolation_on_local_disk(tmp_path: Path):
    config = {
        "STORAGE_BACKEND": "local",
        "LOCAL_STORAGE_DIR": str(tmp_path / "uploads"),
        "STORAGE_MAX_UPLOAD_BYTES": 1024,
    }
    key = build_tenant_storage_key(5, "treatments", "receta_1.pdf")

    meta = save_upload_bytes(
        finca_id=5,
        key=key,
        data=b"%PDF-1.4-fake",
        content_type="application/pdf",
        config=config,
    )

    assert meta["key"] == "finca_5/treatments/receta_1.pdf"
    assert meta["finca_id"] == 5
    assert meta["size_bytes"] == len(b"%PDF-1.4-fake")
    assert meta["content_type"] == "application/pdf"
    assert meta["url"].endswith("/finca_5/treatments/receta_1.pdf")

    assert upload_exists(finca_id=5, key=key, config=config) is True
    assert read_upload_bytes(finca_id=5, key=key, config=config) == b"%PDF-1.4-fake"

    # Aislamiento estricto: otra finca no puede leer, verificar ni borrar esa clave.
    with pytest.raises(StorageSecurityError):
        read_upload_bytes(finca_id=6, key=key, config=config)
    with pytest.raises(StorageSecurityError):
        upload_exists(finca_id=6, key=key, config=config)
    with pytest.raises(StorageSecurityError):
        delete_upload(finca_id=6, key=key, config=config)

    assert delete_upload(finca_id=5, key=key, config=config) is True
    assert upload_exists(finca_id=5, key=key, config=config) is False
    assert delete_upload(finca_id=5, key=key, config=config) is False
    with pytest.raises(StorageNotFoundError):
        read_upload_bytes(finca_id=5, key=key, config=config)


def test_storage_integration_accepts_explicit_provider_and_rejects_bad_upload(
    tmp_path: Path,
):
    provider = LocalStorageProvider(tmp_path / "explicit")
    with pytest.raises(StorageValidationError, match="MIME no permitido"):
        save_upload_bytes(
            finca_id=1,
            key="finca_1/docs/script.exe",
            data=b"MZ",
            content_type="application/x-msdownload",
            provider=provider,
        )
    assert upload_exists(
        finca_id=1, key="finca_1/docs/script.exe", provider=provider
    ) is False
