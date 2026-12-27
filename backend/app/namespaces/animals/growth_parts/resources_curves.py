"""Recursos de curvas, resumen, alertas y proyección de crecimiento."""

from __future__ import annotations

from datetime import date

import flask
from flask_jwt_extended import jwt_required
from flask_restx import Resource

from app.models.animals import Animals, AnimalStatus, Sex
from app.models.control import Control
from app.models.seasonal_adjustments import SeasonalAdjustment
from app.namespaces.animals.growth_parts.calculations import (
    _build_animal_growth,
    _expected_weight,
)
from app.utils.response_handler import APIResponse
from app.utils.tenant_context import apply_tenant_filter


class AnimalGrowthCurve(Resource):
    @jwt_required()
    def get(self, animal_id):
        """Curva de crecimiento de un animal: historial peso/talla + curva de referencia."""
        animal = (
            apply_tenant_filter(Animals.query, Animals).filter_by(id=animal_id).first()
        )
        if not animal:
            return APIResponse.error(
                "Animal no encontrado o sin acceso", status_code=404
            )

        controls = (
            apply_tenant_filter(Control.query, Control)
            .filter_by(animal_id=animal_id)
            .order_by(Control.checkup_date)
            .all()
        )

        result = _build_animal_growth(animal, controls)
        return APIResponse.success(data=result, message="Curva de crecimiento")


class GrowthSummary(Resource):
    @jwt_required()
    def get(self):
        """Resumen de crecimiento de todos los animales: ADG, tendencia, score."""
        status_filter = flask.request.args.get("status", "Vivo")
        sex_filter = flask.request.args.get("sex")
        min_controls = flask.request.args.get("min_controls", default=2, type=int)
        limit = max(1, min(200, flask.request.args.get("limit", default=50, type=int)))

        query = apply_tenant_filter(Animals.query, Animals)
        if status_filter:
            try:
                query = query.filter_by(status=AnimalStatus(status_filter))
            except ValueError:
                pass
        if sex_filter:
            try:
                query = query.filter_by(sex=Sex(sex_filter))
            except ValueError:
                pass

        animals = query.limit(limit).all()

        results = []
        for animal in animals:
            controls = (
                apply_tenant_filter(Control.query, Control)
                .filter_by(animal_id=animal.id)
                .all()
            )
            if len(controls) < min_controls:
                results.append(
                    {
                        "animal_id": animal.id,
                        "animal_record": animal.record,
                        "sex": animal.sex.value if animal.sex else None,
                        "age_months": round(
                            (date.today() - animal.birth_date).days / 30.44, 1
                        )
                        if animal.birth_date
                        else None,
                        "current_weight": animal.weight,
                        "controls_count": len(controls),
                        "stats": None,
                        "note": "Controles insuficientes",
                    }
                )
                continue
            growth_data = _build_animal_growth(animal, controls)
            results.append(
                {
                    "animal_id": animal.id,
                    "animal_record": animal.record,
                    "sex": animal.sex.value if animal.sex else None,
                    "age_months": growth_data["age_months"],
                    "current_weight": animal.weight,
                    "controls_count": len(controls),
                    "stats": growth_data["stats"],
                }
            )

        # Ordenar: primero los con score más bajo (los que necesitan atención)
        results.sort(key=lambda x: x["stats"]["growth_score"] if x["stats"] else 101)

        return APIResponse.success(data=results, message="Resumen de crecimiento")


class GrowthAlerts(Resource):
    @jwt_required()
    def get(self):
        """Animales con tendencia negativa, estancada o bajo la curva de referencia."""
        animals = (
            apply_tenant_filter(Animals.query, Animals)
            .filter_by(status=AnimalStatus.Vivo)
            .all()
        )

        negative = []
        stagnant = []
        below_ref = []

        for animal in animals:
            controls = (
                apply_tenant_filter(Control.query, Control)
                .filter_by(animal_id=animal.id)
                .all()
            )
            if len(controls) < 2:
                continue
            growth_data = _build_animal_growth(animal, controls)
            flask.g._growth_data = growth_data
            stats = growth_data["stats"]
            entry = {
                "animal_id": animal.id,
                "animal_record": animal.record,
                "age_months": growth_data["age_months"],
                "current_weight": animal.weight,
                "avg_daily_gain_kg": stats["avg_daily_gain_kg"],
                "current_deviation_pct": stats["current_deviation_pct"],
                "growth_score": stats["growth_score"],
                "controls_count": len(controls),
            }
            if stats["trend"] == "negativo":
                negative.append(entry)
            elif stats["trend"] == "estancado":
                stagnant.append(entry)
            dev = stats["current_deviation_pct"]
            if dev is not None and dev < -15:
                below_ref.append({**entry, "deviation_pct": dev})

        for lst in (negative, stagnant, below_ref):
            lst.sort(key=lambda x: x["growth_score"])

        return APIResponse.success(
            data={
                "negative_trend": negative,
                "stagnant": stagnant,
                "below_reference": below_ref,
                "summary": {
                    "negative_count": len(negative),
                    "stagnant_count": len(stagnant),
                    "below_ref_count": len(below_ref),
                },
            },
            message="Alertas de crecimiento",
        )


class GrowthProjection(Resource):
    @jwt_required()
    def get(self, animal_id):
        """Proyección forward del crecimiento a hitos futuros."""
        animal = (
            apply_tenant_filter(Animals.query, Animals).filter_by(id=animal_id).first()
        )
        if not animal:
            return APIResponse.error("Animal no encontrado", status_code=404)

        controls = (
            apply_tenant_filter(Control.query, Control)
            .filter_by(animal_id=animal_id)
            .order_by(Control.checkup_date)
            .all()
        )

        if len(controls) < 2:
            return APIResponse.error(
                "Se necesitan al menos 2 controles para proyectar", status_code=400
            )

        today = date.today()
        sorted_controls = sorted(controls, key=lambda c: c.checkup_date)
        weights = [c.weight for c in sorted_controls if c.weight]
        dates = [c.checkup_date for c in sorted_controls if c.weight]

        if len(weights) < 2:
            return APIResponse.error(
                "Se necesitan al menos 2 controles con peso", status_code=400
            )

        total_days = (dates[-1] - dates[0]).days
        if total_days <= 0:
            return APIResponse.error("Controles en misma fecha", status_code=400)

        adg = (weights[-1] - weights[0]) / total_days
        current_weight = weights[-1]
        current_age = (
            (today - animal.birth_date).days / 30.44 if animal.birth_date else 0
        )

        milestones = [
            (6, "Destete"),
            (12, "Año"),
            (18, "Pubertad"),
            (24, "Primer servicio"),
            (36, "Adulto joven"),
        ]

        projections = []
        for target_age, label in milestones:
            if target_age > current_age:
                months_to_go = target_age - current_age
                projected_w = current_weight + adg * months_to_go * 30.44
                expected_w, min_w, _ = _expected_weight(animal, target_age)
                projections.append(
                    {
                        "milestone_age_months": target_age,
                        "milestone_label": label,
                        "projected_weight_kg": round(projected_w, 1),
                        "expected_weight_kg": expected_w,
                        "min_weight_kg": min_w,
                        "months_remaining": round(months_to_go, 1),
                        "meets_target": projected_w >= (min_w or expected_w or 0)
                        if expected_w
                        else None,
                    }
                )

        seasonal_adj = None
        if animal.finca_id:
            sa = SeasonalAdjustment.get_current(animal.finca_id)
            if sa:
                seasonal_adj = {
                    "month": sa.month,
                    "adg_multiplier": sa.adg_multiplier,
                    "pasture_quality": sa.pasture_quality_index,
                    "adjusted_adg": round(adg * sa.adg_multiplier, 3),
                }

        return APIResponse.success(
            data={
                "animal_id": animal.id,
                "animal_record": animal.record,
                "current_age_months": round(current_age, 1),
                "current_weight_kg": current_weight,
                "current_adg_kg_day": round(adg, 3),
                "controls_used": len(weights),
                "observation_days": total_days,
                "projections": projections,
                "seasonal_adjustment": seasonal_adj,
            },
            message="Proyección de crecimiento",
        )
