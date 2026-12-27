"""Orquestación interna del ciclo de evaluación de alertas (por lotes y por finca)."""

from datetime import UTC, datetime, timedelta
import logging

from app import db
from app.models.alerts import AnimalAlertConfig
from app.models.animals import Animals
from app.services.alert_engine_parts import persistence

logger = logging.getLogger(__name__)


def _load_active_configs(
    animals: list, animal_ids: list[int], fincas_to_analyze: set[int]
) -> tuple[dict[int, list], dict[int, list]]:
    active_configs = (
        AnimalAlertConfig.query.filter(
            AnimalAlertConfig.is_active.is_(True),
            db.or_(
                AnimalAlertConfig.animal_id.in_(animal_ids),
                db.and_(
                    AnimalAlertConfig.animal_id.is_(None),
                    AnimalAlertConfig.finca_id.in_(fincas_to_analyze),
                ),
            ),
        ).all()
        if animals
        else []
    )
    configs_by_animal: dict[int, list] = {}
    global_configs_by_finca: dict[int, list] = {}
    for config in active_configs:
        if config.animal_id is not None:
            configs_by_animal.setdefault(config.animal_id, []).append(config)
        elif config.finca_id is not None:
            global_configs_by_finca.setdefault(config.finca_id, []).append(config)
    return configs_by_animal, global_configs_by_finca


def evaluate_all_inner(engine, results: dict, finca_id: int | None = None) -> None:
    """Ejecuta la evaluación completa por lotes de animales y evaluadores de finca."""
    try:
        animals_query = db.session.query(Animals).filter_by(status="Vivo")
        if finca_id is not None:
            animals_query = animals_query.filter(Animals.finca_id == finca_id)
        animals = animals_query.all()
        results["processed_animals"] = len(animals)

        fincas_to_analyze = {animal.finca_id for animal in animals if animal.finca_id}
        animal_ids = [animal.id for animal in animals]
        configs_by_animal, global_configs_by_finca = _load_active_configs(
            animals, animal_ids, fincas_to_analyze
        )

        cutoff = datetime.now(UTC) - timedelta(hours=24)
        try:
            for offset in range(0, len(animals), engine._EVALUATION_CHUNK_SIZE):
                chunk = animals[offset : offset + engine._EVALUATION_CHUNK_SIZE]
                (
                    engine._dedupe_cache,
                    engine._weather_dedupe,
                    engine._animal_record_cache,
                ) = persistence.build_chunk_dedupe_caches(chunk, cutoff)

                for animal in chunk:
                    try:
                        finca_id = getattr(animal, "finca_id", None)
                        custom_configs = [
                            *configs_by_animal.get(animal.id, []),
                            *global_configs_by_finca.get(finca_id, []),
                        ]
                        results["triggered"] += engine._evaluate_predetermined(
                            animal, finca_id
                        )
                        results["triggered"] += engine._evaluate_custom(
                            animal, finca_id, custom_configs
                        )
                    except Exception as exc:
                        logger.error("Error evaluando animal %s: %s", animal.id, exc)
                        results["errors"] += 1
        finally:
            engine._dedupe_cache = None
            engine._weather_dedupe = None
            engine._animal_record_cache = None

        from app.services.predictive_engine_service import PredictiveEngineService

        for finca_id in fincas_to_analyze:
            try:
                logger.info(
                    "Iniciando análisis predictivo determinista para finca %s", finca_id
                )
                predictive_result = PredictiveEngineService.run_finca_analysis(finca_id)
                results["triggered"] += predictive_result.get("alerts_created", 0)
            except Exception as exc:
                logger.error(
                    "Error en análisis predictivo para finca %s: %s", finca_id, exc
                )
                db.session.rollback()
                results["errors"] += 1

        try:
            results["inventory_alerts"] = engine._evaluate_inventory(finca_id=finca_id)
        except Exception as exc:
            logger.error("Error evaluando inventario: %s", exc)
            db.session.rollback()

        if finca_id is None:
            try:
                results["infrastructure_alerts"] = (
                    engine._evaluate_infrastructure_health()
                )
            except Exception as exc:
                logger.error("Error evaluando salud de infraestructura: %s", exc)
                db.session.rollback()

        try:
            results["water_alerts"] = engine._evaluate_water_sources(fincas_to_analyze)
        except Exception as exc:
            logger.error("Error evaluando fuentes de agua: %s", exc)
            db.session.rollback()

        try:
            results["farm_entity_alerts"] = engine._evaluate_farm_entities(
                fincas_to_analyze
            )
        except Exception as exc:
            logger.error("Error evaluando alertas de entidades de finca: %s", exc)
            db.session.rollback()

        try:
            logger.info(
                "Generando recomendaciones deterministas para alertas nuevas..."
            )
            engine.populate_ai_recommendations()
        except Exception as exc:
            logger.error("Error generando recomendaciones deterministas: %s", exc)
            db.session.rollback()

        db.session.commit()
        logger.info(
            "Evaluación completada — animales: %s, alertas: %s, inventario: %s, "
            "agua: %s, errores: %s",
            results["processed_animals"],
            results["triggered"],
            results["inventory_alerts"],
            results["water_alerts"],
            results["errors"],
        )
    except Exception:
        db.session.rollback()
        raise
