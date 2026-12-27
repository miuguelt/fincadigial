"""Propiedades calculadas e indicadores zootécnicos del modelo ``Animals``."""

from datetime import date, timedelta

from app import db
from app.services.analytics.cattle_metrics_service import calculate_frame_score

_PRIORITY_WEIGHT = {"Crítica": 4, "Alta": 3, "Media": 2, "Baja": 1}


class AnimalComputedPropertiesMixin:
    """Agrupa propiedades derivadas (identidad, edad, alertas, potrero y salud)."""

    # Dependencias de propiedades calculadas para optimización automática de queries
    _property_dependencies = {
        "current_field_id": "animal_fields",
        "current_field_name": "animal_fields",
        "health_indicator": "controls",
        "age_in_days": None,
        "age_in_months": None,
    }

    @property
    def animal_uid(self):
        """Identificador estable para QR/NFC y futura integración ICA."""
        identity = getattr(self, "identity", None)
        return (
            identity.official_code
            if identity and identity.official_code
            else self.qr_code
        )

    @property
    def official_code(self):
        identity = getattr(self, "identity", None)
        return identity.official_code if identity else None

    @property
    def official_identity_status(self):
        identity = getattr(self, "identity", None)
        status = getattr(identity, "status", None) if identity else None
        return getattr(status, "value", status)

    @property
    def identification_due_at(self):
        identity = getattr(self, "identity", None)
        return identity.identification_due_at if identity else None

    @property
    def age_in_days(self):
        """Calcula la edad del animal en días."""
        if not self.birth_date:
            return None
        return (date.today() - self.birth_date).days

    @property
    def age_in_months(self):
        """Calcula la edad aproximada del animal en meses."""
        days = self.age_in_days
        return round(days / 30.44) if days is not None else None

    def is_adult(self, adult_age_months=12):
        """Determina si el animal es adulto basado en una edad en meses."""
        months = self.age_in_months
        return months is not None and months >= adult_age_months

    @property
    def pending_alerts_count(self):
        """Devuelve el número de alertas no leídas para este animal."""
        if hasattr(self, "_prefetched_alert_count"):
            return self._prefetched_alert_count
        if hasattr(self, "_prefetched_alerts"):
            return len(self._prefetched_alerts)
        from app.models.alerts import AnimalAlert

        return AnimalAlert.query.filter_by(
            animal_id=self.id,
            is_read=False,
            superseded_by_id=None,
        ).count()

    @property
    def max_pending_priority(self):
        """Devuelve la prioridad más alta de las alertas no leídas."""
        if hasattr(self, "_prefetched_max_priority"):
            return self._prefetched_max_priority
        if hasattr(self, "_prefetched_alerts"):
            if not self._prefetched_alerts:
                return None

            def get_weight(alert):
                p = getattr(alert, "priority", None)
                p_val = getattr(p, "value", p) if p else None
                return _PRIORITY_WEIGHT.get(str(p_val), 0)

            sorted_alerts = sorted(
                self._prefetched_alerts, key=get_weight, reverse=True
            )
            highest = sorted_alerts[0]
            p = getattr(highest, "priority", None)
            return getattr(p, "value", p) if p else None

        from app.models.alerts import AnimalAlert

        highest = (
            AnimalAlert.query.filter_by(
                animal_id=self.id,
                is_read=False,
                superseded_by_id=None,
            )
            .order_by(
                db.case(
                    {"Crítica": 0, "Alta": 1, "Media": 2, "Baja": 3},
                    value=AnimalAlert.priority,
                ).asc()
            )
            .first()
        )
        return highest.priority.value if highest else None

    @property
    def last_height(self):
        """Obtiene la última altura registrada en los controles."""
        if hasattr(self, "_prefetched_control"):
            last_control = self._prefetched_control
        else:
            last_control = self.controls.first()
        return last_control.height if last_control else None

    @property
    def frame_score(self):
        """Calcula el Frame Score dinámicamente basado en la última altura y edad actual."""
        height = self.last_height
        age_days = self.age_in_days
        if height and age_days:
            return calculate_frame_score(self.sex.value, height, age_days)
        return None

    @property
    def current_field_id(self):
        """Obtiene el ID del potrero actual donde se encuentra el animal."""
        try:
            if hasattr(self, "_prefetched_active_field"):
                active_assignment = self._prefetched_active_field
            else:
                active_assignment = self.animal_fields.filter_by(
                    removal_date=None, is_deleted=False
                ).first()
            if active_assignment and active_assignment.field_id:
                return active_assignment.field_id
        except Exception:
            pass
        return None

    @property
    def current_field_name(self):
        """Obtiene el nombre del potrero actual donde se encuentra el animal."""
        try:
            if hasattr(self, "_prefetched_active_field"):
                active_assignment = self._prefetched_active_field
            else:
                active_assignment = self.animal_fields.filter_by(
                    removal_date=None, is_deleted=False
                ).first()
            if active_assignment and active_assignment.field:
                return active_assignment.field.name
        except Exception:
            pass
        return "Sin potrero"

    @property
    def health_indicator(self):
        """Semáforo de salud visual basado en reglas deterministas.

        - 'critical' (Rojo): estado muerto/Malo/Regular o vacunación > 180 días.
        - 'warning' (Ámbar): vacunación próxima (<= 15 días) o parto próximo.
        - 'stable' (Verde): todo al día.
        """
        today = date.today()

        # 1. Estado Crítico (Rojo)
        status_val = getattr(self.status, "value", self.status)
        if status_val == "Muerto" or str(self.status) in (
            "AnimalStatus.Muerto",
            "Muerto",
        ):
            return "critical"

        if hasattr(self, "_prefetched_control"):
            last_control = self._prefetched_control
        else:
            last_control = self.controls.first()

        if last_control:
            hs = getattr(
                last_control.health_status, "value", last_control.health_status
            )
            if hs in ("Malo", "Regular"):
                return "critical"

        if hasattr(self, "_prefetched_vacc"):
            last_vacc = self._prefetched_vacc
        else:
            last_vacc = self.vaccinations.order_by(db.desc("vaccination_date")).first()

        if last_vacc and last_vacc.vaccination_date:
            if (today - last_vacc.vaccination_date).days > 180:
                return "critical"

        # 2. Estado de Advertencia (Ámbar)
        if last_vacc and last_vacc.next_due_date:
            if 0 <= (last_vacc.next_due_date - today).days <= 15:
                return "warning"

        if self.is_pregnant and self.last_calving_date:
            from app.models.system_content import SystemContent

            gest_entry = SystemContent.get_by_key("param.reproduction.gestation_days")
            gestation_days = (
                int(float(gest_entry.content))
                if (gest_entry and gest_entry.content)
                else 283
            )
            due_date = self.last_calving_date + timedelta(days=gestation_days)
            if 0 <= (due_date - today).days <= 20:
                return "warning"

        return "stable"
