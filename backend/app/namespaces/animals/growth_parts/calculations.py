"""Cálculos deterministas de peso esperado, ADG, tendencia y puntaje de crecimiento."""

from __future__ import annotations

from datetime import date

from app.models.body_condition_scores import BodyConditionScore
from app.models.breed_growth_standards import BreedGrowthStandard, GrowthStage


def _get_generic_ref_points():
    """Obtiene la curva de referencia genérica desde system_contents o usa fallback."""
    from app.models.system_content import SystemContent

    entry = SystemContent.get_by_key("reference_curve.generic")
    if entry and entry.extra and isinstance(entry.extra, list):
        return [
            (p["age"], p["weight"]) for p in entry.extra if "age" in p and "weight" in p
        ]
    return [
        (0, 35),
        (1, 52),
        (2, 70),
        (3, 90),
        (4, 110),
        (5, 132),
        (6, 155),
        (7, 172),
        (8, 187),
        (9, 200),
        (10, 212),
        (11, 222),
        (12, 232),
        (15, 262),
        (18, 290),
        (21, 318),
        (24, 345),
        (30, 390),
        (36, 430),
        (48, 475),
        (60, 500),
    ]


def _expected_weight_generic(age_months: float) -> float:
    """Interpola linealmente en la curva de referencia bovina genérica desde DB."""
    points = _get_generic_ref_points()
    if not points:
        return 35.0
    if age_months <= 0:
        return points[0][1]
    for i in range(len(points) - 1):
        m0, w0 = points[i]
        m1, w1 = points[i + 1]
        if m0 <= age_months <= m1:
            t = (age_months - m0) / (m1 - m0)
            return round(w0 + t * (w1 - w0), 1)
    return points[-1][1]


def _expected_weight(animal, age_months: float) -> tuple:
    """Obtiene peso esperado usando curva de raza si existe, sino genérica.

    Retorna: (expected_weight, min_weight, expected_adg)
    """
    if animal.breeds_id and animal.sex:
        expected, min_w, adg = BreedGrowthStandard.get_expected_weight(
            animal.breeds_id, animal.sex.value, age_months
        )
        if expected is not None:
            return expected, min_w, adg
    return _expected_weight_generic(age_months), None, None


def _linear_trend(xs, ys):
    """Regresión lineal simple. Retorna pendiente (kg/día)."""
    n = len(xs)
    if n < 2:
        return None
    sum_x = sum(xs)
    sum_y = sum(ys)
    sum_xy = sum(x * y for x, y in zip(xs, ys))
    sum_xx = sum(x * x for x in xs)
    denom = n * sum_xx - sum_x**2
    if denom == 0:
        return None
    return (n * sum_xy - sum_x * sum_y) / denom


def _get_growth_stage(age_months: float) -> GrowthStage:
    """Determina la etapa de crecimiento según la edad."""
    if age_months < 1:
        return GrowthStage.Neonato
    elif age_months < 6:
        return GrowthStage.Lactancia
    elif age_months < 12:
        return GrowthStage.Destete
    elif age_months < 24:
        return GrowthStage.Desarrollo
    else:
        return GrowthStage.Adulto


def _build_animal_growth(animal, controls):
    """Construye el objeto de crecimiento para un animal dados sus controles."""
    today = date.today()
    sorted_controls = sorted(controls, key=lambda c: c.checkup_date)

    data_points = []
    for c in sorted_controls:
        age_months = (
            max(0, round((c.checkup_date - animal.birth_date).days / 30.44, 1))
            if animal.birth_date
            else None
        )
        expected_w, min_w, expected_adg = (
            _expected_weight(animal, age_months)
            if age_months is not None
            else (None, None, None)
        )
        data_points.append(
            {
                "date": c.checkup_date.isoformat(),
                "weight": c.weight,
                "height": c.height,
                "health_status": c.health_status.value if c.health_status else None,
                "age_months": age_months,
                "expected_weight": expected_w,
                "min_weight": min_w,
                "expected_adg": expected_adg,
                "deviation_pct": round((c.weight - expected_w) / expected_w * 100, 1)
                if (c.weight and expected_w)
                else None,
                "growth_stage": _get_growth_stage(age_months).value
                if age_months is not None
                else None,
            }
        )

    weights = [c.weight for c in sorted_controls if c.weight]
    first_w = weights[0] if weights else None
    last_w = weights[-1] if weights else None
    total_gain = round(last_w - first_w, 1) if (first_w and last_w) else None

    adg = None
    if len(sorted_controls) >= 2:
        first_c = sorted_controls[0]
        last_c = sorted_controls[-1]
        days = (last_c.checkup_date - first_c.checkup_date).days
        if days > 0 and first_c.weight and last_c.weight:
            adg = round((last_c.weight - first_c.weight) / days, 3)

    slope = None
    if len(sorted_controls) >= 2 and sorted_controls[0].weight:
        base_date = sorted_controls[0].checkup_date
        xs = [(c.checkup_date - base_date).days for c in sorted_controls if c.weight]
        ys = [c.weight for c in sorted_controls if c.weight]
        slope = _linear_trend(xs, ys)

    trend = "sin_datos"
    if slope is not None:
        if slope > 0.2:
            trend = "positivo"
        elif slope > -0.05:
            trend = "estancado"
        else:
            trend = "negativo"

    current_deviation = None
    current_expected = None
    current_min = None
    if animal.birth_date and last_w:
        age_now = (today - animal.birth_date).days / 30.44
        current_expected, current_min, _ = _expected_weight(animal, age_now)
        if current_expected:
            current_deviation = round(
                (last_w - current_expected) / current_expected * 100, 1
            )

    score = 50
    if trend == "positivo":
        score += 25
    elif trend == "negativo":
        score -= 30
    if current_deviation is not None:
        if current_deviation >= 10:
            score += 25
        elif current_deviation >= -10:
            score += 10
        elif current_deviation < -20:
            score -= 20
    score = max(0, min(100, score))

    projected_weight_12m = None
    if adg is not None and animal.birth_date:
        age_now = (today - animal.birth_date).days / 30.44
        if age_now < 12:
            months_to_12 = 12 - age_now
            projected_weight_12m = (
                round(last_w + adg * months_to_12 * 30.44, 1) if last_w else None
            )

    ref_curve = []
    if animal.birth_date:
        max_age = max(
            (
                (sorted_controls[-1].checkup_date if sorted_controls else today)
                - animal.birth_date
            ).days
            / 30.44,
            (today - animal.birth_date).days / 30.44,
        )
        max_age = min(int(max_age) + 3, 60)
        for m in range(0, max_age + 1, 1 if max_age <= 24 else 3):
            exp_w, min_w, _ = _expected_weight(animal, m)
            ref_curve.append(
                {
                    "months": m,
                    "expected_weight": exp_w,
                    "min_weight": min_w,
                }
            )

    latest_bcs = BodyConditionScore.get_latest(animal.id)

    return {
        "animal_id": animal.id,
        "animal_record": animal.record,
        "sex": animal.sex.value if animal.sex else None,
        "breed_id": animal.breeds_id,
        "birth_date": animal.birth_date.isoformat() if animal.birth_date else None,
        "age_months": round((today - animal.birth_date).days / 30.44, 1)
        if animal.birth_date
        else None,
        "current_weight": animal.weight,
        "controls_count": len(sorted_controls),
        "data_points": data_points,
        "reference_curve": ref_curve,
        "current_bcs": {
            "score": latest_bcs.score,
            "category": latest_bcs.category,
            "date": latest_bcs.score_date.isoformat(),
        }
        if latest_bcs
        else None,
        "stats": {
            "first_weight": first_w,
            "last_weight": last_w,
            "total_gain_kg": total_gain,
            "avg_daily_gain_kg": adg,
            "trend": trend,
            "slope_kg_per_day": round(slope, 4) if slope is not None else None,
            "current_deviation_pct": current_deviation,
            "current_expected_weight": current_expected,
            "current_min_weight": current_min,
            "projected_weight_12m": projected_weight_12m,
            "growth_score": score,
            "growth_stage": _get_growth_stage(
                (today - animal.birth_date).days / 30.44
            ).value
            if animal.birth_date
            else None,
        },
    }
