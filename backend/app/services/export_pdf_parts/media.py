"""Resolución segura y conversión temporal de imágenes para PDF."""

from __future__ import annotations

import os
import tempfile

import flask


def resolve_image_path(filepath: str | None) -> str | None:
    """Resuelve la ruta física de una imagen dentro de los directorios permitidos."""
    if not filepath:
        return None

    normalized = os.path.normpath(filepath)
    candidates = []
    if os.path.isabs(normalized):
        candidates.append(normalized)
    else:
        app_root = flask.current_app.root_path
        project_root = os.path.normpath(os.path.join(app_root, ".."))
        candidates.extend(
            [
                os.path.normpath(os.path.join(project_root, normalized)),
                os.path.normpath(os.path.join(app_root, normalized)),
                os.path.normpath(os.path.join(os.getcwd(), normalized)),
            ]
        )

    for candidate in candidates:
        if os.path.exists(candidate) and os.path.isfile(candidate):
            return candidate

    if "static/uploads/animals/" in filepath.replace("\\", "/"):
        requested_name = os.path.basename(normalized)
        animals_root = os.path.normpath(
            os.path.join(
                flask.current_app.root_path, "..", "static", "uploads", "animals"
            )
        )
        for root, _, files in os.walk(animals_root):
            if requested_name in files:
                candidate = os.path.normpath(os.path.join(root, requested_name))
                if candidate.startswith(animals_root):
                    return candidate
    return None


def prepare_pdf_image(path: str) -> tuple[str, str | None]:
    """Convierte imágenes WebP a JPEG temporal compatible con fpdf2."""
    ext = os.path.splitext(path)[1].lower()
    if ext != ".webp":
        return path, None

    try:
        from PIL import Image

        with Image.open(path) as img:
            converted = img.convert("RGB")
            tmp = tempfile.NamedTemporaryFile(suffix=".jpg", delete=False)
            tmp.close()
            converted.save(tmp.name, "JPEG", quality=90)
            return tmp.name, tmp.name
    except Exception:
        return path, None
