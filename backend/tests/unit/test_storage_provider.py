"""Pruebas unitarias para StorageProvider (Tier 1, Tier 2 local y Tier 3 S3)."""

from __future__ import annotations

import builtins
import io
from pathlib import Path
from typing import Any

import pytest

from app.services.storage_provider import (
    LocalStorageProvider,
    S3StorageProvider,
    StorageNotFoundError,
    StorageSecurityError,
    get_storage_provider,
    normalize_storage_key,
)


class FakeClientError(Exception):
    """Doble tipado que imita botocore.exceptions.ClientError."""

    def __init__(self, code: str, status_code: int = 404) -> None:
        super().__init__(f"S3 error {code}")
        self.response = {
            "Error": {"Code": code, "Message": f"Error {code}"},
            "ResponseMetadata": {"HTTPStatusCode": status_code},
        }


class FakeS3Client:
    """Doble tipado en memoria para operaciones mínimas de un cliente boto3 S3."""

    def __init__(self) -> None:
        self.objects: dict[tuple[str, str], bytes] = {}
        self.content_types: dict[tuple[str, str], str | None] = {}
        self.presigned_calls: list[dict[str, Any]] = []
        self.fail_with: Exception | None = None

    def put_object(
        self,
        *,
        Bucket: str,
        Key: str,
        Body: io.BytesIO,
        ContentType: str | None = None,
    ) -> dict[str, Any]:
        if self.fail_with is not None:
            raise self.fail_with
        self.objects[(Bucket, Key)] = Body.read()
        self.content_types[(Bucket, Key)] = ContentType
        return {"ETag": "fake-etag"}

    def get_object(self, *, Bucket: str, Key: str) -> dict[str, Any]:
        if self.fail_with is not None:
            raise self.fail_with
        if (Bucket, Key) not in self.objects:
            raise FakeClientError("NoSuchKey", 404)
        return {"Body": io.BytesIO(self.objects[(Bucket, Key)])}

    def head_object(self, *, Bucket: str, Key: str) -> dict[str, Any]:
        if self.fail_with is not None:
            raise self.fail_with
        if (Bucket, Key) not in self.objects:
            raise FakeClientError("404", 404)
        return {"ContentLength": len(self.objects[(Bucket, Key)])}

    def delete_object(self, *, Bucket: str, Key: str) -> dict[str, Any]:
        if self.fail_with is not None:
            raise self.fail_with
        self.objects.pop((Bucket, Key), None)
        self.content_types.pop((Bucket, Key), None)
        return {"DeleteMarker": True}

    def generate_presigned_url(
        self,
        ClientMethod: str,
        *,
        Params: dict[str, Any],
        ExpiresIn: int,
    ) -> str:
        self.presigned_calls.append(
            {"method": ClientMethod, "params": Params, "expires_in": ExpiresIn}
        )
        return (
            f"https://signed.example.test/{Params['Bucket']}/{Params['Key']}"
            f"?expires={ExpiresIn}"
        )


# ---------------------------------------------------------------------------
# Tier 1: normalización y seguridad de claves
# ---------------------------------------------------------------------------


def test_normalize_storage_key_accepts_safe_relative_paths():
    assert normalize_storage_key("animals/1/foto.jpg") == "animals/1/foto.jpg"
    assert normalize_storage_key("\\animals\\1\\foto.jpg") == "animals/1/foto.jpg"
    assert normalize_storage_key("/docs/./ica/cert.pdf") == "docs/ica/cert.pdf"


@pytest.mark.parametrize(
    "bad_key",
    [
        "",
        "   ",
        "../secret.txt",
        "animals/../../etc/passwd",
        "animals/%2e%2e/secret.txt",
        "animals\\..\\secret.txt",
        "C:/Windows/System32/cmd.exe",
        "//server/share/file.txt",
        "animals/foto.jpg\x00.png",
        "animals/foto.jpg%00.png",
        ".",
        "/",
    ],
)
def test_normalize_storage_key_rejects_traversal_and_invalid_keys(bad_key):
    with pytest.raises(StorageSecurityError):
        normalize_storage_key(bad_key)


def test_normalize_storage_key_rejects_non_string():
    with pytest.raises(StorageSecurityError):
        normalize_storage_key(None)  # type: ignore[arg-type]


# ---------------------------------------------------------------------------
# Tier 2: LocalStorageProvider en sistema de archivos real (tmp_path)
# ---------------------------------------------------------------------------


def test_local_storage_roundtrip_and_url(tmp_path: Path):
    provider = LocalStorageProvider(tmp_path / "uploads")
    key = "animals/42/foto frontal.webp"
    payload = b"webp-binary-data"

    saved_key = provider.put_bytes(key, payload, content_type="image/webp")

    assert saved_key == key
    assert provider.exists(key) is True
    assert provider.get_bytes(key) == payload
    assert provider.get_url(key) == "/api/v1/public/images/animals/42/foto%20frontal.webp"
    assert provider.delete(key) is True
    assert provider.exists(key) is False
    assert provider.delete(key) is False


def test_local_storage_raises_not_found_for_missing_file(tmp_path: Path):
    provider = LocalStorageProvider(tmp_path / "uploads")
    with pytest.raises(StorageNotFoundError):
        provider.get_bytes("missing/file.pdf")


def test_local_storage_rejects_empty_base_dir_and_root_key(tmp_path: Path, monkeypatch):
    with pytest.raises(ValueError, match="base_dir"):
        LocalStorageProvider("")

    root = tmp_path / "uploads"
    root.mkdir()
    provider = LocalStorageProvider(root)
    real_resolve = Path.resolve

    def fake_resolve(self: Path, strict: bool = False) -> Path:
        if self.name == "root-alias":
            return root.resolve()
        return real_resolve(self, strict=strict)

    monkeypatch.setattr(Path, "resolve", fake_resolve)
    with pytest.raises(StorageSecurityError):
        provider.get_bytes("root-alias")


def test_local_storage_blocks_path_traversal(tmp_path: Path):
    root = tmp_path / "uploads"
    root.mkdir()
    outside = tmp_path / "secret.txt"
    outside.write_bytes(b"top-secret")

    provider = LocalStorageProvider(root)
    with pytest.raises(StorageSecurityError):
        provider.get_bytes("../secret.txt")
    with pytest.raises(StorageSecurityError):
        provider.put_bytes("../evil.txt", b"boom")
    with pytest.raises(StorageSecurityError):
        provider.delete("../secret.txt")
    assert outside.read_bytes() == b"top-secret"


def test_local_storage_blocks_resolved_path_outside_base_dir(
    tmp_path: Path, monkeypatch
):
    root = tmp_path / "uploads"
    root.mkdir()
    outside = (tmp_path / "outside.txt").resolve()
    outside.write_bytes(b"private")

    provider = LocalStorageProvider(root)
    real_resolve = Path.resolve

    def fake_resolve(self: Path, strict: bool = False) -> Path:
        if self.name == "escape.txt":
            return outside
        return real_resolve(self, strict=strict)

    monkeypatch.setattr(Path, "resolve", fake_resolve)
    with pytest.raises(StorageSecurityError):
        provider.get_bytes("escape.txt")


# ---------------------------------------------------------------------------
# Tier 3: S3StorageProvider con doble tipado (FakeS3Client)
# ---------------------------------------------------------------------------


def test_s3_storage_roundtrip_with_prefix_and_presigned_url():
    fake_client = FakeS3Client()
    provider = S3StorageProvider(
        bucket="villaluz-media",
        endpoint_url="https://r2.example.test",
        region_name="auto",
        prefix="prod/uploads",
        client=fake_client,
    )

    saved_key = provider.put_bytes(
        "animals/7/doc.pdf", b"pdf-content", content_type="application/pdf"
    )

    assert saved_key == "animals/7/doc.pdf"
    assert ("villaluz-media", "prod/uploads/animals/7/doc.pdf") in fake_client.objects
    assert (
        fake_client.content_types[("villaluz-media", "prod/uploads/animals/7/doc.pdf")]
        == "application/pdf"
    )
    assert provider.exists("animals/7/doc.pdf") is True
    assert provider.get_bytes("animals/7/doc.pdf") == b"pdf-content"
    url = provider.get_url("animals/7/doc.pdf", expires_in=900)
    assert "villaluz-media/prod/uploads/animals/7/doc.pdf?expires=900" in url
    assert provider.delete("animals/7/doc.pdf") is True
    assert provider.exists("animals/7/doc.pdf") is False
    assert provider.delete("animals/7/doc.pdf") is False


def test_s3_storage_uses_public_base_url_when_configured():
    fake_client = FakeS3Client()
    provider = S3StorageProvider(
        bucket="villaluz-media",
        public_base_url="https://cdn.villaluz.example/",
        client=fake_client,
    )
    assert (
        provider.get_url("fincas/1/logo final.png")
        == "https://cdn.villaluz.example/fincas/1/logo%20final.png"
    )
    assert fake_client.presigned_calls == []


def test_s3_storage_maps_not_found_and_propagates_other_errors():
    fake_client = FakeS3Client()
    provider = S3StorageProvider(bucket="villaluz-media", client=fake_client)

    assert provider.exists("missing.jpg") is False
    with pytest.raises(StorageNotFoundError):
        provider.get_bytes("missing.jpg")

    fake_client.fail_with = FakeClientError("AccessDenied", 403)
    with pytest.raises(FakeClientError):
        provider.exists("missing.jpg")
    with pytest.raises(FakeClientError):
        provider.get_bytes("missing.jpg")


def test_s3_storage_requires_bucket_and_lazy_imports_boto3(monkeypatch):
    with pytest.raises(ValueError, match="S3_BUCKET"):
        S3StorageProvider(bucket="   ")

    real_import = builtins.__import__

    def fake_import(name: str, *args: Any, **kwargs: Any):
        if name == "boto3":
            raise ImportError("No module named 'boto3'")
        return real_import(name, *args, **kwargs)

    monkeypatch.setattr(builtins, "__import__", fake_import)
    provider = S3StorageProvider(bucket="villaluz-media")
    with pytest.raises(RuntimeError, match="boto3 no está instalado"):
        provider.exists("animals/1/a.jpg")


def test_s3_storage_builds_boto3_client_lazily_and_handles_no_content_type(
    monkeypatch,
):
    import sys
    import types

    captured: dict[str, Any] = {}
    fake_client = FakeS3Client()

    def fake_client_factory(service_name: str, **kwargs: Any):
        captured["service"] = service_name
        captured["kwargs"] = kwargs
        return fake_client

    fake_boto3 = types.ModuleType("boto3")
    fake_boto3.client = fake_client_factory  # type: ignore[attr-defined]
    monkeypatch.setitem(sys.modules, "boto3", fake_boto3)

    provider = S3StorageProvider(
        bucket="villaluz-media",
        endpoint_url="https://minio.local:9000",
        region_name="us-east-1",
        access_key_id="key-test",
        secret_access_key="secret-test",
    )
    provider.put_bytes("animals/1/raw.bin", b"bytes")

    assert captured["service"] == "s3"
    assert captured["kwargs"] == {
        "endpoint_url": "https://minio.local:9000",
        "region_name": "us-east-1",
        "aws_access_key_id": "key-test",
        "aws_secret_access_key": "secret-test",
    }
    assert fake_client.content_types[("villaluz-media", "animals/1/raw.bin")] is None


def test_factory_reads_env_and_flask_config_when_config_is_omitted(
    tmp_path: Path, monkeypatch
):
    import flask

    monkeypatch.setenv("STORAGE_BACKEND", "local")
    monkeypatch.setenv("LOCAL_STORAGE_DIR", str(tmp_path / "env_media"))
    monkeypatch.setattr(flask, "has_app_context", lambda: False)
    env_provider = get_storage_provider()
    assert isinstance(env_provider, LocalStorageProvider)
    assert env_provider.base_dir == (tmp_path / "env_media").resolve()

    monkeypatch.undo()
    app = flask.Flask(__name__)
    app.config["STORAGE_BACKEND"] = "local"
    app.config["UPLOAD_FOLDER"] = str(tmp_path / "app_uploads")
    with app.app_context():
        app_provider = get_storage_provider()
    assert isinstance(app_provider, LocalStorageProvider)
    assert app_provider.base_dir == (tmp_path / "app_uploads").resolve()


# ---------------------------------------------------------------------------
# Factory get_storage_provider
# ---------------------------------------------------------------------------


def test_factory_defaults_to_local_and_respects_config(tmp_path: Path):
    default_provider = get_storage_provider({})
    assert isinstance(default_provider, LocalStorageProvider)

    custom_local = get_storage_provider(
        {"STORAGE_BACKEND": "local", "LOCAL_STORAGE_DIR": str(tmp_path / "media")}
    )
    assert isinstance(custom_local, LocalStorageProvider)
    assert custom_local.base_dir == (tmp_path / "media").resolve()

    s3_provider = get_storage_provider(
        {
            "STORAGE_BACKEND": "S3",
            "S3_BUCKET": "villaluz-prod",
            "S3_ENDPOINT_URL": "https://minio.internal:9000",
            "S3_REGION": "us-east-1",
            "S3_PREFIX": "uploads",
        }
    )
    assert isinstance(s3_provider, S3StorageProvider)
    assert s3_provider.bucket == "villaluz-prod"
    assert s3_provider.endpoint_url == "https://minio.internal:9000"
    assert s3_provider.prefix == "uploads"


def test_factory_rejects_invalid_backend_and_missing_s3_bucket():
    with pytest.raises(ValueError, match="STORAGE_BACKEND no soportado"):
        get_storage_provider({"STORAGE_BACKEND": "ftp"})

    with pytest.raises(ValueError, match="S3_BUCKET"):
        get_storage_provider({"STORAGE_BACKEND": "s3"})
