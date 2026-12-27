"""Evaluadores de alertas a nivel de finca (inventario, infraestructura, agua y cultivos)."""

from datetime import date
import logging

from app import db
from app.models.alerts import AlertPriority
from app.models.inventory import InventoryLot

logger = logging.getLogger(__name__)


def evaluate_inventory(engine, finca_id: int | None = None) -> int:
    """Detecta lotes vencidos, próximos a vencer (<= 30 días) o con stock bajo."""
    count = 0
    today = date.today()
    lots_query = InventoryLot.query.filter(InventoryLot.current_quantity > 0)
    if finca_id is not None:
        lots_query = lots_query.filter(InventoryLot.finca_id == finca_id)

    for lot in lots_query.all():
        try:
            days_to_exp = (lot.expiry_date - today).days
            if days_to_exp < 0:
                if engine._log_farm_alert(
                    lot.finca_id,
                    f"INVENTARIO: Producto Vencido ({lot.lot_number})",
                    f"El lote de {lot.product_name} venció el {lot.expiry_date}.",
                    "danger",
                ):
                    count += 1
            elif days_to_exp <= 30:
                if engine._log_farm_alert(
                    lot.finca_id,
                    f"INVENTARIO: Próximo a Vencer ({lot.lot_number})",
                    f"El lote de {lot.product_name} vence en {days_to_exp} días.",
                    "warning",
                ):
                    count += 1
            if lot.is_low_stock:
                if engine._log_farm_alert(
                    lot.finca_id,
                    f"INVENTARIO: Stock Bajo ({lot.product_name})",
                    f"Solo {lot.current_quantity} {lot.unit} disponibles. Mínimo: {lot.min_stock}.",
                    "warning",
                ):
                    count += 1
        except Exception:
            pass
    return count


def evaluate_infrastructure_health(engine) -> int:
    """Genera alertas globales según el estado de base de datos, Redis, recursos y Celery."""
    from app import cache
    from app.utils.health_check import HealthChecker

    count = 0
    health = HealthChecker(db, cache).comprehensive_health_check()

    db_h = health["checks"]["database"]
    if db_h["status"] != "healthy":
        if engine._log_farm_alert(
            None,
            "INFRAESTRUCTURA: Error de Base de Datos",
            f"La conexión a la DB falló: {db_h.get('error', 'Desconocido')}",
            "danger",
        ):
            count += 1
    elif db_h.get("response_time_ms", 0) > 500:
        if engine._log_farm_alert(
            None,
            "INFRAESTRUCTURA: Latencia de DB Alta",
            f"La DB está respondiendo lento ({db_h['response_time_ms']}ms). Posible saturación.",
            "warning",
        ):
            count += 1

    cache_h = health["checks"]["cache"]
    if cache_h["status"] == "unhealthy":
        if engine._log_farm_alert(
            None,
            "INFRAESTRUCTURA: Error de Redis",
            "Redis no responde. Las funciones de tiempo real y caché están deshabilitadas.",
            "danger",
        ):
            count += 1

    sys_h = health["checks"]["system_resources"]
    if sys_h["status"] != "healthy":
        severity = "warning" if sys_h["status"] == "warning" else "danger"
        for warning in sys_h.get("warnings", []):
            if engine._log_farm_alert(
                None,
                "INFRAESTRUCTURA: Recursos Críticos",
                warning,
                severity,
            ):
                count += 1

    cel_h = health["checks"]["celery"]
    if cel_h["status"] != "healthy":
        if engine._log_farm_alert(
            None,
            "INFRAESTRUCTURA: Workers Inactivos",
            "No hay workers de Celery activos. Las tareas pesadas y alertas no se procesarán.",
            "danger",
        ):
            count += 1
    return count


def evaluate_water_sources(engine, fincas) -> int:
    """Evalúa nivel crítico (< 25 %) y pH fuera de rango (6.5 - 8.5) en fuentes de agua."""
    from app.models.campesino import WaterMeasurement, WaterSource

    count = 0
    for finca_id in fincas:
        for source in WaterSource.query.filter_by(finca_id=finca_id).all():
            latest = (
                WaterMeasurement.query.filter_by(water_source_id=source.id)
                .order_by(WaterMeasurement.measured_at.desc())
                .first()
            )
            if not latest:
                continue

            if latest.level_percent is not None and latest.level_percent < 25:
                if engine._log_farm_alert(
                    finca_id,
                    f"AGUA CRÍTICA: {source.name}",
                    f"El nivel de agua reportado es peligrosamente bajo ({latest.level_percent}%).",
                    "danger",
                ):
                    count += 1

            if latest.ph is not None and (latest.ph < 6.5 or latest.ph > 8.5):
                if engine._log_farm_alert(
                    finca_id,
                    f"CALIDAD AGUA: {source.name}",
                    f"El pH registrado ({latest.ph}) está fuera del rango óptimo (6.5 - 8.5).",
                    "warning",
                ):
                    count += 1
    return count


def _resolve_entity_targets(cfg, finca_id: int) -> list:
    from app.models.campesino import CropPlot, CropStatus, WaterSource

    if cfg.entity_type == "crop_plot":
        if cfg.entity_id:
            crop = CropPlot.query.filter_by(id=cfg.entity_id, finca_id=finca_id).first()
            return [crop] if crop else []
        # En PostgreSQL el enum nativo guarda nombres de miembro (PLANNED/ACTIVE).
        return (
            CropPlot.query.filter_by(finca_id=finca_id)
            .filter(CropPlot.status.in_([CropStatus.PLANNED, CropStatus.ACTIVE]))
            .all()
        )
    if cfg.entity_type == "water_source":
        if cfg.entity_id:
            source = WaterSource.query.filter_by(
                id=cfg.entity_id, finca_id=finca_id
            ).first()
            return [source] if source else []
        return WaterSource.query.filter_by(finca_id=finca_id).all()
    return []


def _extract_farm_entity_value(entity_type: str, entity, dim: str, today: date):
    from app.models.campesino import CropActivity, WaterMeasurement

    if entity_type == "crop_plot":
        if dim == "days_since_sowing":
            return (today - entity.sowing_date).days if entity.sowing_date else 9999
        if dim == "days_until_harvest":
            return (
                (entity.expected_harvest_date - today).days
                if entity.expected_harvest_date
                else 9999
            )
        if dim == "days_since_last_activity":
            last_activity = (
                CropActivity.query.filter_by(crop_plot_id=entity.id)
                .order_by(CropActivity.activity_date.desc())
                .first()
            )
            return (today - last_activity.activity_date).days if last_activity else 9999
        if dim == "area":
            return entity.area or 0
        return None

    if entity_type == "water_source":
        last_m = (
            WaterMeasurement.query.filter_by(water_source_id=entity.id)
            .order_by(WaterMeasurement.measured_at.desc())
            .first()
        )
        if dim == "water_level":
            return last_m.level_percent if last_m else None
        if dim == "ph":
            return last_m.ph if last_m else None
        if dim == "turbidity":
            return last_m.turbidity if last_m else None
        if dim == "flow_rate":
            return last_m.flow_liters_minute if last_m else None
        if dim == "days_since_measurement":
            return (today - last_m.measured_at.date()).days if last_m else 9999
    return None


def evaluate_farm_entities(engine, fincas) -> int:
    """Evalúa reglas personalizadas para entidades de finca (cultivos y agua)."""
    from app.models.farm_entity_alerts import FarmEntityAlert, FarmEntityAlertConfig

    count = 0
    today = date.today()

    for finca_id in fincas:
        configs = FarmEntityAlertConfig.query.filter_by(
            finca_id=finca_id,
            is_active=True,
            is_deleted=False,
        ).all()

        for cfg in configs:
            try:
                dim = cfg.dimension.lower()
                val = cfg.condition_value
                for entity in _resolve_entity_targets(cfg, finca_id):
                    entity_value = _extract_farm_entity_value(
                        cfg.entity_type, entity, dim, today
                    )
                    if entity_value is None or not engine._check_condition(
                        entity_value, val
                    ):
                        continue

                    entity_name = getattr(
                        entity, "name", getattr(entity, "crop_name", f"ID {entity.id}")
                    )
                    message = cfg.message.replace("{entity_name}", entity_name)
                    priority = cfg.priority or AlertPriority.MEDIUM
                    priority_value = getattr(priority, "value", str(priority))

                    existing = FarmEntityAlert.query.filter_by(
                        entity_type=cfg.entity_type,
                        entity_id=entity.id,
                        config_id=cfg.id,
                        is_read=False,
                    ).first()
                    if not existing:
                        db.session.add(
                            FarmEntityAlert(
                                entity_type=cfg.entity_type,
                                entity_id=entity.id,
                                config_id=cfg.id,
                                alert_type=cfg.entity_type.replace("_", " ").title(),
                                message=message,
                                priority=priority_value,
                                finca_id=finca_id,
                            )
                        )
                        count += 1
            except Exception as exc:
                logger.error("Error evaluando config %s: %s", cfg.id, exc)
                # Limpiar la transacción abortada para continuar con las demás reglas.
                db.session.rollback()
    return count
