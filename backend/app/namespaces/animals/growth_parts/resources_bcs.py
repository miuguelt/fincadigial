"""Recursos de Condición Corporal (BCS) individual y del ganado."""

from __future__ import annotations

import flask
from flask_jwt_extended import jwt_required
from flask_restx import Resource

from app.models.animals import Animals
from app.models.body_condition_scores import BodyConditionScore
from app.utils.response_handler import APIResponse
from app.utils.tenant_context import apply_tenant_filter


class AnimalBCS(Resource):
    @jwt_required()
    def get(self, animal_id):
        """Historial de Condición Corporal (BCS) de un animal."""
        animal = (
            apply_tenant_filter(Animals.query, Animals).filter_by(id=animal_id).first()
        )
        if not animal:
            return APIResponse.error("Animal no encontrado", status_code=404)

        bcs_records = (
            BodyConditionScore.query.filter_by(animal_id=animal_id)
            .order_by(BodyConditionScore.score_date.desc())
            .all()
        )

        history = [
            {
                "id": rec.id,
                "score": rec.score,
                "category": rec.category,
                "date": rec.score_date.isoformat(),
                "evaluator_id": rec.evaluator_id,
                "notes": rec.notes,
            }
            for rec in bcs_records
        ]

        latest = bcs_records[0] if bcs_records else None
        trend_90d = BodyConditionScore.get_trend(animal_id, days=90)
        bcs_trend = None
        if len(trend_90d) >= 2:
            bcs_trend = round(trend_90d[-1].score - trend_90d[0].score, 1)

        return APIResponse.success(
            data={
                "animal_id": animal.id,
                "animal_record": animal.record,
                "latest_bcs": {
                    "score": latest.score,
                    "category": latest.category,
                    "date": latest.score_date.isoformat(),
                    "is_alert_worthy": latest.is_alert_worthy,
                }
                if latest
                else None,
                "bcs_trend_90d": bcs_trend,
                "history": history,
                "history_count": len(history),
            },
            message="Historial BCS",
        )


class HerdBCS(Resource):
    @jwt_required()
    def get(self):
        """BCS promedio del ganado y animales con BCS crítico."""
        finca_id = flask.request.args.get("finca_id", type=int)
        if not finca_id:
            return APIResponse.error("finca_id requerido", status_code=400)

        herd_avg = BodyConditionScore.get_herd_average(finca_id, days=30)

        critical_animals = (
            BodyConditionScore.query.filter(
                BodyConditionScore.finca_id == finca_id, BodyConditionScore.score <= 3
            )
            .order_by(BodyConditionScore.score.asc())
            .limit(20)
            .all()
        )

        critical_list = [
            {
                "animal_id": rec.animal_id,
                "animal_record": rec.animal.record if rec.animal else "N/A",
                "score": rec.score,
                "category": rec.category,
                "date": rec.score_date.isoformat(),
            }
            for rec in critical_animals
        ]

        return APIResponse.success(
            data={
                "herd_average_bcs": herd_avg,
                "critical_count": len(critical_list),
                "critical_animals": critical_list,
            },
            message="BCS del ganado",
        )
