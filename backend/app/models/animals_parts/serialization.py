"""Serialización API y contexto textual IA del modelo ``Animals``."""

import logging

from app import db

logger = logging.getLogger("app.models.animals")


class AnimalSerializationMixin:
    """Agrega campos calculados a la serialización REST y genera resumen IA."""

    def to_namespace_dict(self, include_relations=False, depth=1, fields=None):
        """Añade campos calculados a la serialización del modelo de forma eficiente."""
        is_full = fields is None
        data = super().to_namespace_dict(include_relations, depth, fields)

        def _safe_get(prop_name, default=None):
            try:
                val = getattr(self, prop_name)
                if hasattr(val, "value"):
                    return val.value
                return val
            except Exception as e:
                logger.debug(
                    f"Error accediendo a propiedad {prop_name} en Animal {self.id}: {e}"
                )
                return default

        if is_full or (fields and "age_in_days" in fields):
            data["age_in_days"] = _safe_get("age_in_days")
        if is_full or (fields and "age_in_months" in fields):
            data["age_in_months"] = _safe_get("age_in_months")
        if is_full or (fields and "is_adult" in fields):
            try:
                data["is_adult"] = self.is_adult()
            except Exception:
                data["is_adult"] = None
        if is_full or (fields and "frame_score" in fields):
            data["frame_score"] = _safe_get("frame_score")
        if is_full or (fields and "current_field_id" in fields):
            data["current_field_id"] = _safe_get("current_field_id")
        if is_full or (fields and "current_field_name" in fields):
            data["current_field_name"] = _safe_get("current_field_name", "Sin potrero")
        if is_full or (fields and "health_indicator" in fields):
            data["health_indicator"] = _safe_get("health_indicator", "stable")

        # Campos pesados (con queries cuando no vienen pre-cargados)
        if is_full or (fields and "pending_alerts_count" in fields):
            data["pending_alerts_count"] = _safe_get("pending_alerts_count", 0)
        if is_full or (fields and "max_pending_priority" in fields):
            data["max_pending_priority"] = _safe_get("max_pending_priority")

        return data

    def to_ai_context(self, include_relations=True, depth=1):
        """Genera un resumen textual enriquecido del animal para procesamiento por IA."""
        last_control = self.controls.first()
        current_weight = last_control.weight if last_control else self.weight

        recent_diseases = []
        try:
            recent_diseases = [
                d.disease.name for d in self.diseases.limit(3).all() if d.disease
            ]
        except Exception:
            pass

        recent_vaccines = []
        try:
            recent_vaccines = [
                f"{v.vaccine.name} ({v.vaccination_date})"
                for v in self.vaccinations.order_by(db.desc("vaccination_date"))
                .limit(3)
                .all()
                if v.vaccine
            ]
        except Exception:
            pass

        recent_treatments = []
        try:
            recent_treatments = [
                f"{t.description} ({t.treatment_date})"
                for t in self.treatments.order_by(db.desc("treatment_date"))
                .limit(3)
                .all()
            ]
        except Exception:
            pass

        current_field = "Sin potrero"
        try:
            active_af = self.animal_fields.filter_by(
                removal_date=None, is_deleted=False
            ).first()
            if active_af:
                current_field = active_af.field.name
        except Exception:
            pass

        diseases_text = ", ".join(recent_diseases) if recent_diseases else "Ninguna"
        vaccines_text = (
            ", ".join(recent_vaccines) if recent_vaccines else "Sin registros recientes"
        )
        treatments_text = (
            ", ".join(recent_treatments)
            if recent_treatments
            else "Sin registros recientes"
        )

        return f"""ANIMAL ID: {self.id} (Récord: {self.record})
- Raza: {self.breed.name if self.breed else "Desconocida"}
- Sexo: {self.sex.value}
- Edad: {self.age_in_months} meses
- Peso actual: {current_weight} kg
- Estado: {self.status.value}
- Potrero actual: {current_field}
- Historial médico: {diseases_text}
- Últimas vacunas: {vaccines_text}
- Últimos tratamientos: {treatments_text}
"""
