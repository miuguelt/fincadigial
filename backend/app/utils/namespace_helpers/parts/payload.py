"""Normalización de payloads de escritura, serialización y efectos colaterales."""

import datetime as dt
import logging

from flask import current_app
from sqlalchemy import Date, DateTime

from app.utils.activity_logger import build_relations_from_instance, log_activity_event

logger = logging.getLogger(__name__)


def inject_jwt_finca_id(model_class, payload: dict) -> None:
    """Inyecta ``finca_id`` desde el JWT si falta en el payload y existe en la tabla."""
    if "finca_id" in payload or "finca_id" not in model_class.__table__.columns:
        return
    from flask_jwt_extended import get_jwt, verify_jwt_in_request

    try:
        verify_jwt_in_request(optional=True)
        jwt_data = get_jwt() or {}
        if jwt_finca_id := jwt_data.get("finca_id"):
            payload["finca_id"] = jwt_finca_id
    except Exception:
        pass


def normalize_write_payload(model_class, payload: dict) -> None:
    """Convierte fechas ISO, vacíos en columnas anulables y aliases de entrada."""
    try:
        for col in model_class.__table__.columns:
            cname = col.name
            if cname not in payload or not isinstance(payload[cname], str):
                continue
            if payload[cname].strip() == "":
                if col.nullable:
                    payload[cname] = None
                continue
            try:
                if isinstance(col.type, Date):
                    payload[cname] = dt.date.fromisoformat(payload[cname])
                elif isinstance(col.type, DateTime):
                    txt = payload[cname]
                    if txt.endswith("Z"):
                        txt = txt[:-1] + "+00:00"
                    payload[cname] = dt.datetime.fromisoformat(txt)
            except Exception:
                pass
    except Exception:
        pass

    try:
        aliases = getattr(model_class, "_input_aliases", {}) or {}
        for key in list(payload.keys()):
            if key in aliases and aliases[key] not in payload:
                payload[aliases[key]] = payload.pop(key)
    except Exception:
        pass


def serialize_after_write(model_class, instance, record_id: int | None = None):
    """Serializa la instancia tras create/update/patch con re-query de respaldo."""
    target_id = record_id if record_id is not None else instance.id
    try:
        return instance, instance.to_namespace_dict(), target_id
    except Exception as exc:
        logger.error(
            "Error serializando %s id=%s tras escritura: %s",
            model_class.__name__,
            target_id,
            exc,
            exc_info=True,
        )
        refreshed = model_class.query.get(target_id)
        if not refreshed:
            raise RuntimeError(
                f"Failed to serialize and re-query {model_class.__name__} ID {target_id}"
            ) from exc
        return refreshed, refreshed.to_namespace_dict(), refreshed.id


def record_write_activity(
    model_class, instance, action: str, entity_id: int, title: str, description: str
) -> None:
    try:
        relations = build_relations_from_instance(instance)
        log_activity_event(
            action=action,
            entity=model_class.__name__.lower(),
            entity_id=entity_id,
            title=title,
            description=description,
            relations=relations,
            animal_id=relations.get("animal_id") if relations else None,
        )
    except Exception:
        logger.debug("No se pudo registrar activity_log en %s", action, exc_info=True)


def publish_event_bus(name: str, action: str, record_id: int) -> None:
    try:
        bus = current_app.extensions.get("event_bus")
        if bus:
            bus.publish(name, action, record_id)
    except Exception:
        pass


def attach_no_cache_headers(resp, etag: str) -> None:
    resp.headers["Cache-Control"] = "no-cache, no-store, must-revalidate"
    resp.headers["Pragma"] = "no-cache"
    resp.headers["Expires"] = "0"
    resp.headers["ETag"] = etag


def notify_new_user_if_needed(model_class, instance, instance_id: int) -> None:
    """Notifica a administradores cuando se registra un nuevo usuario."""
    if model_class.__name__ != "User":
        return
    try:
        from app.models.user import Role
        from app.models.user_finca import UserFinca
        from app.services.event_service import EventService
        from app.services.push_notification_service import PushNotificationService

        finca_id = getattr(instance, "finca_id", None)
        if not finca_id:
            return
        role_val = getattr(instance, "role", None)
        role_display = (
            role_val.value
            if hasattr(role_val, "value")
            else str(role_val)
            if role_val
            else "Usuario"
        )
        user_name = getattr(instance, "fullname", "Un usuario") or "Un usuario"

        PushNotificationService.send_to_finca(
            finca_id=finca_id,
            title="Nuevo Usuario Registrado",
            body=f"{user_name} se ha registrado como {role_display}.",
            roles=[Role.Administrador.value, Role.Propietario.value],
            tag="new-user",
            data={
                "type": "new_user",
                "user_id": instance_id,
                "url": "/admin/users",
            },
        )
        admin_memberships = UserFinca.query.filter_by(
            finca_id=finca_id, role="Administrador"
        ).all()
        for membership in admin_memberships:
            EventService.emit_to_user(
                user_id=membership.user_id,
                event_type="new_user",
                data={
                    "title": "Nuevo Usuario Registrado",
                    "message": f"{user_name} se ha registrado como {role_display}.",
                    "type": "info",
                    "action": {"label": "Ver Usuarios", "url": "/admin/users"},
                },
            )
    except Exception as exc:
        logger.warning("No se pudo enviar notificación de nuevo usuario: %s", exc)
