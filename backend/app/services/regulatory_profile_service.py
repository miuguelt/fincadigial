"""Servicio de perfil regulatorio predial (RSPP, Hierro, RUV) y alertas preventivas.

Gestiona validaciones puras (RSPP de 12 dígitos, código DANE de 5 dígitos),
operaciones CRUD aisladas por ``finca_id`` y generación de alertas no bloqueantes
sobre vencimientos próximos o vencidos.
"""

from __future__ import annotations

import re
from datetime import date
from typing import Any

from app import db
from app.models.animal_movements import AnimalMovement, MovementStatus
from app.models.animal_transfers import AnimalIdentity, AnimalIdentityStatus
from app.models.animals import Animals, AnimalStatus
from app.models.finca import Finca
from app.models.regulatory import (
    FarmBrand,
    FarmRegulatoryProfile,
    RegulatoryDocument,
    RuvCycle,
)

RE_RSPP = re.compile(r"^\d{12}$")
RE_DANE_CODE = re.compile(r"^\d{5}$")
DEFAULT_WARNING_DAYS = 30
VALID_RSPP_STATUSES = frozenset({"ACTIVO", "EN_TRAMITE", "VENCIDO", "SUSPENDIDO"})
VALID_RUV_TYPES = frozenset({"RUV", "APNV"})


class RegulatoryValidationError(ValueError):
    """Error de validación en datos regulatorios del predio."""


class RegulatoryNotFoundError(LookupError):
    """Recurso regulatorio inexistente o fuera del alcance de la finca."""


class RegulatoryConflictError(ValueError):
    """Conflicto de unicidad en registros regulatorios."""


def _enum_str(value: Any) -> str:
    return str(getattr(value, "value", value) or "").strip()


def validate_rspp_code(value: Any) -> str:
    """Valida que el código RSPP tenga exactamente 12 dígitos numéricos."""
    clean = "" if value is None else str(value).strip()
    if not RE_RSPP.match(clean):
        raise RegulatoryValidationError(
            "El código RSPP debe contener exactamente 12 dígitos numéricos."
        )
    return clean


def validate_dane_code(value: Any) -> str | None:
    """Valida el código DANE municipal opcional (5 dígitos)."""
    if value is None or str(value).strip() == "":
        return None
    clean = str(value).strip()
    if not RE_DANE_CODE.match(clean):
        raise RegulatoryValidationError(
            "El código DANE del municipio debe contener exactamente 5 dígitos numéricos."
        )
    return clean


def parse_iso_date(value: Any, field_label: str) -> date | None:
    """Convierte un valor ISO ``YYYY-MM-DD`` o ``date`` en objeto ``date``."""
    if value is None or value == "":
        return None
    if isinstance(value, date):
        return value
    try:
        return date.fromisoformat(str(value).strip()[:10])
    except ValueError as exc:
        raise RegulatoryValidationError(
            f"El campo '{field_label}' debe tener formato YYYY-MM-DD."
        ) from exc


def parse_non_negative_int(value: Any, field_label: str) -> int | None:
    """Valida que un conteo opcional sea entero mayor o igual a cero."""
    if value is None or value == "":
        return None
    try:
        parsed = int(value)
    except (TypeError, ValueError) as exc:
        raise RegulatoryValidationError(
            f"El campo '{field_label}' debe ser un número entero válido."
        ) from exc
    if parsed < 0:
        raise RegulatoryValidationError(
            f"El campo '{field_label}' no puede ser negativo."
        )
    return parsed


def classify_expiration_alert(
    due_date: date | None,
    *,
    today: date,
    warning_days: int = DEFAULT_WARNING_DAYS,
) -> tuple[str | None, int | None]:
    """Clasifica una fecha de vencimiento como ``expired``, ``expiring`` o ``None``.

    Función pura para pruebas unitarias Tier 1.
    """
    if due_date is None:
        return None, None
    days_remaining = (due_date - today).days
    if days_remaining < 0:
        return "expired", days_remaining
    if days_remaining <= max(0, int(warning_days)):
        return "expiring", days_remaining
    return None, days_remaining


def build_regulatory_alerts_from_data(
    *,
    profile: Any | None,
    latest_ruv: Any | None,
    pending_identities: list[dict[str, Any]],
    draft_movements: list[dict[str, Any]],
    warning_days: int = DEFAULT_WARNING_DAYS,
    today: date | None = None,
) -> list[dict[str, Any]]:
    """Construye alertas preventivas no bloqueantes a partir de datos ya cargados."""
    ref_day = today or date.today()
    alerts: list[dict[str, Any]] = []

    if profile is not None:
        status, days = classify_expiration_alert(
            getattr(profile, "rspp_expires_at", None),
            today=ref_day,
            warning_days=warning_days,
        )
        if status == "expired":
            alerts.append(
                {
                    "code": "RSPP_EXPIRED",
                    "severity": "high",
                    "entity_type": "farm_regulatory_profile",
                    "entity_id": getattr(profile, "id", None),
                    "title": "RSPP vencido",
                    "message": (
                        f"El RSPP {getattr(profile, 'rspp_code', '')} venció hace "
                        f"{abs(days or 0)} día(s). Actualiza la vigencia ante el ICA."
                    ),
                    "due_date": profile.rspp_expires_at.isoformat(),
                    "days_remaining": days,
                    "blocking": False,
                }
            )
        elif status == "expiring":
            alerts.append(
                {
                    "code": "RSPP_EXPIRING",
                    "severity": "medium",
                    "entity_type": "farm_regulatory_profile",
                    "entity_id": getattr(profile, "id", None),
                    "title": "RSPP próximo a vencer",
                    "message": (
                        f"El RSPP {getattr(profile, 'rspp_code', '')} vence en "
                        f"{days} día(s)."
                    ),
                    "due_date": profile.rspp_expires_at.isoformat(),
                    "days_remaining": days,
                    "blocking": False,
                }
            )

    if latest_ruv is not None:
        status, days = classify_expiration_alert(
            getattr(latest_ruv, "next_cycle_due_at", None),
            today=ref_day,
            warning_days=warning_days,
        )
        if status == "expired":
            alerts.append(
                {
                    "code": "RUV_EXPIRED",
                    "severity": "high",
                    "entity_type": "ruv_cycle",
                    "entity_id": getattr(latest_ruv, "id", None),
                    "title": "Ciclo RUV vencido",
                    "message": (
                        f"El próximo ciclo desde {getattr(latest_ruv, 'ruv_number', '')} "
                        f"venció hace {abs(days or 0)} día(s)."
                    ),
                    "due_date": latest_ruv.next_cycle_due_at.isoformat(),
                    "days_remaining": days,
                    "blocking": False,
                }
            )
        elif status == "expiring":
            alerts.append(
                {
                    "code": "RUV_EXPIRING",
                    "severity": "medium",
                    "entity_type": "ruv_cycle",
                    "entity_id": getattr(latest_ruv, "id", None),
                    "title": "Ciclo RUV próximo a vencer",
                    "message": (
                        f"El siguiente ciclo RUV vence en {days} día(s) "
                        f"(último registro: {getattr(latest_ruv, 'ruv_number', '')})."
                    ),
                    "due_date": latest_ruv.next_cycle_due_at.isoformat(),
                    "days_remaining": days,
                    "blocking": False,
                }
            )

    for ident in pending_identities:
        status, days = classify_expiration_alert(
            ident.get("identification_due_at"),
            today=ref_day,
            warning_days=warning_days,
        )
        if status in ("expired", "expiring"):
            is_overdue = status == "expired"
            due_val = ident["identification_due_at"]
            alerts.append(
                {
                    "code": "ANIMAL_ID_OVERDUE" if is_overdue else "ANIMAL_ID_EXPIRING",
                    "severity": "high" if is_overdue else "medium",
                    "entity_type": "animal_identity",
                    "entity_id": ident.get("animal_id"),
                    "title": (
                        "Plazo de identificación SINIGAN vencido"
                        if is_overdue
                        else "Plazo de identificación SINIGAN próximo"
                    ),
                    "message": (
                        f"El animal {ident.get('record') or ident.get('animal_id')} "
                        f"tiene plazo {'vencido hace ' + str(abs(days or 0)) if is_overdue else 'en ' + str(days)} día(s)."
                    ),
                    "due_date": due_val.isoformat(),
                    "days_remaining": days,
                    "blocking": False,
                }
            )

    for draft in draft_movements:
        alerts.append(
            {
                "code": "MOVEMENT_DRAFT_PENDING",
                "severity": "low",
                "entity_type": "animal_movement",
                "entity_id": draft.get("id"),
                "title": "Borrador GSMI pendiente de radicación",
                "message": (
                    f"El borrador de movimiento #{draft.get('id')} "
                    f"(animal {draft.get('record') or draft.get('animal_id')}) "
                    "aún no tiene número oficial radicado."
                ),
                "due_date": (
                    draft["fecha_movimiento"].isoformat()
                    if draft.get("fecha_movimiento")
                    else None
                ),
                "days_remaining": None,
                "blocking": False,
            }
        )

    return alerts


def _validate_document_belongs_to_finca(finca_id: int, doc_id: Any) -> int | None:
    if doc_id is None or doc_id == "":
        return None
    try:
        parsed_id = int(doc_id)
    except (TypeError, ValueError) as exc:
        raise RegulatoryValidationError("El ID de documento debe ser numérico.") from exc
    doc = RegulatoryDocument.query.filter_by(
        id=parsed_id, finca_id=finca_id, is_deleted=False
    ).first()
    if not doc:
        raise RegulatoryValidationError(
            "El documento adjunto no existe o no pertenece a la finca activa."
        )
    return parsed_id


def _coerce_enum(enum_cls: Any, raw_value: str, field_label: str, valid_set: frozenset[str]):
    normalized = str(raw_value or "").strip().upper()
    if normalized not in valid_set:
        raise RegulatoryValidationError(
            f"Valor inválido para '{field_label}'. Permitidos: {', '.join(sorted(valid_set))}."
        )
    if enum_cls is not None and hasattr(enum_cls, normalized):
        return getattr(enum_cls, normalized)
    return normalized


def _enum_from_column(model_cls: Any, col_name: str):
    col = getattr(model_cls.__table__.c, col_name, None)
    return getattr(col.type, "enum_class", None) if col is not None else None


def serialize_profile(profile: FarmRegulatoryProfile) -> dict[str, Any]:
    finca = getattr(profile, "finca", None)
    return {
        "id": profile.id,
        "finca_id": profile.finca_id,
        "finca_name": getattr(finca, "name", None) if finca is not None else None,
        "rspp_code": profile.rspp_code,
        "rspp_status": _enum_str(profile.rspp_status),
        "rspp_issued_at": profile.rspp_issued_at.isoformat() if profile.rspp_issued_at else None,
        "rspp_expires_at": profile.rspp_expires_at.isoformat() if profile.rspp_expires_at else None,
        "ica_office": profile.ica_office,
        "municipality_dane_code": profile.municipality_dane_code,
        "holder_name": profile.holder_name,
        "holder_document_type": profile.holder_document_type,
        "holder_document_number": profile.holder_document_number,
        "rspp_document_id": profile.rspp_document_id,
        "updated_at": profile.updated_at.isoformat() if profile.updated_at else None,
    }


def serialize_brand(brand: FarmBrand) -> dict[str, Any]:
    return {
        "id": brand.id,
        "finca_id": brand.finca_id,
        "brand_name": brand.brand_name,
        "registration_number": brand.registration_number,
        "municipality": brand.municipality,
        "department": brand.department,
        "authority_office": brand.authority_office,
        "registered_at": brand.registered_at.isoformat() if brand.registered_at else None,
        "expires_at": brand.expires_at.isoformat() if brand.expires_at else None,
        "is_active": bool(brand.is_active),
        "document_id": brand.document_id,
        "updated_at": brand.updated_at.isoformat() if brand.updated_at else None,
    }


def serialize_ruv_cycle(cycle: RuvCycle) -> dict[str, Any]:
    return {
        "id": cycle.id,
        "finca_id": cycle.finca_id,
        "ruv_number": cycle.ruv_number,
        "cycle_code": cycle.cycle_code,
        "record_type": _enum_str(cycle.record_type),
        "vaccinated_at": cycle.vaccinated_at.isoformat() if cycle.vaccinated_at else None,
        "next_cycle_due_at": cycle.next_cycle_due_at.isoformat() if cycle.next_cycle_due_at else None,
        "executing_entity": cycle.executing_entity,
        "bovine_count": cycle.bovine_count,
        "buffalo_count": cycle.buffalo_count,
        "declared_inventory_total": cycle.declared_inventory_total,
        "document_id": cycle.document_id,
        "notes": cycle.notes,
        "updated_at": cycle.updated_at.isoformat() if cycle.updated_at else None,
    }


class RegulatoryProfileService:
    """CRUD y alertas preventivas para el perfil regulatorio de una finca."""

    @staticmethod
    def get_profile(finca_id: int) -> dict[str, Any] | None:
        profile = FarmRegulatoryProfile.query.filter_by(
            finca_id=finca_id, is_deleted=False
        ).first()
        return serialize_profile(profile) if profile else None

    @staticmethod
    def upsert_profile(
        finca_id: int, payload: dict[str, Any], *, user_id: int | None = None
    ) -> dict[str, Any]:
        finca = Finca.query.get(finca_id)
        if not finca:
            raise RegulatoryNotFoundError("Finca no encontrada.")

        rspp_code = validate_rspp_code(payload.get("rspp_code"))
        dane_code = validate_dane_code(payload.get("municipality_dane_code"))
        status_enum = _enum_from_column(FarmRegulatoryProfile, "rspp_status")
        rspp_status = _coerce_enum(
            status_enum,
            payload.get("rspp_status") or "ACTIVO",
            "rspp_status",
            VALID_RSPP_STATUSES,
        )
        issued_at = parse_iso_date(payload.get("rspp_issued_at"), "rspp_issued_at")
        expires_at = parse_iso_date(payload.get("rspp_expires_at"), "rspp_expires_at")
        if issued_at and expires_at and expires_at < issued_at:
            raise RegulatoryValidationError(
                "La fecha de vencimiento del RSPP no puede ser anterior a su expedición."
            )
        doc_id = _validate_document_belongs_to_finca(
            finca_id, payload.get("rspp_document_id")
        )

        profile = FarmRegulatoryProfile.query.filter_by(finca_id=finca_id).first()
        if profile is None:
            profile = FarmRegulatoryProfile(finca_id=finca_id, created_by=user_id)
        profile.is_deleted = False
        profile.deleted_at = None
        profile.rspp_code = rspp_code
        profile.rspp_status = rspp_status
        profile.rspp_issued_at = issued_at
        profile.rspp_expires_at = expires_at
        profile.ica_office = (payload.get("ica_office") or "").strip() or None
        profile.municipality_dane_code = dane_code
        profile.holder_name = (payload.get("holder_name") or "").strip() or None
        profile.holder_document_type = (
            payload.get("holder_document_type") or ""
        ).strip() or None
        profile.holder_document_number = (
            payload.get("holder_document_number") or ""
        ).strip() or None
        profile.rspp_document_id = doc_id
        profile.updated_by = user_id

        # Sincronizar con finca.ica_registration por compatibilidad.
        finca.ica_registration = rspp_code
        db.session.add(profile)
        db.session.add(finca)
        db.session.commit()
        return serialize_profile(profile)

    @staticmethod
    def list_brands(finca_id: int, *, active_only: bool = False) -> list[dict[str, Any]]:
        query = FarmBrand.query.filter_by(finca_id=finca_id, is_deleted=False)
        if active_only:
            query = query.filter_by(is_active=True)
        brands = query.order_by(FarmBrand.created_at.desc()).all()
        return [serialize_brand(b) for b in brands]

    @staticmethod
    def create_brand(
        finca_id: int, payload: dict[str, Any], *, user_id: int | None = None
    ) -> dict[str, Any]:
        brand_name = (payload.get("brand_name") or "").strip()
        if not brand_name:
            raise RegulatoryValidationError("El nombre o descripción del hierro es requerido.")
        doc_id = _validate_document_belongs_to_finca(finca_id, payload.get("document_id"))
        brand = FarmBrand(
            finca_id=finca_id,
            brand_name=brand_name,
            registration_number=(payload.get("registration_number") or "").strip() or None,
            municipality=(payload.get("municipality") or "").strip() or None,
            department=(payload.get("department") or "").strip() or None,
            authority_office=(payload.get("authority_office") or "").strip() or None,
            registered_at=parse_iso_date(payload.get("registered_at"), "registered_at"),
            expires_at=parse_iso_date(payload.get("expires_at"), "expires_at"),
            is_active=bool(payload.get("is_active", True)),
            document_id=doc_id,
            created_by=user_id,
            updated_by=user_id,
        )
        db.session.add(brand)
        db.session.commit()
        return serialize_brand(brand)

    @staticmethod
    def update_brand(
        finca_id: int,
        brand_id: int,
        payload: dict[str, Any],
        *,
        user_id: int | None = None,
    ) -> dict[str, Any]:
        brand = FarmBrand.query.filter_by(
            id=brand_id, finca_id=finca_id, is_deleted=False
        ).first()
        if not brand:
            raise RegulatoryNotFoundError("Hierro municipal no encontrado.")
        for field_name in (
            "brand_name",
            "registration_number",
            "municipality",
            "department",
            "authority_office",
        ):
            if field_name in payload:
                val = (payload.get(field_name) or "").strip() or None
                if field_name == "brand_name" and not val:
                    raise RegulatoryValidationError(
                        "El nombre o descripción del hierro no puede quedar vacío."
                    )
                setattr(brand, field_name, val)
        if "registered_at" in payload:
            brand.registered_at = parse_iso_date(payload.get("registered_at"), "registered_at")
        if "expires_at" in payload:
            brand.expires_at = parse_iso_date(payload.get("expires_at"), "expires_at")
        if "is_active" in payload:
            brand.is_active = bool(payload.get("is_active"))
        if "document_id" in payload:
            brand.document_id = _validate_document_belongs_to_finca(
                finca_id, payload.get("document_id")
            )
        brand.updated_by = user_id
        db.session.add(brand)
        db.session.commit()
        return serialize_brand(brand)

    @staticmethod
    def list_ruv_cycles(finca_id: int) -> list[dict[str, Any]]:
        cycles = (
            RuvCycle.query.filter_by(finca_id=finca_id, is_deleted=False)
            .order_by(RuvCycle.vaccinated_at.desc(), RuvCycle.id.desc())
            .all()
        )
        return [serialize_ruv_cycle(c) for c in cycles]

    @staticmethod
    def create_ruv_cycle(
        finca_id: int, payload: dict[str, Any], *, user_id: int | None = None
    ) -> dict[str, Any]:
        ruv_number = (payload.get("ruv_number") or "").strip()
        if not ruv_number:
            raise RegulatoryValidationError("El número RUV/APNV es requerido.")
        existing = RuvCycle.query.filter_by(
            finca_id=finca_id, ruv_number=ruv_number, is_deleted=False
        ).first()
        if existing:
            raise RegulatoryConflictError(
                f"Ya existe un registro con el número RUV '{ruv_number}' en esta finca."
            )
        record_enum = _enum_from_column(RuvCycle, "record_type")
        record_type = _coerce_enum(
            record_enum,
            payload.get("record_type") or "RUV",
            "record_type",
            VALID_RUV_TYPES,
        )
        vaccinated_at = parse_iso_date(payload.get("vaccinated_at"), "vaccinated_at")
        if vaccinated_at is None:
            raise RegulatoryValidationError("La fecha de vacunación es requerida.")
        next_due = parse_iso_date(payload.get("next_cycle_due_at"), "next_cycle_due_at")
        doc_id = _validate_document_belongs_to_finca(finca_id, payload.get("document_id"))
        cycle = RuvCycle(
            finca_id=finca_id,
            ruv_number=ruv_number,
            cycle_code=(payload.get("cycle_code") or "").strip() or None,
            record_type=record_type,
            vaccinated_at=vaccinated_at,
            next_cycle_due_at=next_due,
            executing_entity=(payload.get("executing_entity") or "").strip() or None,
            bovine_count=parse_non_negative_int(payload.get("bovine_count"), "bovine_count"),
            buffalo_count=parse_non_negative_int(payload.get("buffalo_count"), "buffalo_count"),
            declared_inventory_total=parse_non_negative_int(
                payload.get("declared_inventory_total"), "declared_inventory_total"
            ),
            document_id=doc_id,
            notes=(payload.get("notes") or "").strip() or None,
            created_by=user_id,
            updated_by=user_id,
        )
        db.session.add(cycle)
        db.session.commit()
        return serialize_ruv_cycle(cycle)

    @staticmethod
    def update_ruv_cycle(
        finca_id: int,
        cycle_id: int,
        payload: dict[str, Any],
        *,
        user_id: int | None = None,
    ) -> dict[str, Any]:
        cycle = RuvCycle.query.filter_by(
            id=cycle_id, finca_id=finca_id, is_deleted=False
        ).first()
        if not cycle:
            raise RegulatoryNotFoundError("Ciclo RUV no encontrado.")
        if "ruv_number" in payload:
            new_num = (payload.get("ruv_number") or "").strip()
            if not new_num:
                raise RegulatoryValidationError("El número RUV no puede quedar vacío.")
            dup = (
                RuvCycle.query.filter_by(
                    finca_id=finca_id, ruv_number=new_num, is_deleted=False
                )
                .filter(RuvCycle.id != cycle.id)
                .first()
            )
            if dup:
                raise RegulatoryConflictError(
                    f"Ya existe otro registro con el número RUV '{new_num}'."
                )
            cycle.ruv_number = new_num
        if "record_type" in payload:
            record_enum = _enum_from_column(RuvCycle, "record_type")
            cycle.record_type = _coerce_enum(
                record_enum, payload.get("record_type"), "record_type", VALID_RUV_TYPES
            )
        for text_field in ("cycle_code", "executing_entity", "notes"):
            if text_field in payload:
                setattr(cycle, text_field, (payload.get(text_field) or "").strip() or None)
        if "vaccinated_at" in payload:
            new_vaccinated_at = parse_iso_date(
                payload.get("vaccinated_at"), "vaccinated_at"
            )
            if new_vaccinated_at is None:
                raise RegulatoryValidationError(
                    "La fecha de vacunación no puede quedar vacía."
                )
            cycle.vaccinated_at = new_vaccinated_at
        if "next_cycle_due_at" in payload:
            cycle.next_cycle_due_at = parse_iso_date(
                payload.get("next_cycle_due_at"), "next_cycle_due_at"
            )
        for count_field in ("bovine_count", "buffalo_count", "declared_inventory_total"):
            if count_field in payload:
                setattr(
                    cycle,
                    count_field,
                    parse_non_negative_int(payload.get(count_field), count_field),
                )
        if "document_id" in payload:
            cycle.document_id = _validate_document_belongs_to_finca(
                finca_id, payload.get("document_id")
            )
        cycle.updated_by = user_id
        db.session.add(cycle)
        db.session.commit()
        return serialize_ruv_cycle(cycle)

    @staticmethod
    def build_regulatory_alerts(
        finca_id: int,
        *,
        warning_days: int = DEFAULT_WARNING_DAYS,
        today: date | None = None,
    ) -> dict[str, Any]:
        """Consulta el estado regulatorio de la finca y retorna alertas no bloqueantes."""
        ref_day = today or date.today()
        profile = FarmRegulatoryProfile.query.filter_by(
            finca_id=finca_id, is_deleted=False
        ).first()
        latest_ruv = (
            RuvCycle.query.filter_by(finca_id=finca_id, is_deleted=False)
            .order_by(RuvCycle.vaccinated_at.desc(), RuvCycle.id.desc())
            .first()
        )
        identity_rows = (
            db.session.query(AnimalIdentity, Animals.record)
            .join(Animals, Animals.id == AnimalIdentity.animal_id)
            .filter(
                Animals.finca_id == finca_id,
                Animals.is_deleted.is_(False),
                Animals.status == AnimalStatus.Vivo,
                AnimalIdentity.status == AnimalIdentityStatus.PROVISIONAL,
                AnimalIdentity.identification_due_at.isnot(None),
            )
            .all()
        )
        pending_identities = [
            {
                "animal_id": ident.animal_id,
                "record": record,
                "identification_due_at": ident.identification_due_at,
            }
            for ident, record in identity_rows
        ]
        draft_rows = (
            db.session.query(AnimalMovement, Animals.record)
            .join(Animals, Animals.id == AnimalMovement.animal_id)
            .filter(
                AnimalMovement.finca_origen_id == finca_id,
                AnimalMovement.is_deleted.is_(False),
                AnimalMovement.movement_status == MovementStatus.BORRADOR,
            )
            .order_by(AnimalMovement.fecha_movimiento.asc())
            .all()
        )
        draft_movements = [
            {
                "id": mov.id,
                "animal_id": mov.animal_id,
                "record": record,
                "fecha_movimiento": mov.fecha_movimiento,
            }
            for mov, record in draft_rows
        ]
        alerts = build_regulatory_alerts_from_data(
            profile=profile,
            latest_ruv=latest_ruv,
            pending_identities=pending_identities,
            draft_movements=draft_movements,
            warning_days=warning_days,
            today=ref_day,
        )
        return {
            "reference_date": ref_day.isoformat(),
            "warning_days": warning_days,
            "total": len(alerts),
            "blocking": False,
            "alerts": alerts,
        }
