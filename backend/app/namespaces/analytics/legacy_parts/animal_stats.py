"""Recurso ``/analytics/animals/statistics`` y cálculo de distribución ganadera."""

from datetime import datetime
import decimal
import logging

from flask_jwt_extended import jwt_required
from flask_restx import Resource
from sqlalchemy import desc, func

from app import db
from app.models.animals import Animals, AnimalStatus
from app.models.breeds import Breeds
from app.namespaces.analytics.legacy_parts.math_helpers import _tf
from app.utils.response_handler import APIResponse

logger = logging.getLogger(__name__)


def compute_animal_statistics() -> dict:
    """Calcula la distribución por estado, sexo, raza, edad y peso del ganado."""
    status_stats = (
        _tf(
            db.session.query(Animals.status, func.count(Animals.id).label("count")),
            Animals,
        )
        .filter(Animals.is_deleted == False)  # noqa: E712
        .group_by(Animals.status)
        .all()
    )
    sex_stats = (
        _tf(
            db.session.query(Animals.sex, func.count(Animals.id).label("count")),
            Animals,
        )
        .filter(Animals.is_deleted == False)  # noqa: E712
        .group_by(Animals.sex)
        .all()
    )
    breed_stats = (
        _tf(
            db.session.query(Breeds.name, func.count(Animals.id).label("count")),
            Breeds,
        )
        .join(Animals)
        .filter(Animals.is_deleted == False, Breeds.is_deleted == False)  # noqa: E712
        .group_by(Breeds.name)
        .order_by(desc(func.count(Animals.id)))
        .limit(10)
        .all()
    )

    current_date = datetime.now().date()
    age_groups = {
        "Terneros (0-1 año)": 0,
        "Jóvenes (1-2 años)": 0,
        "Adultos (2-5 años)": 0,
        "Maduros (5+ años)": 0,
    }
    animals_with_age = (
        _tf(db.session.query(Animals.birth_date), Animals)
        .filter(Animals.status == AnimalStatus.Vivo, Animals.is_deleted == False)  # noqa: E712
        .all()
    )
    for animal in animals_with_age:
        if not animal.birth_date:
            continue
        age_years = (current_date - animal.birth_date).days / 365.25
        if age_years < 1:
            age_groups["Terneros (0-1 año)"] += 1
        elif age_years < 2:
            age_groups["Jóvenes (1-2 años)"] += 1
        elif age_years < 5:
            age_groups["Adultos (2-5 años)"] += 1
        else:
            age_groups["Maduros (5+ años)"] += 1

    weight_ranges = {
        "0-200 kg": 0,
        "201-400 kg": 0,
        "401-600 kg": 0,
        "601+ kg": 0,
    }
    animals_weights = (
        _tf(db.session.query(Animals.weight), Animals)
        .filter(Animals.status == AnimalStatus.Vivo, Animals.is_deleted == False)  # noqa: E712
        .all()
    )
    for animal in animals_weights:
        weight = animal.weight
        if weight <= 200:
            weight_ranges["0-200 kg"] += 1
        elif weight <= 400:
            weight_ranges["201-400 kg"] += 1
        elif weight <= 600:
            weight_ranges["401-600 kg"] += 1
        else:
            weight_ranges["601+ kg"] += 1

    avg_weight = (
        _tf(db.session.query(func.avg(Animals.weight)), Animals)
        .filter(Animals.status == AnimalStatus.Vivo, Animals.is_deleted == False)  # noqa: E712
        .scalar()
        or 0
    )
    if isinstance(avg_weight, decimal.Decimal):
        avg_weight = float(avg_weight)

    by_sex_dict = {
        (sex.value if hasattr(sex, "value") else str(sex)): count
        for sex, count in sex_stats
        if sex is not None
    }
    return {
        "by_status": {
            (status.value if hasattr(status, "value") else str(status)): count
            for status, count in status_stats
            if status is not None
        },
        "by_sex": by_sex_dict,
        "by_gender": by_sex_dict,
        "by_breed": [{"breed": breed, "count": count} for breed, count in breed_stats],
        "by_age_group": age_groups,
        "age_distribution": [
            {"age_range": k, "count": v} for k, v in age_groups.items()
        ],
        "weight_distribution": weight_ranges,
        "total_animals": sum(count for _, count in status_stats),
        "average_weight": avg_weight,
    }


def register_animal_statistics_resource(ns, animal_stats_model):
    """Registra y retorna el recurso ``AnimalStatistics`` en ``ns``."""

    @ns.route("/animals/statistics")
    class AnimalStatistics(Resource):
        @ns.doc(
            "get_animal_statistics",
            description="\n        **Estadísticas detalladas de animales**\n        \n        Proporciona análisis completo del inventario ganadero:\n        - Distribución por estado (vivo, vendido, muerto)\n        - Distribución por sexo y raza\n        - Grupos de edad y distribución de pesos\n        - Tendencias de crecimiento\n        \n        **Ideal para:**\n        - Gráficos de torta y barras\n        - Análisis de composición del ganado\n        - Planificación de reproducción\n        ",
            security=["Bearer", "Cookie"],
            responses={
                200: ("Estadísticas de animales", animal_stats_model),
                401: "Token JWT requerido o inválido",
                500: "Error interno del servidor",
            },
        )
        @jwt_required()
        def get(self):
            """Obtener estadísticas detalladas de animales"""
            try:
                return APIResponse.success(
                    data=compute_animal_statistics(),
                    message="Estadísticas de animales obtenidas exitosamente",
                )
            except Exception as exc:
                logger.error("Error obteniendo estadísticas de animales")
                return APIResponse.error(
                    message="Error interno del servidor",
                    status_code=500,
                    details={"error": str(exc)},
                )

    return AnimalStatistics
