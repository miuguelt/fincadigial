"""Procesador de operaciones offline-first con bloqueo optimista por ``version_id``."""

from datetime import UTC, datetime
import logging

from sqlalchemy.orm.exc import StaleDataError

from app import db
from app.models.animals import Animals
from app.models.control import Control
from app.models.milk_production import MilkProduction
from app.models.sync import SyncConflict, SyncOperation, SyncOperationStatus
from app.models.treatments import Treatments
from app.models.vaccinations import Vaccinations

logger = logging.getLogger(__name__)

ENTITY_MODEL_MAP: dict[str, type] = {
    "animal": Animals,
    "animals": Animals,
    "control": Control,
    "controls": Control,
    "treatment": Treatments,
    "treatments": Treatments,
    "milk_production": MilkProduction,
    "milk_productions": MilkProduction,
    "milkproduction": MilkProduction,
    "vaccination": Vaccinations,
    "vaccinations": Vaccinations,
}

ANIMAL_OWNED_MODELS = (Control, Treatments, MilkProduction, Vaccinations)

PROTECTED_META_FIELDS = frozenset(
    {
        "finca_id",
        "version_id",
        "base_version",
        "created_at",
        "updated_at",
        "is_deleted",
        "deleted_at",
    }
)


def _normalize_utc(value: datetime) -> datetime:
    """Normaliza un datetime a UTC aware para evitar TypeError con SQLite."""
    if value.tzinfo is None:
        return value.replace(tzinfo=UTC)
    return value.astimezone(UTC)


def _parse_version(raw_value) -> int:
    """Convierte un valor de versión a entero estricto, rechazando booleanos."""
    if isinstance(raw_value, bool):
        raise ValueError(f"Versión inválida (booleano): {raw_value!r}")
    if isinstance(raw_value, int):
        return raw_value
    if isinstance(raw_value, str):
        stripped = raw_value.strip()
        if stripped.lstrip("-").isdigit() and stripped not in {"", "-"}:
            return int(stripped)
    raise ValueError(f"Versión inválida: {raw_value!r}")


def _parse_positive_int(raw_value) -> int | None:
    """Convierte un identificador a entero positivo o retorna None."""
    if raw_value is None or isinstance(raw_value, bool):
        return None
    text = str(raw_value).strip()
    if text.lstrip("-").isdigit() and text not in {"", "-"}:
        parsed = int(text)
        return parsed if parsed > 0 else None
    return None


class SyncProcessorService:
    """Aplica operaciones ``PENDING`` de sincronización respetando ``version_id`` y tenant."""

    @classmethod
    def process_pending_operations(cls, finca_id=None):
        """Procesa las operaciones en estado PENDING y las aplica a la BD real."""
        query = SyncOperation.query.filter_by(status=SyncOperationStatus.PENDING)
        if finca_id is not None:
            query = query.filter_by(finca_id=finca_id)

        # Ordenamos por logical_clock y fallback a created_at
        operations = query.order_by(
            SyncOperation.logical_clock.asc(), SyncOperation.created_at.asc()
        ).all()

        processed_count = 0
        conflicts_count = 0

        for op in operations:
            op_id = op.operation_id
            op_finca_id = op.finca_id
            try:
                result = cls._process_single_operation(op)
                if result == "conflict":
                    conflicts_count += 1
                elif result == "applied":
                    processed_count += 1
                db.session.commit()
            except StaleDataError:
                db.session.rollback()
                logger.warning(
                    "Conflicto de concurrencia (StaleDataError) en SyncOperation %s",
                    op_id,
                )
                cls._record_stale_conflict(op_id, op_finca_id)
                conflicts_count += 1
            except Exception as exc:
                db.session.rollback()
                logger.error("Error procesando SyncOperation %s: %s", op_id, exc)

        return {"processed": processed_count, "conflicts": conflicts_count}

    @classmethod
    def _resolve_model(cls, entity_type: str):
        return ENTITY_MODEL_MAP.get((entity_type or "").strip().lower())

    @classmethod
    def _resolve_local_entity(cls, model_cls, op: SyncOperation, payload: dict):
        """Busca la entidad local estrictamente acotada por ``op.finca_id``."""
        if not op.entity_id:
            return None

        local_entity = None
        entity_pk = _parse_positive_int(op.entity_id)
        if entity_pk is not None:
            local_entity = model_cls.query.filter_by(
                id=entity_pk, finca_id=op.finca_id
            ).first()

        # Fallback para animal por número de chapa ("record") en la misma finca
        if not local_entity and model_cls is Animals and payload.get("record"):
            local_entity = model_cls.query.filter_by(
                record=str(payload["record"]), finca_id=op.finca_id
            ).first()

        return local_entity

    @classmethod
    def _extract_expected_version(cls, op: SyncOperation, payload: dict) -> int | None:
        """Obtiene la versión base enviada por el cliente (columna o payload)."""
        if op.base_version is not None:
            return _parse_version(op.base_version)
        if payload.get("base_version") is not None:
            return _parse_version(payload["base_version"])
        if payload.get("version_id") is not None:
            return _parse_version(payload["version_id"])
        return None

    @classmethod
    def _has_version_conflict(
        cls, op: SyncOperation, local_entity, expected_version: int | None
    ) -> bool:
        """Evalúa conflicto optimista por ``version_id`` o fallback por timestamp.

        Cuando el cliente envía ``base_version`` o ``version_id``, la decisión
        depende exclusivamente del contador optimista del servidor para que los
        relojes desfasados en campo no generen falsos conflictos.
        """
        if expected_version is not None:
            current_version = local_entity.version_id
            return current_version is None or int(current_version) != expected_version

        # Fallback legado: solo aplica si el cliente no envía base_version ni
        # version_id (p. ej. clientes antiguos anteriores al bloqueo optimista).
        # Es vulnerable a relojes desfasados, pero se conserva por compatibilidad.
        if op.created_at_device and local_entity.updated_at:
            return _normalize_utc(local_entity.updated_at) > _normalize_utc(
                op.created_at_device
            )
        return False

    @classmethod
    def _has_cross_tenant_animal_ref(
        cls, op: SyncOperation, model_cls, payload: dict
    ) -> bool:
        """Impide vincular registros de una finca a un animal de otra finca."""
        if model_cls not in ANIMAL_OWNED_MODELS:
            return False
        animal_id = _parse_positive_int(payload.get("animal_id"))
        if animal_id is None:
            return False
        animal = Animals.query.filter_by(id=animal_id).first()
        return animal is not None and animal.finca_id != op.finca_id

    @classmethod
    def _clean_create_payload(cls, payload: dict, finca_id: int) -> dict:
        clean_payload = {
            k: v
            for k, v in payload.items()
            if k not in PROTECTED_META_FIELDS
            and (k != "id" or (isinstance(v, int) and not isinstance(v, bool) and v > 0))
        }
        clean_payload["finca_id"] = finca_id
        return clean_payload

    @classmethod
    def _clean_update_payload(cls, payload: dict) -> dict:
        return {
            k: v
            for k, v in payload.items()
            if k != "id" and k not in PROTECTED_META_FIELDS
        }

    @classmethod
    def _create_entity(cls, model_cls, clean_payload: dict):
        """Crea la entidad evitando colisión de kwarg ``commit`` en MilkProduction."""
        if model_cls is MilkProduction:
            # MilkProduction.create(**kwargs) fija commit=False al delegar en
            # super().create(...); reenviar commit=False provocaría TypeError.
            clean_payload.pop("commit", None)
            return model_cls.create(**clean_payload)
        return model_cls.create(commit=False, **clean_payload)

    @classmethod
    def _reject_operation(cls, op: SyncOperation, reason: str) -> str:
        logger.warning(
            "SyncOperation %s rechazada (%s): %s", op.operation_id, op.entity_type, reason
        )
        op.status = SyncOperationStatus.REJECTED
        op.applied_at = datetime.now(UTC)
        return "rejected"

    @classmethod
    def _process_single_operation(cls, op: SyncOperation):
        model_cls = cls._resolve_model(op.entity_type)
        if model_cls is None:
            return cls._reject_operation(op, "entidad no soportada")

        payload = op.payload if isinstance(op.payload, dict) else {}
        local_entity = cls._resolve_local_entity(model_cls, op, payload)
        operation_type = (op.operation or "").strip().lower()

        if operation_type in {"update", "delete"} and local_entity is not None:
            try:
                expected_version = cls._extract_expected_version(op, payload)
            except ValueError as exc:
                logger.warning(
                    "Versión base inválida en SyncOperation %s: %s",
                    op.operation_id,
                    exc,
                )
                cls._create_conflict(op, local_entity)
                return "conflict"

            if cls._has_version_conflict(op, local_entity, expected_version):
                cls._create_conflict(op, local_entity)
                return "conflict"

        if operation_type == "create":
            if local_entity is not None:
                cls._create_conflict(op, local_entity)
                return "conflict"
            if cls._has_cross_tenant_animal_ref(op, model_cls, payload):
                return cls._reject_operation(op, "animal_id pertenece a otra finca")

            clean_payload = cls._clean_create_payload(payload, op.finca_id)
            new_entity = cls._create_entity(model_cls, clean_payload)
            db.session.flush()
            op.entity_id = str(new_entity.id)

        elif operation_type == "update":
            if local_entity is None:
                cls._create_conflict(op, None)
                return "conflict"
            if cls._has_cross_tenant_animal_ref(op, model_cls, payload):
                return cls._reject_operation(op, "animal_id pertenece a otra finca")

            clean_payload = cls._clean_update_payload(payload)
            local_entity.update(commit=False, **clean_payload)
            db.session.flush()

        elif operation_type == "delete":
            if local_entity is not None:
                local_entity.delete(commit=False)
                db.session.flush()
        else:
            return cls._reject_operation(op, f"operación no soportada: {operation_type}")

        op.status = SyncOperationStatus.APPLIED
        op.applied_at = datetime.now(UTC)
        return "applied"

    @classmethod
    def _record_stale_conflict(cls, operation_id: str, finca_id: int) -> None:
        """Registra conflicto tras ``StaleDataError`` sin perder atomicidad."""
        try:
            op = SyncOperation.query.filter_by(
                operation_id=operation_id, finca_id=finca_id
            ).first()
            if op is None:
                return
            model_cls = cls._resolve_model(op.entity_type)
            payload = op.payload if isinstance(op.payload, dict) else {}
            local_entity = (
                cls._resolve_local_entity(model_cls, op, payload) if model_cls else None
            )
            cls._create_conflict(op, local_entity)
            db.session.commit()
        except Exception as exc:
            db.session.rollback()
            logger.error(
                "No se pudo registrar conflicto StaleDataError para %s: %s",
                operation_id,
                exc,
            )

    @classmethod
    def _create_conflict(cls, op: SyncOperation, local_entity) -> SyncConflict:
        """Genera un registro de conflicto idempotente para resolución manual."""
        op.status = SyncOperationStatus.CONFLICT
        existing = SyncConflict.query.filter_by(
            operation_id=op.operation_id,
            finca_id=op.finca_id,
        ).first()
        if existing is not None:
            return existing

        conflict = SyncConflict(
            operation_id=op.operation_id,
            entity_type=op.entity_type,
            entity_id=str(local_entity.id) if local_entity else op.entity_id,
            local_payload=local_entity.to_namespace_dict() if local_entity else None,
            incoming_payload=op.payload,
            finca_id=op.finca_id,
        )
        db.session.add(conflict)
        db.session.flush()
        return conflict
