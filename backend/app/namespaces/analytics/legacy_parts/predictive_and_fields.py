"""Recursos predictivos y mapa de salud de potreros para ``legacy_ns``."""

import logging

from flask_jwt_extended import jwt_required
from flask_restx import Resource
from sqlalchemy import func

from app import db
from app.models.system_content import SystemContent
from app.utils.response_handler import APIResponse
from app.utils.tenant_context import get_current_finca_id

logger = logging.getLogger(__name__)

_DEFAULT_FIELD_STATUS_MAP = {
    "Activo": "healthy",
    "Disponible": "healthy",
    "Ocupado": "warning",
    "Mantenimiento": "resting",
    "Restringido": "critical",
    "Dañado": "critical",
}


def register_predictive_and_field_resources(ns):
    """Registra recursos de análisis predictivo y mapa de salud de potreros."""

    @ns.route("/predictive/run")
    class RunPredictiveAnalysis(Resource):
        @ns.doc(
            "run_predictive_analysis",
            description="Ejecuta el motor de IA para detectar anomalías y generar alertas predictivas.",
            security=["Bearer", "Cookie"],
        )
        @jwt_required()
        def post(self):
            """Ejecutar análisis predictivo de IA (Asíncrono)"""
            try:
                from app.tasks.predictive_tasks import run_finca_predictive_analysis

                finca_id = get_current_finca_id()
                if not finca_id:
                    return APIResponse.error(
                        "No se pudo determinar la finca", status_code=400
                    )
                task = run_finca_predictive_analysis.delay(finca_id)
                return APIResponse.success(
                    {
                        "task_id": task.id,
                        "status": "pending",
                        "message": "El análisis predictivo se ha iniciado en segundo plano. Los resultados aparecerán en las alertas pronto.",
                    },
                    "Análisis iniciado",
                    status_code=202,
                )
            except Exception as exc:
                logger.error("Error al disparar análisis predictivo: %s", exc)
                return APIResponse.error("Error al iniciar el análisis predictivo")

    @ns.route("/predictive/insights")
    class PredictiveInsights(Resource):
        @ns.doc(
            "get_predictive_insights",
            description="Obtiene un resumen ejecutivo generado por IA sobre la salud y productividad del ganado.",
            security=["Bearer", "Cookie"],
        )
        @jwt_required()
        def get(self):
            """Obtener insights ejecutivos de IA"""
            try:
                from app.services.predictive_engine_service import (
                    PredictiveEngineService,
                )

                finca_id = get_current_finca_id()
                insight = PredictiveEngineService.get_finca_insights_summary(finca_id)
                return APIResponse.success(
                    {"insight": insight}, "Insights obtenidos exitosamente"
                )
            except Exception as exc:
                logger.error("Error obteniendo insights: %s", exc)
                return APIResponse.error("Error al obtener insights de IA")

    @ns.route("/fields/health-map")
    class FieldHealthMap(Resource):
        """Mapa de salud de potreros con datos de ocupación de la BD."""

        @ns.doc(
            "get_field_health_map",
            description="\n        **Mapa de salud y ocupación de potreros**\n\n        Retorna información de todos los potreros con:\n        - Estado de salud (healthy, warning, critical, resting)\n        - Ocupación actual (número de animales)\n        - Capacidad del potrero\n        - Coordenadas para visualización\n\n        **Útil para:**\n        - Dashboard de monitoreo de potreros\n        - Visualización de ocupación\n        - Alertas de sobrepoblación\n        ",
            security=["Bearer", "Cookie"],
            responses={
                200: "Mapa de salud de potreros",
                401: "Token JWT requerido o inválido",
                500: "Error interno del servidor",
            },
        )
        @jwt_required()
        def get(self):
            """Obtener mapa de salud de potreros"""
            try:
                from app.models.animalFields import AnimalFields
                from app.models.animals import Animals, AnimalStatus
                from app.models.fields import Fields

                finca_id = get_current_finca_id()
                fields_rows = Fields.query.filter_by(finca_id=finca_id).all()
                field_ids = [f.id for f in fields_rows]
                animal_counts: dict[int, int] = {}
                if field_ids:
                    counts = (
                        db.session.query(
                            AnimalFields.field_id, func.count(AnimalFields.id)
                        )
                        .join(Animals, AnimalFields.animal_id == Animals.id)
                        .filter(
                            AnimalFields.field_id.in_(field_ids),
                            AnimalFields.removal_date.is_(None),
                            AnimalFields.is_deleted == False,  # noqa: E712
                            Animals.is_deleted == False,  # noqa: E712
                            Animals.status == AnimalStatus.Vivo,
                        )
                        .group_by(AnimalFields.field_id)
                        .all()
                    )
                    animal_counts = {fid: int(cnt) for fid, cnt in counts}

                status_entry = SystemContent.get_by_key("config.field_status_map")
                status_mapping = (
                    status_entry.extra
                    if (status_entry and status_entry.extra)
                    else _DEFAULT_FIELD_STATUS_MAP
                )
                result = []
                for idx, field in enumerate(fields_rows):
                    occupation = animal_counts.get(field.id, 0)
                    capacity = (
                        int(field.capacity)
                        if field.capacity and field.capacity.isdigit()
                        else 50
                    )
                    base_status = status_mapping.get(str(field.state.value), "healthy")
                    if occupation > capacity * 0.8:
                        status = "critical"
                    elif occupation > capacity * 0.6:
                        status = "warning"
                    else:
                        status = base_status
                    result.append(
                        {
                            "id": field.id,
                            "name": field.name,
                            "status": status,
                            "occupation": occupation,
                            "capacity": capacity,
                            "coords": {
                                "x": field.latitude if field.latitude else idx % 4 * 150,
                                "y": (
                                    field.longitude
                                    if field.longitude
                                    else idx // 4 * 150
                                ),
                            },
                            "state": str(field.state.value),
                            "area": field.area,
                        }
                    )
                return APIResponse.success(
                    result, "Mapa de salud de potreros obtenido exitosamente"
                )
            except Exception as exc:
                logger.error(
                    "Error obteniendo mapa de salud de potreros: %s", str(exc)
                )
                return APIResponse.error(
                    message="Error interno del servidor",
                    status_code=500,
                    details={"error": str(exc)},
                )

    return RunPredictiveAnalysis, PredictiveInsights, FieldHealthMap
