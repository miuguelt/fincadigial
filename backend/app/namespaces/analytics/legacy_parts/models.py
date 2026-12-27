"""Modelos Swagger registrados en ``legacy_ns`` de analítica."""

from flask_restx import Namespace, fields


def register_swagger_models(ns: Namespace) -> dict:
    """Registra y retorna los 8 modelos Swagger históricos de analytics/legacy."""
    dashboard_model = ns.model(
        "Dashboard",
        {
            "total_animals": fields.Integer(description="Total de animales"),
            "active_animals": fields.Integer(description="Animales activos"),
            "animals_by_status": fields.Raw(description="Animales por estado"),
            "animals_by_sex": fields.Raw(description="Animales por sexo"),
            "average_weight": fields.Float(description="Peso promedio"),
            "total_treatments": fields.Integer(description="Total de tratamientos"),
            "recent_treatments_week": fields.Integer(
                description="Tratamientos últimos 7 días"
            ),
            "total_vaccinations": fields.Integer(description="Total de vacunaciones"),
            "recent_vaccinations_week": fields.Integer(
                description="Vacunaciones últimos 7 días"
            ),
            "total_controls": fields.Integer(description="Total de controles"),
            "health_summary": fields.Raw(description="Resumen de salud"),
            "total_users": fields.Integer(description="Total de usuarios"),
            "active_users": fields.Integer(description="Usuarios activos"),
            "last_summary_update": fields.DateTime(
                description="Última actualización del resumen"
            ),
        },
    )
    alerts_model = ns.model(
        "Alerts",
        {
            "alerts": fields.List(fields.Raw, description="Lista de alertas"),
            "statistics": fields.Raw(description="Estadísticas de alertas"),
            "generated_at": fields.DateTime(description="Fecha de generación"),
            "filters_applied": fields.Raw(description="Filtros aplicados"),
        },
    )
    custom_report_model = ns.model(
        "CustomReport",
        {
            "report": fields.Raw(description="Datos del informe"),
            "metadata": fields.Raw(description="Metadatos del informe"),
        },
    )
    medical_history_model = ns.model(
        "MedicalHistory",
        {
            "animal_info": fields.Raw(description="Información del animal"),
            "summary": fields.Raw(description="Resumen médico"),
            "timeline": fields.List(fields.Raw, description="Línea de tiempo médica"),
            "treatments": fields.List(fields.Raw, description="Tratamientos"),
            "vaccinations": fields.List(fields.Raw, description="Vacunaciones"),
            "controls": fields.List(fields.Raw, description="Controles"),
            "alerts": fields.List(fields.Raw, description="Alertas"),
        },
    )
    production_stats_model = ns.model(
        "ProductionStats",
        {
            "weight_trends": fields.List(fields.Raw, description="Tendencias de peso"),
            "growth_rates": fields.List(fields.Raw, description="Tasas de crecimiento"),
            "productivity_metrics": fields.Raw(description="Métricas de productividad"),
            "best_performers": fields.List(fields.Raw, description="Mejores performers"),
            "group_statistics": fields.Raw(description="Estadísticas por grupo"),
            "summary": fields.Raw(description="Resumen"),
        },
    )
    animal_stats_model = ns.model(
        "AnimalStats",
        {
            "by_status": fields.Raw(description="Por estado"),
            "by_sex": fields.Raw(description="Por sexo"),
            "by_breed": fields.List(fields.Raw, description="Por raza"),
            "by_age_group": fields.Raw(description="Por grupo de edad"),
            "weight_distribution": fields.Raw(description="Distribución de pesos"),
            "total_animals": fields.Integer(description="Total de animales"),
            "average_weight": fields.Float(description="Peso promedio"),
        },
    )
    health_stats_model = ns.model(
        "HealthStats",
        {
            "treatments_by_month": fields.List(
                fields.Raw, description="Tratamientos por mes"
            ),
            "vaccinations_by_month": fields.List(
                fields.Raw, description="Vacunaciones por mes"
            ),
            "health_status_distribution": fields.Raw(
                description="Distribución de estados de salud"
            ),
            "common_diseases": fields.List(fields.Raw, description="Enfermedades comunes"),
            "medication_usage": fields.List(fields.Raw, description="Uso de medicamentos"),
            "summary": fields.Raw(description="Resumen"),
        },
    )
    ai_insight_model = ns.model(
        "AIInsight",
        {
            "insight": fields.String(description="Contenido del análisis desde BD"),
            "generated_at": fields.DateTime(description="Fecha de generación"),
        },
    )
    return {
        "dashboard_model": dashboard_model,
        "alerts_model": alerts_model,
        "custom_report_model": custom_report_model,
        "medical_history_model": medical_history_model,
        "production_stats_model": production_stats_model,
        "animal_stats_model": animal_stats_model,
        "health_stats_model": health_stats_model,
        "ai_insight_model": ai_insight_model,
    }
