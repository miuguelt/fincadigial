"""Formateo de errores de validación, integridad referencial y conflicto de versión."""

import logging
import re

import flask
from sqlalchemy.exc import IntegrityError

from app import db
from app.models.base_model import ValidationError
from app.utils.response_handler import APIResponse

logger = logging.getLogger(__name__)

_FRIENDLY_LABELS = {
    "email": "correo",
    "identification": "número de identificación",
    "phone": "teléfono",
    "username": "usuario",
    "animal_id": "animal",
    "field_id": "potrero",
    "assignment_date": "fecha de asignación",
}


def format_validation_errors(exc: ValidationError):
    """Normaliza ValidationError a un payload listo para APIResponse.validation_error."""
    errs = getattr(exc, "errors", None) or exc.message or "Datos inválidos"
    field = getattr(exc, "field", None)
    if isinstance(errs, str):
        return {field: errs} if field else {"error": errs}
    return errs


def validation_error_response(errors, validation_error_status, is_public_create: bool):
    """Construye la respuesta de validación respetando overrides por modelo."""
    status_code = (
        validation_error_status
        if validation_error_status
        else (400 if is_public_create else 422)
    )
    return APIResponse.validation_error(errors, status_code=status_code)


def pop_expected_version(payload: dict) -> int | None:
    """Extrae y retira la versión esperada enviada en cuerpo o cabecera ``If-Match``."""
    raw = payload.pop("version_id", None)
    if raw is None:
        raw = flask.request.headers.get("If-Match")
        if raw:
            raw = raw.strip().strip('"').lstrip("W/").strip('"')
    if raw is None or raw == "":
        return None
    try:
        return int(raw)
    except (TypeError, ValueError):
        return None


def version_conflict_response(model_class, instance, expected: int | None):
    """Construye respuesta HTTP 409 cuando otro usuario modificó el registro."""
    current = getattr(instance, "version_id", None)
    logger.info(
        "Conflicto de edición en %s id=%s: cliente v%s, servidor v%s",
        model_class.__name__,
        getattr(instance, "id", None),
        expected,
        current,
    )
    try:
        current_data = instance.to_namespace_dict()
    except Exception:
        current_data = None
    return APIResponse.error(
        message="El registro fue modificado por otro usuario. Recarga los datos antes de guardar.",
        status_code=409,
        error_code="EDIT_CONFLICT",
        details={
            "conflict_type": "optimistic_locking",
            "expected_version": expected,
            "current_version": current,
            "current": current_data,
        },
    )


def _extract_integrity_columns(model_class, msg: str) -> tuple[list[str], str | None, str | None]:
    value = None
    key_name = None
    m = re.search(r"Duplicate entry '(.+?)' for key '(.+?)'", msg, flags=re.IGNORECASE)
    if m:
        value, key_name = m.group(1), m.group(2)
    else:
        m2 = re.search(r"UNIQUE constraint failed: (.+)", msg, flags=re.IGNORECASE)
        if m2:
            key_name = m2.group(1)
        else:
            m3 = re.search(
                r"llave duplicada viola restricción de unicidad «(.+?)»",
                msg,
                flags=re.IGNORECASE,
            )
            if m3:
                key_name = m3.group(1)

    cols: list[str] = []
    if key_name:
        try:
            for col in model_class.__table__.columns:
                if col.name in key_name:
                    cols.append(col.name)
        except Exception:
            pass
        try:
            for constraint in model_class.__table__.constraints:
                cname = getattr(constraint, "name", "")
                if cname and cname == key_name and hasattr(constraint, "columns"):
                    cols = [col.name for col in constraint.columns]
                    break
        except Exception:
            pass

    if not cols:
        for uf in getattr(model_class, "_unique_fields", []) or []:
            if uf in (key_name or "") or uf in msg:
                cols.append(uf)
    return cols, value, key_name


def handle_integrity_error(
    model_class, ie: IntegrityError, action_name: str, record_id: int | None = None
):
    """Traduce errores de unicidad o llave foránea a respuestas 409 legibles."""
    db.session.rollback()
    ctx = f"{action_name} {model_class.__name__}" + (
        f" id={record_id}" if record_id else ""
    )
    logger.warning("Integrity error %s: %s", ctx, ie, exc_info=True)

    msg = str(getattr(ie, "orig", ie))
    cols, value, key_name = _extract_integrity_columns(model_class, msg)

    if cols:
        if len(cols) == 1:
            field = cols[0]
            label = _FRIENDLY_LABELS.get(field, field)
            friendly = f"Ya existe un registro con ese {label}. Cambia el {label}."
            return APIResponse.conflict(
                friendly,
                details={
                    "conflict": {
                        "field": field,
                        "label": label,
                        "value": value,
                        "key": key_name,
                        "suggestion": f"Cambia el {label} por otro que no esté registrado.",
                    }
                },
            )
        friendly_cols = [_FRIENDLY_LABELS.get(c, c) for c in cols]
        friendly = (
            f"Ya existe un registro con esa combinación de {', '.join(friendly_cols)}. "
            "Modifique uno de estos campos."
        )
        return APIResponse.conflict(
            friendly,
            details={
                "conflict": {
                    "fields": cols,
                    "value": value,
                    "key": key_name,
                    "suggestion": "Modifica al menos uno de los campos para que la combinación sea única.",
                }
            },
        )

    lowered = msg.lower()
    if "llave duplicada" in lowered or "duplicate" in lowered or "unique" in lowered:
        return APIResponse.conflict(
            "Ya existe un registro con estos datos únicos. Modifique el registro o la fecha.",
            details={"error": msg},
        )

    if "foreign key" in lowered or "llave foránea" in lowered:
        fk_match = re.search(r"Key \((.*?)\)=\(.*\) is not present in table", msg)
        if fk_match:
            field = fk_match.group(1)
            return APIResponse.conflict(
                f"El valor proporcionado para '{field}' no existe o es inválido.",
                details={"error": msg, "field": field},
            )
        return APIResponse.conflict(
            "Un registro relacionado requerido no existe. Verifique los datos ingresados.",
            details={"error": msg},
        )

    return APIResponse.conflict(
        "Violación de unicidad o integridad", details={"error": msg}
    )
