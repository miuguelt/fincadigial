"""Ciclo de vida CRUD, generación QR y validaciones del modelo ``Animals``."""

from datetime import date
import logging
import random
import string
import time

from app import db
from app.models.base_model import ValidationError

logger = logging.getLogger("app.models.animals")

_ICA_DATE_FIELDS = ("entry_date", "purchase_date", "sale_date", "exit_date")


class AnimalLifecycleMixin:
    """Encapsula validaciones de dominio y sincronización con ``LivestockSummary``."""

    @classmethod
    def generate_qr_code(cls) -> str:
        """Genera un código QR único para identificación de animales."""
        timestamp = int(time.time()) % 100000
        random_part = "".join(
            random.choices(string.ascii_uppercase + string.digits, k=4)
        )
        return f"ANIM-{timestamp:05d}-{random_part}"

    @classmethod
    def create(cls, commit=True, **kwargs):
        """Sobreescribe create para actualizar estadísticas y generar QR/identidad."""
        if "qr_code" not in kwargs or not kwargs.get("qr_code"):
            kwargs["qr_code"] = cls.generate_qr_code()

        instance = super().create(commit=commit, **kwargs)
        try:
            from app.services.animal_transfer_service import AnimalTransferService

            AnimalTransferService.ensure_identity(instance, origin_type="LOCAL")
            if commit:
                db.session.commit()
        except Exception:
            # No ocultar un animal ya creado por un fallo accesorio de identidad;
            # el proceso de reconciliación podrá completar la fila posteriormente.
            db.session.rollback()
            logger.exception(
                "No se pudo crear la identidad local del animal %s", instance.id
            )
        if instance and instance.finca_id:
            from app.models.livestock_summary import LivestockSummary

            summary = LivestockSummary.get_for_finca(instance.finca_id)
            summary.handle_animal_event(
                "create", animal_data={"status": instance.status, "sex": instance.sex}
            )
            db.session.commit()
        return instance

    def update(self, commit=True, **kwargs):
        """Sobreescribe update para disparar la actualización incremental si cambian campos clave."""
        trigger_fields = {"status", "sex", "finca_id"}
        should_recalc = any(f in kwargs for f in trigger_fields)
        old_data = {"status": self.status, "sex": self.sex}

        updated_instance = super().update(commit=commit, **kwargs)

        if should_recalc and self.finca_id:
            from app.models.livestock_summary import LivestockSummary

            summary = LivestockSummary.get_for_finca(self.finca_id)
            summary.handle_animal_event(
                "update",
                animal_data={"status": self.status, "sex": self.sex},
                old_data=old_data,
            )
            if commit:
                db.session.commit()
        return updated_instance

    def delete(self, commit=True, hard_delete=False):
        """Sobreescribe para disparar la actualización incremental y limpiar archivos."""
        from app.utils.file_storage import delete_animal_directory, delete_animal_image

        f_id = self.finca_id
        animal_data = {"status": self.status, "sex": self.sex}

        image_filepaths = []
        try:
            image_filepaths = [img.filepath for img in self.images if img.filepath]
        except Exception:
            pass

        animal_id = self.id
        result = super().delete(commit=commit, hard_delete=hard_delete)

        if f_id:
            try:
                from app.models.livestock_summary import LivestockSummary

                summary = LivestockSummary.get_for_finca(f_id)
                summary.handle_animal_event("delete", animal_data=animal_data)
                if commit:
                    db.session.commit()
            except Exception as e:
                logger.error(f"Error actualizando resumen incremental tras delete: {e}")

        # Archivos físicos: solo en borrado definitivo (el lógico es reversible).
        if not hard_delete:
            return result
        try:
            directory_deleted = delete_animal_directory(animal_id)
            if not directory_deleted:
                for filepath in image_filepaths:
                    delete_animal_image(filepath)
        except Exception as e:
            logger.warning(f"Error limpiando archivos del animal {animal_id}: {e}")

        return result

    def restore(self, commit=True):
        """Sobreescribe restore para disparar la actualización incremental al restaurar."""
        result = super().restore(commit=commit)
        if self.finca_id:
            try:
                from app.models.livestock_summary import LivestockSummary

                summary = LivestockSummary.get_for_finca(self.finca_id)
                summary.handle_animal_event(
                    "create", animal_data={"status": self.status, "sex": self.sex}
                )
                if commit:
                    db.session.commit()
            except Exception as e:
                logger.error(
                    f"Error actualizando resumen incremental tras restore: {e}"
                )
        return result

    @classmethod
    def bulk_create(cls, items_data):
        instances = super().bulk_create(items_data)
        finca_ids = {inst.finca_id for inst in instances if inst.finca_id}
        if finca_ids:
            from app.models.livestock_summary import LivestockSummary

            for f_id in finca_ids:
                summary = LivestockSummary.get_for_finca(f_id)
                summary.recalculate()
        return instances

    @classmethod
    def bulk_update(cls, updates_data):
        instances = super().bulk_update(updates_data)
        finca_ids = {inst.finca_id for inst in instances if inst.finca_id}
        if finca_ids:
            from app.models.livestock_summary import LivestockSummary

            for f_id in finca_ids:
                summary = LivestockSummary.get_for_finca(f_id)
                summary.recalculate()
        return instances

    @classmethod
    def bulk_delete(cls, ids, hard_delete=False):
        from app.utils.tenant_context import apply_tenant_filter

        instances = apply_tenant_filter(cls.query, cls).filter(cls.id.in_(ids)).all()
        finca_ids = {inst.finca_id for inst in instances if inst.finca_id}

        count = super().bulk_delete(ids, hard_delete=hard_delete)

        if finca_ids:
            from app.models.livestock_summary import LivestockSummary

            for f_id in finca_ids:
                summary = LivestockSummary.get_for_finca(f_id)
                summary.recalculate()
        return count

    @classmethod
    def _validate_and_normalize(cls, data, is_update=False, instance_id=None):
        """Añade validaciones y normalizaciones específicas de ``Animals``."""
        data = super()._validate_and_normalize(data, is_update, instance_id)

        if "birth_date" in data and data["birth_date"]:
            b_date = data["birth_date"]
            if isinstance(b_date, str):
                try:
                    b_date = date.fromisoformat(b_date)
                except (ValueError, TypeError):
                    pass
            if isinstance(b_date, date) and b_date > date.today():
                raise ValidationError("La fecha de nacimiento no puede ser futura")

        for date_field in _ICA_DATE_FIELDS:
            if date_field in data and data[date_field]:
                d_val = data[date_field]
                if isinstance(d_val, str):
                    try:
                        d_val = date.fromisoformat(d_val)
                    except (ValueError, TypeError):
                        pass
                if isinstance(d_val, date) and d_val > date.today():
                    raise ValidationError(
                        f"La fecha de {date_field.replace('_', ' ')} no puede ser futura"
                    )

        if "weight" in data and data.get("weight") is not None:
            w = data["weight"]
            if not isinstance(w, (int, float)) or w <= 0:
                raise ValidationError("El peso debe ser un número positivo")

        if (
            data.get("idFather")
            and data.get("idMother")
            and data["idFather"] == data["idMother"]
        ):
            raise ValidationError("El padre y la madre no pueden ser el mismo animal")

        return data
