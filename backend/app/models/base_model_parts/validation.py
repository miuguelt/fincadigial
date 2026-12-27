"""Validación y normalización centralizada de payloads para ``BaseModel``."""

from collections.abc import Iterable
from datetime import date as py_date, datetime as py_datetime
import logging
from typing import Any, cast

from sqlalchemy import DateTime as SA_DateTime

logger = logging.getLogger(__name__)

GLOBAL_UNIQUE_FIELDS = frozenset({"email", "identification", "phone"})


def _normalize_temporal_fields(cls, data: dict[str, Any], errors: list[str]) -> None:
    """Convierte cadenas ISO a ``date``/``datetime`` según el tipo de columna."""
    for col in cls.__table__.columns:
        if isinstance(col.type, SA_DateTime):
            field_name = col.name
            if (
                field_name in data
                and isinstance(data[field_name], str)
                and data[field_name]
            ):
                raw_value = data[field_name].replace("Z", "+00:00")
                try:
                    data[field_name] = py_datetime.fromisoformat(raw_value)
                except (ValueError, TypeError):
                    errors.append(
                        f"El campo '{field_name}' debe tener formato ISO de fecha y hora"
                    )
            continue

        if hasattr(col.type, "python_type") and col.type.python_type == py_date:
            field_name = col.name
            if (
                field_name in data
                and isinstance(data[field_name], str)
                and data[field_name]
            ):
                try:
                    data[field_name] = py_date.fromisoformat(data[field_name])
                except (ValueError, TypeError):
                    errors.append(
                        f"El campo '{field_name}' debe tener formato YYYY-MM-DD"
                    )


def _normalize_enum_fields(cls, data: dict[str, Any], errors: list[str]) -> None:
    """Convierte valores crudos o diccionarios ``{'value': ...}`` al enum correspondiente."""
    for field_raw, enum_class in cls._enum_fields.items():
        field = str(field_raw)
        if field not in data or data[field] is None:
            continue
        raw_value = data[field]
        if isinstance(raw_value, dict) and "value" in raw_value:
            raw_value = raw_value["value"]

        if isinstance(enum_class, type) and isinstance(raw_value, enum_class):
            data[field] = raw_value
            continue

        try:
            if callable(enum_class):
                try:
                    cast(dict[str, Any], data)[field] = enum_class(raw_value)
                except ValueError:
                    matched = False
                    for enum_member in cast(Iterable[Any], enum_class):
                        if (
                            str(enum_member.value).lower() == str(raw_value).lower()
                            or str(enum_member.name).lower() == str(raw_value).lower()
                        ):
                            cast(dict[str, Any], data)[field] = enum_member
                            matched = True
                            break
                    if not matched:
                        raise ValueError("Valor inválido")
        except (ValueError, TypeError, KeyError):
            if isinstance(enum_class, type) and hasattr(enum_class, "__iter__"):
                valid_values = [
                    str(enum_member.value) for enum_member in cast(Iterable[Any], enum_class)
                ]
                errors.append(
                    f"El campo '{field}' debe ser uno de: {', '.join(valid_values)}"
                )
            else:
                errors.append(f"El campo '{field}' tiene un valor inválido")


def _validate_unique_fields(
    cls, data: dict[str, Any], is_update: bool, instance_id, errors: list[str]
) -> None:
    from app.utils.tenant_context import TENANT_MODELS, get_current_finca_id

    for field in cls._unique_fields:
        if field not in data or data[field] is None:
            continue
        query = cls.query.filter(getattr(cls, field) == data[field])
        if (
            cls.__name__ in TENANT_MODELS
            and field not in GLOBAL_UNIQUE_FIELDS
            and hasattr(cls, "finca_id")
        ):
            finca_id = data.get("finca_id") or get_current_finca_id()
            if finca_id:
                query = query.filter(cls.finca_id == finca_id)
        if is_update and instance_id:
            query = query.filter(cls.id != instance_id)
        if query.first():
            val = data.get(field)
            errors.append(f"El valor '{val}' ya existe para el campo '{field}'")


def _infer_finca_id_from_animal(data: dict[str, Any]) -> None:
    if not data.get("animal_id"):
        return
    try:
        from app.models.animals import Animals

        animal = Animals.query.get(data["animal_id"])
        if animal and animal.finca_id:
            data["finca_id"] = animal.finca_id
    except Exception:
        pass


def _enforce_tenant_finca_id(
    cls, data: dict[str, Any], is_update: bool, errors: list[str]
) -> None:
    import flask

    from app.utils.tenant_context import (
        TENANT_MODELS,
        get_current_finca_id,
        get_current_user_role,
    )

    if cls.__name__ not in TENANT_MODELS or not hasattr(cls, "finca_id"):
        return

    user_role = get_current_user_role()
    finca_id = get_current_finca_id()
    is_admin = (
        (flask.has_app_context() and getattr(flask.g, "is_admin", False))
        or (user_role == "Administrador" and finca_id is None)
        or (
            flask.has_app_context()
            and flask.current_app.config.get("TESTING", False)
        )
        or not flask.has_request_context()
    )
    allows_global = cls.allows_global_scope(data)

    if is_admin:
        if data.get("finca_id") is None:
            f_id = get_current_finca_id()
            if f_id:
                data["finca_id"] = f_id
            else:
                _infer_finca_id_from_animal(data)
    else:
        f_id = get_current_finca_id()
        if f_id:
            data["finca_id"] = f_id
        elif data.get("finca_id") is None:
            _infer_finca_id_from_animal(data)

    if data.get("finca_id") is None and not is_update and not allows_global:
        errors.append(
            "El campo 'finca_id' es requerido para garantizar el aislamiento de datos (Multi-Tenant)"
        )


def validate_and_normalize(
    cls,
    data,
    is_update: bool = False,
    instance_id=None,
    validation_error_cls=None,
):
    """Valida y normaliza el payload centralizando aliases, tipos, enums, únicos y tenant."""
    errors: list[str] = []
    incoming_data = dict(data or {})

    input_aliases = getattr(cls, "_input_aliases", {})
    if input_aliases:
        for alias, target in input_aliases.items():
            if alias in incoming_data and target not in incoming_data:
                incoming_data[target] = incoming_data.pop(alias)

    allowed_fields = {col.name for col in cls.__table__.columns}
    allowed_fields.update(getattr(cls, "_allowed_input_fields", []) or [])

    cleaned_data: dict[str, Any] = {}
    dropped_fields: list[str] = []
    for key, value in incoming_data.items():
        if key in allowed_fields:
            cleaned_data[key] = value
        else:
            dropped_fields.append(key)

    if dropped_fields:
        logger.warning(
            "DROPPED_FIELDS: %s is dropping fields from payload -> %s. Valid fields are: %s",
            cls.__name__,
            ", ".join(sorted(dropped_fields)),
            list(allowed_fields),
        )

    normalized: dict[str, Any] = cleaned_data
    _normalize_temporal_fields(cls, normalized, errors)
    _normalize_enum_fields(cls, normalized, errors)

    if not is_update:
        for field in cls._required_fields:
            if normalized.get(field) is None or (
                isinstance(normalized.get(field), str) and not normalized.get(field)
            ):
                errors.append(f"El campo '{field}' es requerido")

    _validate_unique_fields(cls, normalized, is_update, instance_id, errors)
    _enforce_tenant_finca_id(cls, normalized, is_update, errors)

    if errors:
        raise validation_error_cls(
            "; ".join(errors), code="validation_error", errors=errors
        )

    cls._validate_namespace_data(normalized)
    return normalized
