"""Cálculo de KPIs en tiempo real para el dashboard live."""

from datetime import datetime, timedelta
import logging

from sqlalchemy import func

from app import db
from app.models.animals import Animals, AnimalStatus
from app.models.control import Control
from app.models.treatments import Treatments
from app.models.vaccinations import Vaccinations
from app.namespaces.analytics.legacy_parts.math_helpers import _tf

logger = logging.getLogger(__name__)


def calculate_live_kpis(finca_id: int | None = None) -> dict:
    """Calcula KPIs en tiempo real para el dashboard live."""
    _ = finca_id  # Conservado por compatibilidad de firma histórica.
    try:
        animals_query = _tf(Animals.query, Animals)
        total_animals = animals_query.count()
        active_animals = animals_query.filter(
            Animals.status == AnimalStatus.Vivo
        ).count()
        from app.models.animalDiseases import AnimalDiseases

        sick_count = (
            _tf(
                db.session.query(func.count(func.distinct(AnimalDiseases.animal_id))),
                AnimalDiseases,
            )
            .filter(AnimalDiseases.status == "En Tratamiento")
            .scalar()
            or 0
        )
        thirty_days_ago = datetime.now() - timedelta(days=30)
        vaccinations_30d = (
            _tf(Vaccinations.query, Vaccinations)
            .filter(Vaccinations.date >= thirty_days_ago)
            .count()
        )
        active_treatments = (
            _tf(Treatments.query, Treatments)
            .filter(Treatments.status.in_(["En progreso", "Pendiente"]))
            .count()
        )
        seven_days_ago = datetime.now() - timedelta(days=7)
        controls_7d = (
            _tf(Control.query, Control)
            .filter(Control.checkup_date >= seven_days_ago)
            .count()
        )
        return {
            "timestamp": datetime.now().isoformat(),
            "kpis": {
                "total_animals": total_animals,
                "active_animals": active_animals,
                "sick_animals": sick_count,
                "health_rate": round(
                    (active_animals - sick_count) / active_animals * 100, 1
                )
                if active_animals > 0
                else 100,
                "vaccinations_30d": vaccinations_30d,
                "active_treatments": active_treatments,
                "controls_7d": controls_7d,
            },
        }
    except Exception as exc:
        logger.error("Error calculando KPIs live: %s", exc)
        return {
            "timestamp": datetime.now().isoformat(),
            "kpis": {},
            "error": str(exc),
        }
