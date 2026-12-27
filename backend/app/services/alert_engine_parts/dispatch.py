"""Agrupación y despacho de notificaciones push y eventos SSE para AlertEngine."""

from contextlib import contextmanager
from datetime import UTC, datetime
import logging

from app.models.alerts import AlertPriority
from app.services.push_notification_service import PushNotificationService

logger = logging.getLogger(__name__)


@contextmanager
def batch_push(engine):
    """Agrupa notificaciones push y eventos SSE emitidos durante un ciclo completo."""
    previous_push = engine._push_batch
    previous_sse = engine._sse_batch
    engine._push_batch = {}
    engine._sse_batch = {}
    try:
        yield
    finally:
        push_batch = engine._push_batch
        sse_batch = engine._sse_batch
        engine._push_batch = previous_push
        engine._sse_batch = previous_sse
        engine._flush_push_batch(push_batch)
        engine._flush_sse_batch(sse_batch)


def queue_push(engine, finca_id: int, title: str, body: str, data: dict) -> None:
    """Encola un push si hay batch activo; si no, lo envía de inmediato."""
    if engine._push_batch is None:
        PushNotificationService.send_to_finca(
            finca_id=finca_id, title=title, body=body, data=data
        )
        return
    engine._push_batch.setdefault(finca_id, []).append(
        {"title": title, "body": body, "data": data}
    )


def flush_push_batch(batch: dict | None) -> None:
    """Emite un push por finca: detalle si es una sola alerta o resumen si son varias."""
    if not batch:
        return
    for finca_id, items in batch.items():
        try:
            if len(items) == 1:
                item = items[0]
                PushNotificationService.send_to_finca(
                    finca_id=finca_id,
                    title=item["title"],
                    body=item["body"],
                    data=item["data"],
                    tag=f"alertas-finca-{finca_id}",
                )
                continue

            criticas = sum(
                1
                for i in items
                if str(i["data"].get("priority", "")).lower() == "crítica"
            )
            detalle = (
                f"{criticas} crítica(s) y {len(items) - criticas} de prioridad alta"
                if criticas
                else f"{len(items)} de prioridad alta"
            )
            PushNotificationService.send_to_finca(
                finca_id=finca_id,
                title=f"{len(items)} alertas nuevas",
                body=f"Se registraron {detalle}. Abra el panel para revisarlas.",
                data={
                    "type": "alert_digest",
                    "count": len(items),
                    "url": "/alertas",
                },
                tag=f"alertas-finca-{finca_id}",
            )
        except Exception as exc:
            logger.error("Error enviando resumen push de finca %s: %s", finca_id, exc)


def queue_sse(engine, finca_id: int, priority: AlertPriority) -> None:
    """Publica un solo cambio en vivo por finca durante evaluaciones masivas."""
    if engine._sse_batch is not None:
        engine._sse_batch[finca_id] = engine._sse_batch.get(finca_id, 0) + 1
        return
    try:
        from flask import current_app

        bus = current_app.extensions.get("event_bus")
        if not bus:
            return
        payload = {
            "endpoint": "alertas",
            "action": "alert_created",
            "type": f"alerta_{priority.value.lower()}",
            "message": "Nueva alerta disponible",
            "finca_id": finca_id,
            "timestamp": datetime.now(UTC).isoformat(),
        }
        bus.publish_payload(payload)
    except Exception:
        pass


def flush_sse_batch(batch: dict[int, int] | None) -> None:
    """Emite el evento agregado SSE por finca al finalizar la evaluación."""
    if not batch:
        return
    try:
        from flask import current_app

        bus = current_app.extensions.get("event_bus")
        if not bus:
            return
        for finca_id, count in batch.items():
            bus.publish_payload(
                {
                    "endpoint": "alertas",
                    "action": "alerts_updated",
                    "type": "alertas_actualizadas",
                    "finca_id": finca_id,
                    "count": count,
                    "message": f"{count} alertas nuevas",
                    "timestamp": datetime.now(UTC).isoformat(),
                }
            )
    except Exception:
        logger.warning(
            "No se pudo publicar el resumen SSE de alertas", exc_info=True
        )
