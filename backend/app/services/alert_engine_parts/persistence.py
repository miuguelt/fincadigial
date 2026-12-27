"""Persistencia, deduplicación y recomendaciones deterministas de alertas."""

from datetime import UTC, date, datetime, timedelta
import logging

from app import db
from app.models.activity_log import ActivityLog
from app.models.alerts import (
    AlertPriority,
    AnimalAlert,
    build_alert_dedupe_key,
)
from app.models.animals import Animals

logger = logging.getLogger(__name__)


def build_chunk_dedupe_caches(
    chunk: list, cutoff: datetime
) -> tuple[dict[int, set[str]], set[int], dict[int, str]]:
    """Precarga claves de deduplicación y etiquetas de animales para un lote."""
    chunk_ids = [animal.id for animal in chunk]
    existing_rows = (
        db.session.query(
            AnimalAlert.animal_id,
            AnimalAlert.message,
            AnimalAlert.alert_type,
            AnimalAlert.config_id,
            AnimalAlert.finca_id,
            AnimalAlert.dedupe_key,
        )
        .filter(
            AnimalAlert.animal_id.in_(chunk_ids),
            AnimalAlert.superseded_by_id.is_(None),
            db.or_(
                AnimalAlert.triggered_at >= cutoff,
                AnimalAlert.is_read.is_(False),
            ),
        )
        .all()
    )
    dedupe_cache: dict[int, set[str]] = {animal_id: set() for animal_id in chunk_ids}
    weather_dedupe: set[int] = set()
    animal_record_cache = {animal.id: animal.record or "Animal" for animal in chunk}

    for (
        animal_id,
        message,
        alert_type,
        config_id,
        existing_finca_id,
        dedupe_key,
    ) in existing_rows:
        stable_key = dedupe_key or build_alert_dedupe_key(
            finca_id=existing_finca_id,
            animal_id=animal_id,
            config_id=config_id,
            alert_type=alert_type,
            message=message,
        )
        dedupe_cache.setdefault(animal_id, set()).add(stable_key)
        normalized = (message or "").lower()
        if "estrés térmico" in normalized or "thi" in normalized:
            weather_dedupe.add(animal_id)

    return dedupe_cache, weather_dedupe, animal_record_cache


def populate_ai_recommendations() -> None:
    """Asigna recomendaciones deterministas desde SystemContent a alertas recientes."""
    from app.models.system_content import SystemContent

    since = datetime.now(UTC) - timedelta(hours=48)
    pending_alerts = (
        AnimalAlert.query.filter(
            AnimalAlert.recommendation == None,  # noqa: E711
            AnimalAlert.superseded_by_id.is_(None),
            AnimalAlert.triggered_at >= since,
        )
        .limit(50)
        .all()
    )
    if not pending_alerts:
        return

    for alert in pending_alerts:
        alert_type = (
            alert.alert_type.value
            if hasattr(alert.alert_type, "value")
            else str(alert.alert_type)
        )
        priority = (
            alert.priority.value
            if hasattr(alert.priority, "value")
            else str(alert.priority)
        )
        entry = SystemContent.get_by_key(f"recommendation.alert.{alert_type}.{priority}")
        if not entry:
            entry = SystemContent.get_by_key(f"recommendation.alert.{alert_type}")
        if not entry:
            entry = SystemContent.get_by_key("recommendation.alert.generic")
        if entry:
            alert.recommendation = entry.content
            db.session.add(alert)

    try:
        db.session.commit()
    except Exception as db_err:
        logger.warning("DB Commit falló (infraestructura): %s", db_err)
        try:
            db.session.rollback()
        except Exception:
            pass


def log_farm_alert(engine, finca_id, title: str, description: str, severity: str) -> bool:
    """Registra una alerta diaria en ActivityLog y encola push si es alta o crítica."""
    exists = ActivityLog.query.filter(
        ActivityLog.finca_id == finca_id,
        ActivityLog.title == title,
        ActivityLog.created_at >= date.today(),
    ).first()
    if exists:
        return False

    ActivityLog.create(
        action="ALERTA",
        entity="Inventory",
        title=title,
        description=description,
        severity=severity,
        finca_id=finca_id,
    )
    if severity in ["danger", "warning"] and finca_id:
        try:
            engine._queue_push(
                finca_id=finca_id,
                title=f" {title}",
                body=description,
                data={
                    "type": "inventory_alert",
                    "severity": severity,
                    "url": "/inventario",
                },
            )
        except Exception as exc:
            logger.error("Error enviando push notification para inventario: %s", exc)
    return True


def trigger_if_not_exists(
    engine,
    animal_id,
    alert_type,
    message: str,
    priority,
    config_id=None,
    finca_id=None,
) -> bool:
    """Persiste una alerta de animal solo si no existe una equivalente activa/reciente."""
    cutoff = datetime.now(UTC) - timedelta(hours=24)
    dedupe_key = build_alert_dedupe_key(
        finca_id=finca_id,
        animal_id=animal_id,
        config_id=config_id,
        alert_type=alert_type,
        message=message,
    )

    if engine._dedupe_cache is not None:
        existing_keys = engine._dedupe_cache.setdefault(animal_id, set())
        if dedupe_key in existing_keys:
            return False
    else:
        recent = AnimalAlert.query.filter(
            AnimalAlert.animal_id == animal_id,
            AnimalAlert.finca_id == finca_id,
            AnimalAlert.superseded_by_id.is_(None),
            db.or_(
                AnimalAlert.triggered_at >= cutoff,
                AnimalAlert.is_read.is_(False),
            ),
        ).all()
        if any(
            (
                row.dedupe_key
                or build_alert_dedupe_key(
                    finca_id=row.finca_id,
                    animal_id=row.animal_id,
                    config_id=row.config_id,
                    alert_type=row.alert_type,
                    message=row.message,
                )
            )
            == dedupe_key
            for row in recent
        ):
            return False

    lowered_message = message.lower()
    is_thermal_stress = "estrés térmico" in lowered_message or "thi" in lowered_message
    if is_thermal_stress:
        if engine._weather_dedupe is not None and animal_id in engine._weather_dedupe:
            return False
        if engine._weather_dedupe is None:
            recent_weather = AnimalAlert.query.filter(
                AnimalAlert.animal_id == animal_id,
                AnimalAlert.is_read.is_(False),
                AnimalAlert.superseded_by_id.is_(None),
                db.or_(
                    AnimalAlert.message.ilike("%estrés térmico%"),
                    AnimalAlert.message.ilike("%thi%"),
                ),
            ).first()
            if recent_weather:
                return False

    db.session.add(
        AnimalAlert(
            animal_id=animal_id,
            config_id=config_id,
            alert_type=alert_type,
            message=message,
            priority=priority,
            triggered_at=datetime.now(UTC),
            finca_id=finca_id,
            is_read=False,
            dedupe_key=dedupe_key,
        )
    )
    if engine._dedupe_cache is not None:
        engine._dedupe_cache.setdefault(animal_id, set()).add(dedupe_key)
    if engine._weather_dedupe is not None and is_thermal_stress:
        engine._weather_dedupe.add(animal_id)

    if finca_id:
        if priority in [AlertPriority.HIGH, AlertPriority.CRITICAL]:
            try:
                if engine._animal_record_cache is not None:
                    animal_record = engine._animal_record_cache.get(
                        animal_id, "Animal"
                    )
                else:
                    animal = db.session.get(Animals, animal_id)
                    animal_record = animal.record if animal else "Animal"
                engine._queue_push(
                    finca_id=finca_id,
                    title=f" Alerta {priority.value}: {animal_record}",
                    body=message,
                    data={
                        "type": "alert",
                        "animal_id": animal_id,
                        "alert_type": alert_type.value
                        if hasattr(alert_type, "value")
                        else str(alert_type),
                        "priority": priority.value.lower()
                        if hasattr(priority, "value")
                        else str(priority).lower(),
                        "url": f"/animales/{animal_id}",
                    },
                )
            except Exception as exc:
                logger.error("Error enviando push notification: %s", exc)
        engine._queue_sse(finca_id, priority)
    return True
