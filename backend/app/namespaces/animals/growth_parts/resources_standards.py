"""Recursos de estándares por raza y ajustes estacionales."""

from __future__ import annotations

from datetime import date

import flask
from flask_jwt_extended import jwt_required
from flask_restx import Resource

from app.models.breed_growth_standards import BreedGrowthStandard, GrowthStage
from app.models.seasonal_adjustments import SeasonalAdjustment
from app.utils.response_handler import APIResponse


class BreedStandardsList(Resource):
    @jwt_required()
    def get(self):
        """Lista de estándares de crecimiento por raza."""
        breed_id = flask.request.args.get("breed_id", type=int)
        sex = flask.request.args.get("sex")
        stage = flask.request.args.get("stage")

        query = BreedGrowthStandard.query
        if breed_id:
            query = query.filter_by(breed_id=breed_id)
        if sex:
            query = query.filter_by(sex=sex)
        if stage:
            try:
                query = query.filter_by(growth_stage=GrowthStage(stage))
            except ValueError:
                pass

        standards = query.order_by(
            BreedGrowthStandard.breed_id, BreedGrowthStandard.age_months
        ).all()

        result = [
            {
                "id": s.id,
                "breed_id": s.breed_id,
                "breed_name": s.breed.name if s.breed else "N/A",
                "sex": s.sex,
                "growth_stage": s.growth_stage.value,
                "age_months": s.age_months,
                "expected_weight_kg": s.expected_weight_kg,
                "min_weight_kg": s.min_weight_kg,
                "max_weight_kg": s.max_weight_kg,
                "expected_adg_kg": s.expected_adg_kg,
                "min_adg_kg": s.min_adg_kg,
            }
            for s in standards
        ]

        return APIResponse.success(data=result, message="Estándares de crecimiento")


class SeasonalAdjustmentsList(Resource):
    @jwt_required()
    def get(self):
        """Ajustes estacionales de una finca."""
        finca_id = flask.request.args.get("finca_id", type=int)
        if not finca_id:
            return APIResponse.error("finca_id requerido", status_code=400)

        adjustments = SeasonalAdjustment.get_all_for_finca(finca_id)
        current = SeasonalAdjustment.get_current(finca_id)

        result = [
            {
                "id": a.id,
                "month": a.month,
                "adg_multiplier": a.adg_multiplier,
                "pasture_quality_index": a.pasture_quality_index,
                "milk_production_multiplier": a.milk_production_multiplier,
                "heat_stress_risk": a.heat_stress_risk,
                "description": a.description,
                "is_current": a.id == current.id if current else False,
            }
            for a in adjustments
        ]

        return APIResponse.success(
            data={
                "current_month": date.today().month,
                "current_adjustment": {
                    "adg_multiplier": current.adg_multiplier,
                    "pasture_quality_index": current.pasture_quality_index,
                    "heat_stress_risk": current.heat_stress_risk,
                }
                if current
                else None,
                "all_months": result,
            },
            message="Ajustes estacionales",
        )
