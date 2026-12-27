"""Motor de evaluación de alertas ganaderas — Finca Villa Luz.

Fachada de orquestación compatible con todos los consumidores históricos.
La lógica cohesiva vive en ``alert_engine_parts/`` y las reglas por dominio en:
  - alert_rules_health.py          (sanidad, vacunas, controles, enfermedades)
  - alert_rules_reproduction.py    (gestación, celo, parto, inseminación)
  - alert_rules_growth.py          (peso, ADG, BCS, proyección, destete)
  - alert_rules_production.py      (leche, métricas productivas)
  - alert_rules_recommendations.py (recomendaciones operativas)
"""

from contextlib import contextmanager
import logging

from app import db
from app.models.alerts import AlertPriority
from app.services.alert_engine_parts import (
    conditions,
    custom_rules,
    dispatch,
    farm_evaluators,
    orchestrator,
    persistence,
    weather,
)

logger = logging.getLogger(__name__)


class AlertEngine:
    """Fachada principal y contenedor de estado del ciclo de alertas."""

    _weather_cache: dict = {}
    _dedupe_cache: dict[int, set[str]] | None = None
    _weather_dedupe: set[int] | None = None
    _animal_record_cache: dict[int, str] | None = None
    _sse_batch: dict[int, int] | None = None
    _EVALUATION_CHUNK_SIZE = 250

    # Buffer de notificaciones push agrupadas por finca durante evaluate_all.
    _push_batch: dict | None = None

    @staticmethod
    @contextmanager
    def _batch_push():
        with dispatch.batch_push(AlertEngine):
            yield

    @staticmethod
    def _queue_push(finca_id: int, title: str, body: str, data: dict) -> None:
        dispatch.queue_push(AlertEngine, finca_id, title, body, data)

    @staticmethod
    def _flush_push_batch(batch: dict | None) -> None:
        dispatch.flush_push_batch(batch)

    @staticmethod
    def _queue_sse(finca_id: int, priority: AlertPriority) -> None:
        dispatch.queue_sse(AlertEngine, finca_id, priority)

    @staticmethod
    def _flush_sse_batch(batch: dict[int, int] | None) -> None:
        dispatch.flush_sse_batch(batch)

    @staticmethod
    def _get_param(key: str) -> float | None:
        return conditions.get_param(key)

    @staticmethod
    def _get_param_int(key: str) -> int | None:
        return conditions.get_param_int(AlertEngine, key)

    @staticmethod
    def _check_condition(current_val, condition_str: str) -> bool:
        return conditions.check_condition(current_val, condition_str)

    @staticmethod
    def evaluate_all(finca_id: int | None = None) -> dict:
        results = {
            "triggered": 0,
            "processed_animals": 0,
            "inventory_alerts": 0,
            "infrastructure_alerts": 0,
            "water_alerts": 0,
            "errors": 0,
        }
        try:
            try:
                import flask

                flask.g.is_admin = True
            except RuntimeError:
                pass

            with AlertEngine._batch_push():
                AlertEngine._evaluate_all_inner(results, finca_id=finca_id)
        except Exception as exc:
            db.session.rollback()
            logger.error("Error crítico en AlertEngine: %s", exc)
            raise
        return results

    @staticmethod
    def _evaluate_all_inner(results: dict, finca_id: int | None = None) -> None:
        orchestrator.evaluate_all_inner(AlertEngine, results, finca_id=finca_id)

    @staticmethod
    def populate_ai_recommendations():
        return persistence.populate_ai_recommendations()

    @classmethod
    def get_finca_weather(cls, finca_id):
        return weather.get_finca_weather(
            cls._weather_cache, finca_id, cls._get_weather_fallback
        )

    @classmethod
    def _get_weather_fallback(cls, finca_id):
        return weather.get_weather_fallback(finca_id)

    @staticmethod
    def _evaluate_predetermined(animal, finca_id=None) -> int:
        return custom_rules.evaluate_predetermined(AlertEngine, animal, finca_id)

    @staticmethod
    def _evaluate_custom(animal, finca_id=None, configs=None) -> int:
        return custom_rules.evaluate_custom(AlertEngine, animal, finca_id, configs)

    @staticmethod
    def _evaluate_inventory(finca_id: int | None = None) -> int:
        return farm_evaluators.evaluate_inventory(AlertEngine, finca_id)

    @staticmethod
    def _evaluate_infrastructure_health() -> int:
        return farm_evaluators.evaluate_infrastructure_health(AlertEngine)

    @staticmethod
    def _evaluate_water_sources(fincas) -> int:
        return farm_evaluators.evaluate_water_sources(AlertEngine, fincas)

    @staticmethod
    def _evaluate_farm_entities(fincas) -> int:
        return farm_evaluators.evaluate_farm_entities(AlertEngine, fincas)

    @staticmethod
    def _log_farm_alert(finca_id, title, description, severity):
        return persistence.log_farm_alert(
            AlertEngine, finca_id, title, description, severity
        )

    @staticmethod
    def _trigger_if_not_exists(
        animal_id, alert_type, message, priority, config_id=None, finca_id=None
    ) -> bool:
        return persistence.trigger_if_not_exists(
            AlertEngine,
            animal_id,
            alert_type,
            message,
            priority,
            config_id=config_id,
            finca_id=finca_id,
        )
