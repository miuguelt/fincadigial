"""Operaciones masivas (pesaje y vacunación por lote) del modelo ``Animals``."""

from datetime import date


class AnimalBatchOpsMixin:
    """Ejecuta registros por lote respetando el aislamiento por finca."""

    @classmethod
    def batch_weight(
        cls,
        animal_ids,
        weight,
        checkup_date=None,
        health_status="Sano",
        notes=None,
        finca_id=None,
    ):
        """Registra un pesaje masivo para un lote de animales."""
        from app.models.control import Control

        if not checkup_date:
            checkup_date = date.today()

        if finca_id:
            owned = cls.query.filter(
                cls.id.in_(animal_ids), cls.finca_id == finca_id
            ).all()
        else:
            owned = cls.query.filter(cls.id.in_(animal_ids)).all()

        if not owned:
            return []

        results = []
        for animal in owned:
            control = Control.create(
                animal_id=animal.id,
                weight=weight,
                checkup_date=checkup_date,
                health_status=health_status,
                description=notes,
                finca_id=animal.finca_id or finca_id,
            )
            results.append(control)
        return results

    @classmethod
    def batch_vaccinate(
        cls,
        animal_ids,
        vaccine_id,
        vaccination_date=None,
        dosis=None,
        batch_number=None,
        next_due_date=None,
        notes=None,
        finca_id=None,
        performed_by=None,
    ):
        """Registra una vacunación masiva para un lote de animales."""
        from app.models.vaccinations import Vaccinations

        if not vaccination_date:
            vaccination_date = date.today()

        if finca_id:
            owned = cls.query.filter(
                cls.id.in_(animal_ids), cls.finca_id == finca_id
            ).all()
        else:
            owned = cls.query.filter(cls.id.in_(animal_ids)).all()

        if not owned:
            return []

        results = []
        for animal in owned:
            vacc = Vaccinations.create(
                animal_id=animal.id,
                vaccine_id=vaccine_id,
                vaccination_date=vaccination_date,
                dosis=dosis,
                batch_number=batch_number,
                next_due_date=next_due_date,
                notes=notes,
                finca_id=animal.finca_id or finca_id,
                performed_by=performed_by,
            )
            results.append(vacc)
        return results
