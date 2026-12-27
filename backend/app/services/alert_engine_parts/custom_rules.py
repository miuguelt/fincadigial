"""Evaluación de reglas predeterminadas y personalizadas por animal."""

from datetime import date

from app.models.alerts import AlertPriority, AnimalAlertConfig
from app.models.animal_health_history import AnimalHealthHistory
from app.models.body_condition_scores import BodyConditionScore
from app.models.control import Control
from app.models.vaccinations import Vaccinations


def evaluate_predetermined(engine, animal, finca_id=None) -> int:
    """Ejecuta los evaluadores especializados de reglas predeterminadas."""
    count = 0
    today = date.today()
    age_months = animal.age_in_months or 0

    def trigger(tipo, msg, prioridad):
        nonlocal count
        if engine._trigger_if_not_exists(
            animal.id, tipo, msg, prioridad, finca_id=finca_id
        ):
            count += 1

    from app.services.alert_rules_growth import evaluate_growth_rules
    from app.services.alert_rules_health import evaluate_health_rules
    from app.services.alert_rules_production import evaluate_production_rules
    from app.services.alert_rules_recommendations import evaluate_recommendation_rules
    from app.services.alert_rules_reproduction import evaluate_reproduction_rules

    evaluate_growth_rules(animal, finca_id, trigger, today, age_months)
    evaluate_health_rules(animal, finca_id, trigger, today, age_months)
    evaluate_recommendation_rules(animal, finca_id, trigger, today, age_months)
    evaluate_reproduction_rules(animal, finca_id, trigger, today, age_months)
    evaluate_production_rules(animal, finca_id, trigger, today, age_months)
    return count


def _evaluate_dimension(engine, animal, dim: str, val: str, today: date) -> bool:
    if dim == "weight":
        return engine._check_condition(animal.weight, val)
    if dim == "age":
        return engine._check_condition(animal.age_in_months, val)
    if dim == "status":
        return animal.status.value == val
    if dim == "sex":
        return animal.sex.value == val
    if dim == "days_since_control":
        last_c = animal.controls.order_by(Control.checkup_date.desc()).first()
        days = (today - last_c.checkup_date).days if last_c else 9999
        return engine._check_condition(days, val)
    if dim == "is_pregnant":
        return animal.is_pregnant == (val.lower() == "true")
    if dim == "is_lactating":
        return animal.is_lactating == (val.lower() == "true")
    if dim == "days_since_calving":
        days = (
            (today - animal.last_calving_date).days
            if animal.last_calving_date
            else 9999
        )
        return engine._check_condition(days, val)
    if dim == "days_since_vaccination":
        last_v = animal.vaccinations.order_by(
            Vaccinations.vaccination_date.desc()
        ).first()
        days = (today - last_v.vaccination_date).days if last_v else 9999
        return engine._check_condition(days, val)
    if dim == "days_since_deworming":
        last_d = (
            AnimalHealthHistory.query.filter_by(
                animal_id=animal.id, event_type="Deworming"
            )
            .order_by(AnimalHealthHistory.event_date.desc())
            .first()
        )
        days = (today - last_d.event_date).days if last_d else 9999
        return engine._check_condition(days, val)
    if dim == "body_condition_score":
        last_bcs = animal.body_condition_scores.order_by(
            BodyConditionScore.score_date.desc()
        ).first()
        return (
            engine._check_condition(last_bcs.score, val) if last_bcs else False
        )
    if dim == "milk_production":
        from app.models.milk_production import MilkProduction

        last_milk = (
            MilkProduction.query.filter_by(animal_id=animal.id)
            .order_by(MilkProduction.date.desc())
            .first()
        )
        return (
            engine._check_condition(last_milk.liters, val) if last_milk else False
        )
    if dim == "days_since_milk_record":
        from app.models.milk_production import MilkProduction

        last_milk = (
            MilkProduction.query.filter_by(animal_id=animal.id)
            .order_by(MilkProduction.date.desc())
            .first()
        )
        days = (today - last_milk.date).days if last_milk else 9999
        return engine._check_condition(days, val)
    return False


def evaluate_custom(engine, animal, finca_id=None, configs=None) -> int:
    """Evalúa las configuraciones personalizadas activas aplicables a un animal."""
    count = 0
    today = date.today()
    if configs is None:
        all_configs = list(animal.alert_configs.filter_by(is_active=True).all())
        if finca_id:
            all_configs.extend(
                AnimalAlertConfig.query.filter_by(
                    finca_id=finca_id,
                    animal_id=None,
                    is_active=True,
                ).all()
            )
    else:
        all_configs = configs

    for cfg in all_configs:
        try:
            is_triggered = _evaluate_dimension(
                engine, animal, cfg.dimension.lower(), cfg.condition_value, today
            )
            if is_triggered:
                priority = getattr(cfg, "priority", None) or AlertPriority.HIGH
                if engine._trigger_if_not_exists(
                    animal.id,
                    cfg.alert_type,
                    cfg.message,
                    priority,
                    config_id=cfg.id,
                    finca_id=finca_id,
                ):
                    count += 1
        except Exception:
            continue
    return count
