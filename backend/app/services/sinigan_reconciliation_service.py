"""Servicio de conciliación asistida entre VillaLuz y exportaciones SINIGAN V6.

Reglas de seguridad e integridad:
- Subir un archivo CSV/XLSX nunca modifica ``animals``, ``animal_identities`` ni
  ``sinigan_registrations``.
- ``Capataz``, ``Propietario`` y ``Administrador`` pueden revisar y marcar
  resoluciones por fila.
- Solo ``Propietario`` y ``Administrador`` pueden ejecutar ``apply_batch``.
- Ninguna hoja de cálculo cambia ``AnimalIdentity.status`` a ``VERIFIED``.
"""

from __future__ import annotations

import csv
import io
import re
import unicodedata
from datetime import UTC, date, datetime
from typing import Any

from app import db
from app.models.animal_transfers import AnimalIdentity, AnimalIdentityStatus
from app.models.animals import Animals, AnimalStatus, Sex
from app.models.breeds import Breeds
from app.models.regulatory import SiniganReconciliationBatch, SiniganReconciliationItem
from app.models.sinigan_registrations import SiniganRegistrations
from app.services.regulatory_document_service import RegulatoryDocumentService

MAX_IMPORT_BYTES = 5 * 1024 * 1024  # 5 MB
MAX_IMPORT_ROWS = 5000

REVIEW_ROLES = frozenset({"Capataz", "Propietario", "Administrador"})
APPLY_ROLES = frozenset({"Propietario", "Administrador"})

VALID_RESOLUTIONS = frozenset(
    {"PENDING", "ACCEPT_OFFICIAL", "KEEP_LOCAL", "CREATE_DRAFT_ANIMAL", "IGNORE"}
)

HEADER_ALIASES: dict[str, tuple[str, ...]] = {
    "official_code": (
        "arete_sinigan",
        "arete_sinigan_din",
        "din",
        "official_code",
        "codigo_oficial",
        "numero_din",
        "chapeta",
        "id_oficial",
        "identificacion_oficial",
    ),
    "local_record": (
        "numero_arete",
        "numero_arete_interno",
        "record",
        "arete_interno",
        "id_local",
    ),
    "sex": ("sexo", "sex", "genero"),
    "birth_date": ("fecha_nacimiento", "birth_date", "nacimiento", "f_nacimiento"),
    "breed": ("raza", "breed"),
    "weight": ("peso", "peso_kg", "weight", "weight_kg"),
}

_RE_DIN = re.compile(r"^170\d{12}$")
_RE_DIN_HYPHEN = re.compile(r"^170-(\d{12})$")
_RE_COL = re.compile(r"^COL-\d{3,4}-\d{4}$", re.IGNORECASE)
_RE_COL_NUM = re.compile(r"^COL-\d{6,10}$", re.IGNORECASE)


class ReconciliationValidationError(ValueError):
    """Error de formato o regla al importar o resolver una conciliación."""


class ReconciliationNotFoundError(LookupError):
    """Lote o fila de conciliación inexistente o fuera de la finca."""


class ReconciliationForbiddenError(PermissionError):
    """El rol del usuario no tiene autorización para esta acción."""


def can_resolve_reconciliation(role: str | None) -> bool:
    """Indica si el rol puede marcar resoluciones por fila."""
    return (role or "").strip() in REVIEW_ROLES


def can_apply_reconciliation(role: str | None) -> bool:
    """Indica si el rol puede aplicar cambios confirmados del lote."""
    return (role or "").strip() in APPLY_ROLES


def normalize_header(raw: Any) -> str:
    """Normaliza encabezados eliminando tildes, espacios y símbolos."""
    text = unicodedata.normalize("NFKD", str(raw or ""))
    text = "".join(ch for ch in text if not unicodedata.combining(ch))
    text = re.sub(r"[^a-zA-Z0-9]+", "_", text.strip().lower()).strip("_")
    return text


def _map_headers(raw_headers: list[Any]) -> dict[int, str]:
    reverse_aliases = {
        alias: canonical
        for canonical, aliases in HEADER_ALIASES.items()
        for alias in aliases
    }
    mapping: dict[int, str] = {}
    for idx, header in enumerate(raw_headers):
        norm = normalize_header(header)
        canonical = reverse_aliases.get(norm)
        if canonical and canonical not in mapping.values():
            mapping[idx] = canonical
    return mapping


def normalize_official_code(raw: Any) -> tuple[bool, str]:
    """Valida y normaliza un código oficial SINIGAN/DIN."""
    clean = str(raw or "").strip().upper()
    if not clean:
        return False, ""
    match_h = _RE_DIN_HYPHEN.match(clean)
    if match_h:
        clean = f"170{match_h.group(1)}"
    if _RE_DIN.match(clean) or _RE_COL.match(clean) or _RE_COL_NUM.match(clean):
        return True, clean
    return False, clean


def normalize_sex(raw: Any) -> str | None:
    """Normaliza el sexo a ``Hembra`` o ``Macho`` cuando está presente."""
    token = normalize_header(raw)
    if not token:
        return None
    if token in {"hembra", "h", "female", "f"}:
        return "Hembra"
    if token in {"macho", "m", "male"}:
        return "Macho"
    return str(raw).strip()


def parse_optional_date(raw: Any) -> str | None:
    """Normaliza una fecha opcional a ISO ``YYYY-MM-DD``."""
    if raw is None or str(raw).strip() == "":
        return None
    if isinstance(raw, datetime):
        return raw.date().isoformat()
    if isinstance(raw, date):
        return raw.isoformat()
    text = str(raw).strip()
    for fmt in ("%Y-%m-%d", "%d/%m/%Y", "%d-%m-%Y"):
        try:
            return datetime.strptime(text[:10], fmt).date().isoformat()
        except ValueError:
            continue
    return text


def parse_optional_float(raw: Any) -> float | None:
    """Convierte un peso numérico opcional aceptando coma decimal."""
    if raw is None or str(raw).strip() == "":
        return None
    cleaned = str(raw).strip().replace(",", ".")
    try:
        return round(float(cleaned), 2)
    except ValueError:
        return None


def _detect_delimiter(sample: str) -> str:
    first_line = sample.splitlines()[0] if sample else ""
    return ";" if first_line.count(";") > first_line.count(",") else ","


def _rows_from_matrix(matrix: list[list[Any]]) -> list[dict[str, Any]]:
    if not matrix:
        raise ReconciliationValidationError("El archivo no contiene filas.")
    header_map = _map_headers(matrix[0])
    if "official_code" not in header_map.values():
        raise ReconciliationValidationError(
            "El archivo no incluye una columna de código oficial (ej. arete_sinigan, din u official_code)."
        )
    data_rows = matrix[1:]
    if len(data_rows) > MAX_IMPORT_ROWS:
        raise ReconciliationValidationError(
            f"El archivo supera el límite de {MAX_IMPORT_ROWS} filas por lote."
        )
    parsed: list[dict[str, Any]] = []
    for offset, row in enumerate(data_rows, start=2):
        if not any(cell is not None and str(cell).strip() != "" for cell in row):
            continue
        item: dict[str, Any] = {"row_number": offset}
        for idx, canonical in header_map.items():
            item[canonical] = row[idx] if idx < len(row) else None
        parsed.append(item)
    return parsed


def parse_csv_rows(raw_bytes: bytes) -> list[dict[str, Any]]:
    """Parsea CSV UTF-8 con delimitador ``,`` o ``;`` y mapeo flexible de encabezados."""
    if len(raw_bytes) > MAX_IMPORT_BYTES:
        raise ReconciliationValidationError("El archivo CSV supera el máximo de 5 MB.")
    if not raw_bytes:
        raise ReconciliationValidationError("El archivo CSV está vacío.")
    try:
        text = raw_bytes.decode("utf-8-sig")
    except UnicodeDecodeError as exc:
        raise ReconciliationValidationError(
            "El archivo CSV debe estar codificado en UTF-8."
        ) from exc
    delimiter = _detect_delimiter(text)
    reader = csv.reader(io.StringIO(text), delimiter=delimiter)
    return _rows_from_matrix([row for row in reader])


def parse_xlsx_rows(raw_bytes: bytes) -> list[dict[str, Any]]:
    """Parsea XLSX usando ``openpyxl``; responde error claro si no está disponible."""
    if len(raw_bytes) > MAX_IMPORT_BYTES:
        raise ReconciliationValidationError("El archivo XLSX supera el máximo de 5 MB.")
    if not raw_bytes:
        raise ReconciliationValidationError("El archivo XLSX está vacío.")
    try:
        import openpyxl  # noqa: PLC0415
    except ImportError as exc:
        raise ReconciliationValidationError(
            "El soporte para archivos XLSX no está disponible en este entorno. Exporta el archivo en formato CSV."
        ) from exc
    try:
        workbook = openpyxl.load_workbook(
            io.BytesIO(raw_bytes), read_only=True, data_only=True
        )
        sheet = workbook.active
        matrix = [list(row) for row in sheet.iter_rows(values_only=True)]
        workbook.close()
    except Exception as exc:
        raise ReconciliationValidationError(
            f"No fue posible leer el archivo XLSX: {exc}"
        ) from exc
    return _rows_from_matrix(matrix)


def compare_official_and_local_rows(
    parsed_rows: list[dict[str, Any]],
    local_animals: list[dict[str, Any]],
) -> tuple[list[dict[str, Any]], dict[str, int]]:
    """Motor puro de diferencias entre censo oficial SINIGAN y animales locales."""
    local_by_code: dict[str, dict[str, Any]] = {}
    for animal in local_animals:
        for key in ("official_code", "arete_sinigan", "lf_tag_code"):
            code = str(animal.get(key) or "").strip().upper()
            if code:
                local_by_code[code] = animal

    matched_animal_ids: set[Any] = set()
    seen_codes: set[str] = set()
    items: list[dict[str, Any]] = []
    summary = {
        "total_rows": len(parsed_rows),
        "matched_count": 0,
        "mismatch_count": 0,
        "missing_local_count": 0,
        "missing_official_count": 0,
    }

    for row in parsed_rows:
        row_num = int(row.get("row_number", 0))
        valid_code, code = normalize_official_code(row.get("official_code"))
        norm_payload = {
            "official_code": code or None,
            "local_record": str(row.get("local_record") or "").strip() or None,
            "sex": normalize_sex(row.get("sex")),
            "birth_date": parse_optional_date(row.get("birth_date")),
            "breed": str(row.get("breed") or "").strip() or None,
            "weight": parse_optional_float(row.get("weight")),
        }

        if not valid_code:
            items.append(
                {
                    "row_number": row_num,
                    "official_code": code or None,
                    "animal_id": None,
                    "match_status": "INVALID_ROW",
                    "raw_payload": norm_payload,
                    "diff_payload": {"error": "Código oficial vacío o con formato inválido."},
                }
            )
            continue

        if code in seen_codes:
            items.append(
                {
                    "row_number": row_num,
                    "official_code": code,
                    "animal_id": None,
                    "match_status": "INVALID_ROW",
                    "raw_payload": norm_payload,
                    "diff_payload": {"error": "Código oficial duplicado en el archivo."},
                }
            )
            continue
        seen_codes.add(code)

        local = local_by_code.get(code)
        if not local:
            summary["missing_local_count"] += 1
            items.append(
                {
                    "row_number": row_num,
                    "official_code": code,
                    "animal_id": None,
                    "match_status": "ONLY_IN_SINIGAN",
                    "raw_payload": norm_payload,
                    "diff_payload": {},
                }
            )
            continue

        matched_animal_ids.add(local.get("id"))
        diff: dict[str, dict[str, Any]] = {}
        for field_name in ("sex", "birth_date", "breed"):
            off_val = norm_payload.get(field_name)
            loc_val = local.get(field_name)
            if off_val and str(off_val).strip().casefold() != str(loc_val or "").strip().casefold():
                diff[field_name] = {"local": loc_val, "official": off_val}
        off_weight = norm_payload.get("weight")
        loc_weight = local.get("weight")
        if off_weight is not None and loc_weight is not None:
            if abs(float(off_weight) - float(loc_weight)) > 0.5:
                diff["weight"] = {"local": float(loc_weight), "official": float(off_weight)}

        if diff:
            summary["mismatch_count"] += 1
            match_status = "MISMATCH"
        else:
            summary["matched_count"] += 1
            match_status = "MATCH"

        items.append(
            {
                "row_number": row_num,
                "official_code": code,
                "animal_id": local.get("id"),
                "match_status": match_status,
                "raw_payload": norm_payload,
                "diff_payload": diff,
            }
        )

    for animal in local_animals:
        if animal.get("id") in matched_animal_ids:
            continue
        local_code = (
            animal.get("official_code")
            or animal.get("arete_sinigan")
            or animal.get("lf_tag_code")
        )
        summary["missing_official_count"] += 1
        items.append(
            {
                "row_number": 0,
                "official_code": local_code,
                "animal_id": animal.get("id"),
                "match_status": "ONLY_IN_VILLALUZ",
                "raw_payload": {
                    "local_record": animal.get("record"),
                    "sex": animal.get("sex"),
                    "birth_date": animal.get("birth_date"),
                    "breed": animal.get("breed"),
                },
                "diff_payload": {},
            }
        )

    return items, summary


def _enum_str(value: Any) -> str:
    return str(getattr(value, "value", value) or "").strip()


def _enum_from_column(model_cls: Any, col_name: str, value: str):
    col = getattr(model_cls.__table__.c, col_name, None)
    enum_cls = getattr(col.type, "enum_class", None) if col is not None else None
    if enum_cls is not None and hasattr(enum_cls, value):
        return getattr(enum_cls, value)
    return value


def serialize_item(item: SiniganReconciliationItem) -> dict[str, Any]:
    return {
        "id": item.id,
        "batch_id": item.batch_id,
        "row_number": item.row_number,
        "official_code": item.official_code,
        "animal_id": item.animal_id,
        "match_status": _enum_str(item.match_status),
        "raw_payload": item.raw_payload or {},
        "diff_payload": item.diff_payload or {},
        "resolution": _enum_str(item.resolution),
        "resolved_by": item.resolved_by,
        "resolved_at": item.resolved_at.isoformat() if item.resolved_at else None,
    }


def serialize_batch(batch: SiniganReconciliationBatch, *, include_items: bool = False) -> dict[str, Any]:
    data = {
        "id": batch.id,
        "finca_id": batch.finca_id,
        "source_document_id": batch.source_document_id,
        "source_format": _enum_str(batch.source_format),
        "status": _enum_str(batch.status),
        "total_rows": batch.total_rows,
        "matched_count": batch.matched_count,
        "mismatch_count": batch.mismatch_count,
        "missing_local_count": batch.missing_local_count,
        "missing_official_count": batch.missing_official_count,
        "uploaded_by": batch.uploaded_by,
        "applied_by": batch.applied_by,
        "applied_at": batch.applied_at.isoformat() if batch.applied_at else None,
        "created_at": batch.created_at.isoformat() if batch.created_at else None,
    }
    if include_items:
        items = (
            SiniganReconciliationItem.query.filter_by(batch_id=batch.id)
            .order_by(SiniganReconciliationItem.row_number.asc(), SiniganReconciliationItem.id.asc())
            .all()
        )
        data["items"] = [serialize_item(it) for it in items]
    return data


def _load_local_animals_snapshot(finca_id: int) -> list[dict[str, Any]]:
    animals = Animals.query.filter_by(
        finca_id=finca_id, is_deleted=False, status=AnimalStatus.Vivo
    ).all()
    if not animals:
        return []
    animal_ids = [a.id for a in animals]
    identities = {
        i.animal_id: i
        for i in AnimalIdentity.query.filter(AnimalIdentity.animal_id.in_(animal_ids)).all()
    }
    sinigans = {
        s.animal_id: s
        for s in SiniganRegistrations.query.filter(SiniganRegistrations.animal_id.in_(animal_ids)).all()
    }
    snapshot: list[dict[str, Any]] = []
    for animal in animals:
        ident = identities.get(animal.id)
        sinigan = sinigans.get(animal.id)
        snapshot.append(
            {
                "id": animal.id,
                "record": animal.record,
                "official_code": ident.official_code if ident else None,
                "arete_sinigan": sinigan.arete_sinigan if sinigan else None,
                "lf_tag_code": animal.lf_tag_code,
                "sex": animal.sex.value if animal.sex else None,
                "birth_date": animal.birth_date.isoformat() if animal.birth_date else None,
                "breed": animal.breed.name if animal.breed else None,
                "weight": float(animal.weight) if animal.weight is not None else None,
            }
        )
    return snapshot


class SiniganReconciliationService:
    """Flujo de carga, revisión y aplicación controlada de lotes SINIGAN."""

    @staticmethod
    def create_batch_from_upload(
        finca_id: int,
        raw_bytes: bytes,
        *,
        filename: str,
        user_id: int | None = None,
        storage_root_override: str | None = None,
    ) -> dict[str, Any]:
        """Parsea el archivo, calcula el *diff* y guarda staging sin tocar animales."""
        lower_name = (filename or "").lower()
        if lower_name.endswith(".xlsx"):
            source_format = "XLSX"
            mime_type = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            parsed_rows = parse_xlsx_rows(raw_bytes)
        elif lower_name.endswith(".csv"):
            source_format = "CSV"
            mime_type = "text/csv"
            parsed_rows = parse_csv_rows(raw_bytes)
        else:
            raise ReconciliationValidationError(
                "Formato no soportado. Carga un archivo .csv o .xlsx."
            )

        local_snapshot = _load_local_animals_snapshot(finca_id)
        diff_items, summary = compare_official_and_local_rows(parsed_rows, local_snapshot)

        doc_meta = RegulatoryDocumentService.save_document_bytes(
            finca_id,
            raw_bytes,
            original_filename=filename,
            mime_type=mime_type,
            doc_type="CONCILIACION_SINIGAN",
            uploaded_by=user_id,
            allow_internal_tabular=True,
            storage_root_override=storage_root_override,
        )

        batch = SiniganReconciliationBatch(
            finca_id=finca_id,
            source_document_id=doc_meta["id"],
            source_format=_enum_from_column(
                SiniganReconciliationBatch, "source_format", source_format
            ),
            status=_enum_from_column(SiniganReconciliationBatch, "status", "PARSED"),
            total_rows=summary["total_rows"],
            matched_count=summary["matched_count"],
            mismatch_count=summary["mismatch_count"],
            missing_local_count=summary["missing_local_count"],
            missing_official_count=summary["missing_official_count"],
            uploaded_by=user_id,
            created_by=user_id,
            updated_by=user_id,
        )
        db.session.add(batch)
        db.session.flush()

        for entry in diff_items:
            db.session.add(
                SiniganReconciliationItem(
                    batch_id=batch.id,
                    row_number=entry["row_number"],
                    official_code=entry["official_code"],
                    animal_id=entry["animal_id"],
                    match_status=_enum_from_column(
                        SiniganReconciliationItem, "match_status", entry["match_status"]
                    ),
                    raw_payload=entry["raw_payload"],
                    diff_payload=entry["diff_payload"],
                    resolution=_enum_from_column(
                        SiniganReconciliationItem, "resolution", "PENDING"
                    ),
                )
            )
        db.session.commit()
        return serialize_batch(batch, include_items=True)

    @staticmethod
    def list_batches(finca_id: int) -> list[dict[str, Any]]:
        batches = (
            SiniganReconciliationBatch.query.filter_by(finca_id=finca_id, is_deleted=False)
            .order_by(SiniganReconciliationBatch.created_at.desc())
            .all()
        )
        return [serialize_batch(b) for b in batches]

    @staticmethod
    def get_batch_detail(finca_id: int, batch_id: int) -> dict[str, Any]:
        batch = SiniganReconciliationBatch.query.filter_by(
            id=batch_id, finca_id=finca_id, is_deleted=False
        ).first()
        if not batch:
            raise ReconciliationNotFoundError("Lote de conciliación no encontrado.")
        return serialize_batch(batch, include_items=True)

    @staticmethod
    def resolve_item(
        finca_id: int,
        batch_id: int,
        item_id: int,
        *,
        resolution: str,
        user_id: int | None = None,
        role: str | None = None,
    ) -> dict[str, Any]:
        if not can_resolve_reconciliation(role):
            raise ReconciliationForbiddenError(
                "No tienes permiso para resolver filas de conciliación."
            )
        batch = SiniganReconciliationBatch.query.filter_by(
            id=batch_id, finca_id=finca_id, is_deleted=False
        ).first()
        if not batch:
            raise ReconciliationNotFoundError("Lote de conciliación no encontrado.")
        if _enum_str(batch.status) in {"APPLIED", "CANCELLED"}:
            raise ReconciliationValidationError(
                "No se pueden modificar filas de un lote ya aplicado o cancelado."
            )
        item = SiniganReconciliationItem.query.filter_by(
            id=item_id, batch_id=batch.id
        ).first()
        if not item:
            raise ReconciliationNotFoundError("Fila de conciliación no encontrada.")

        norm_res = str(resolution or "").strip().upper()
        if norm_res not in VALID_RESOLUTIONS:
            raise ReconciliationValidationError(
                f"Resolución inválida. Permitidas: {', '.join(sorted(VALID_RESOLUTIONS))}."
            )
        match_status = _enum_str(item.match_status)
        if norm_res == "CREATE_DRAFT_ANIMAL" and match_status != "ONLY_IN_SINIGAN":
            raise ReconciliationValidationError(
                "CREATE_DRAFT_ANIMAL solo aplica a filas con estado ONLY_IN_SINIGAN."
            )
        if norm_res == "ACCEPT_OFFICIAL" and match_status != "MISMATCH":
            raise ReconciliationValidationError(
                "ACCEPT_OFFICIAL solo aplica a filas con estado MISMATCH."
            )

        item.resolution = _enum_from_column(
            SiniganReconciliationItem, "resolution", norm_res
        )
        item.resolved_by = user_id
        item.resolved_at = datetime.now(UTC)
        if _enum_str(batch.status) == "PARSED":
            batch.status = _enum_from_column(
                SiniganReconciliationBatch, "status", "REVIEWING"
            )
            batch.updated_by = user_id
        db.session.add(item)
        db.session.add(batch)
        db.session.commit()
        return serialize_item(item)

    @staticmethod
    def apply_batch(
        finca_id: int,
        batch_id: int,
        *,
        user_id: int | None = None,
        role: str | None = None,
    ) -> dict[str, Any]:
        """Aplica cambios confirmados por Propietario/Administrador sin marcar VERIFIED."""
        if not can_apply_reconciliation(role):
            raise ReconciliationForbiddenError(
                "Solo Propietario o Administrador pueden aplicar un lote de conciliación."
            )
        batch = SiniganReconciliationBatch.query.filter_by(
            id=batch_id, finca_id=finca_id, is_deleted=False
        ).first()
        if not batch:
            raise ReconciliationNotFoundError("Lote de conciliación no encontrado.")
        if _enum_str(batch.status) in {"APPLIED", "CANCELLED"}:
            raise ReconciliationValidationError("El lote ya fue aplicado o cancelado.")

        items = SiniganReconciliationItem.query.filter_by(batch_id=batch.id).all()
        now_utc = datetime.now(UTC)
        applied_updates = 0
        created_drafts = 0

        for item in items:
            res = _enum_str(item.resolution)
            raw = item.raw_payload or {}
            if res == "ACCEPT_OFFICIAL" and item.animal_id:
                animal = Animals.query.filter_by(
                    id=item.animal_id, finca_id=finca_id, is_deleted=False
                ).first()
                if not animal:
                    continue
                if raw.get("sex") in {"Hembra", "Macho"}:
                    animal.sex = Sex(raw["sex"])
                if raw.get("birth_date"):
                    try:
                        animal.birth_date = date.fromisoformat(str(raw["birth_date"])[:10])
                    except ValueError:
                        pass
                if raw.get("weight") is not None:
                    animal.weight = float(raw["weight"])
                if raw.get("breed"):
                    breed = Breeds.query.filter(
                        db.func.lower(Breeds.name) == str(raw["breed"]).strip().lower()
                    ).first()
                    if breed:
                        animal.breeds_id = breed.id
                ident = AnimalIdentity.query.filter_by(animal_id=animal.id).first()
                if ident:
                    # Nunca marcar VERIFIED ni pisar la evidencia oficial de un registro ya verificado.
                    if ident.status != AnimalIdentityStatus.VERIFIED:
                        ident.status = AnimalIdentityStatus.UNVERIFIED
                        ident.verification_reference = (
                            f"Conciliación SINIGAN lote #{batch.id} (sin verificar API oficial)"
                        )
                        ident.last_checked_at = now_utc
                        db.session.add(ident)
                db.session.add(animal)
                applied_updates += 1

            elif res == "CREATE_DRAFT_ANIMAL" and item.official_code:
                existing_id = AnimalIdentity.query.filter_by(
                    official_code=item.official_code
                ).first()
                existing_sin = SiniganRegistrations.query.filter_by(
                    arete_sinigan=item.official_code
                ).first()
                if existing_id or existing_sin:
                    continue
                breed = None
                if raw.get("breed"):
                    breed = Breeds.query.filter(
                        db.func.lower(Breeds.name) == str(raw["breed"]).strip().lower()
                    ).first()
                if not breed:
                    breed = Breeds.query.first()
                if not breed:
                    raise ReconciliationValidationError(
                        "No hay razas configuradas para crear el animal borrador."
                    )
                birth_val = date.today()
                if raw.get("birth_date"):
                    try:
                        birth_val = date.fromisoformat(str(raw["birth_date"])[:10])
                    except ValueError:
                        pass
                animal = Animals(
                    finca_id=finca_id,
                    breeds_id=breed.id,
                    record=raw.get("local_record") or f"BORR-{item.official_code}",
                    sex=Sex(raw["sex"]) if raw.get("sex") in {"Hembra", "Macho"} else Sex.Hembra,
                    birth_date=birth_val,
                    weight=float(raw["weight"]) if raw.get("weight") is not None else 0.0,
                    status=AnimalStatus.Vivo,
                    created_by=user_id,
                    updated_by=user_id,
                )
                db.session.add(animal)
                db.session.flush()
                db.session.add(
                    AnimalIdentity(
                        animal_id=animal.id,
                        official_code=item.official_code,
                        official_system="SINIGAN",
                        status=AnimalIdentityStatus.UNVERIFIED,
                        origin_type="SINIGAN_IMPORT",
                        last_checked_at=now_utc,
                        verification_reference=(
                            f"Importación SINIGAN lote #{batch.id} (sin verificar API oficial)"
                        ),
                    )
                )
                db.session.add(
                    SiniganRegistrations(
                        finca_id=finca_id,
                        animal_id=animal.id,
                        arete_sinigan=item.official_code,
                        fecha_registro=date.today(),
                        notes=f"Alta borrador desde conciliación lote #{batch.id}",
                    )
                )
                item.animal_id = animal.id
                db.session.add(item)
                created_drafts += 1

        batch.status = _enum_from_column(SiniganReconciliationBatch, "status", "APPLIED")
        batch.applied_by = user_id
        batch.applied_at = now_utc
        batch.updated_by = user_id
        db.session.add(batch)
        db.session.commit()

        result = serialize_batch(batch, include_items=True)
        result["applied_updates"] = applied_updates
        result["created_drafts"] = created_drafts
        return result
