"""Pruebas unitarias e integración para servicios regulatorios (ICA / SINIGAN V6)."""

from __future__ import annotations

import hashlib
import io
from datetime import date
from types import SimpleNamespace

import pytest

from app import db
from app.models.animal_movements import AnimalMovement, MovementStatus, MovementType
from app.models.animal_transfers import AnimalIdentity, AnimalIdentityStatus
from app.models.animals import Animals, AnimalStatus, Sex
from app.models.breeds import Breeds
from app.models.finca import FarmType, Finca
from app.models.species import Species
from app.services.regulatory_document_service import (
    MAX_FILE_SIZE_BYTES,
    DocumentStorageSecurityError,
    DocumentValidationError,
    RegulatoryDocumentService,
    compute_sha256,
    resolve_private_storage_root,
    resolve_safe_storage_path,
    sanitize_original_filename,
    validate_document_upload,
)
from app.services.regulatory_profile_service import (
    RegulatoryProfileService,
    RegulatoryValidationError,
    build_regulatory_alerts_from_data,
    classify_expiration_alert,
    validate_dane_code,
    validate_rspp_code,
)
from app.services.sinigan_reconciliation_service import (
    ReconciliationForbiddenError,
    ReconciliationValidationError,
    SiniganReconciliationService,
    can_apply_reconciliation,
    can_resolve_reconciliation,
    compare_official_and_local_rows,
    normalize_header,
    normalize_official_code,
    normalize_sex,
    parse_csv_rows,
    parse_optional_date,
    parse_optional_float,
    parse_xlsx_rows,
)


# ---------------------------------------------------------------------------
# Tier 1: helpers puros (cero mocks, cero BD)
# ---------------------------------------------------------------------------


def test_rspp_validation_accepts_exact_12_digits():
    assert validate_rspp_code("050010012345") == "050010012345"
    assert validate_rspp_code(" 123456789012 ") == "123456789012"


@pytest.mark.parametrize("bad_value", ["", "12345", "05001001234A", "0500100123456", None])
def test_rspp_validation_rejects_invalid_values(bad_value):
    with pytest.raises(RegulatoryValidationError):
        validate_rspp_code(bad_value)


def test_dane_code_validation():
    assert validate_dane_code(None) is None
    assert validate_dane_code("") is None
    assert validate_dane_code("05001") == "05001"
    with pytest.raises(RegulatoryValidationError):
        validate_dane_code("0501")


def test_classify_expiration_alert_windows():
    today = date(2026, 6, 1)
    assert classify_expiration_alert(None, today=today) == (None, None)
    assert classify_expiration_alert(date(2026, 5, 31), today=today, warning_days=30) == (
        "expired",
        -1,
    )
    assert classify_expiration_alert(date(2026, 6, 15), today=today, warning_days=30) == (
        "expiring",
        14,
    )
    assert classify_expiration_alert(date(2026, 7, 1), today=today, warning_days=30) == (
        "expiring",
        30,
    )
    assert classify_expiration_alert(date(2026, 7, 2), today=today, warning_days=30) == (
        None,
        31,
    )


def test_build_regulatory_alerts_from_data_is_non_blocking():
    today = date(2026, 6, 1)
    profile = SimpleNamespace(id=1, rspp_code="050010099999", rspp_expires_at=date(2026, 6, 10))
    ruv = SimpleNamespace(id=2, ruv_number="RUV-2026-1", next_cycle_due_at=date(2026, 5, 25))
    alerts = build_regulatory_alerts_from_data(
        profile=profile,
        latest_ruv=ruv,
        pending_identities=[
            {"animal_id": 10, "record": "C-10", "identification_due_at": date(2026, 5, 30)},
            {"animal_id": 11, "record": "C-11", "identification_due_at": date(2026, 8, 1)},
        ],
        draft_movements=[
            {"id": 99, "animal_id": 12, "record": "A-12", "fecha_movimiento": date(2026, 6, 1)}
        ],
        warning_days=30,
        today=today,
    )
    codes = {a["code"] for a in alerts}
    assert codes == {
        "RSPP_EXPIRING",
        "RUV_EXPIRED",
        "ANIMAL_ID_OVERDUE",
        "MOVEMENT_DRAFT_PENDING",
    }
    assert all(a["blocking"] is False for a in alerts)


def test_document_filename_mime_size_and_sha256():
    assert sanitize_original_filename("../../etc/passwd") == "passwd"
    assert sanitize_original_filename("acta rspp 2026.pdf") == "acta_rspp_2026.pdf"
    assert sanitize_original_filename("///") == "documento"

    sample = b"%PDF-1.4 contenido"
    assert compute_sha256(sample) == hashlib.sha256(sample).hexdigest()

    safe, mime, ext = validate_document_upload("rspp.pdf", "application/pdf", len(sample))
    assert (safe, mime, ext) == ("rspp.pdf", "application/pdf", ".pdf")

    with pytest.raises(DocumentValidationError):
        validate_document_upload("script.html", "text/html", 100)
    with pytest.raises(DocumentValidationError):
        validate_document_upload("falso.exe", "application/pdf", 100)
    with pytest.raises(DocumentValidationError):
        validate_document_upload("vacio.pdf", "application/pdf", 0)
    with pytest.raises(DocumentValidationError):
        validate_document_upload("grande.pdf", "application/pdf", MAX_FILE_SIZE_BYTES + 1)


def test_storage_root_rejects_static_and_blocks_traversal(tmp_path):
    static_target = tmp_path / "static" / "uploads"
    with pytest.raises(DocumentStorageSecurityError):
        resolve_private_storage_root(str(static_target))

    private_root = resolve_private_storage_root(str(tmp_path / "vault"))
    safe_path = resolve_safe_storage_path(private_root, "1/abc.pdf")
    assert safe_path.startswith(str(tmp_path / "vault"))

    for bad_key in ("../escape.pdf", "/etc/passwd", "1/../../escape.pdf", "a\x00b"):
        with pytest.raises(DocumentStorageSecurityError):
            resolve_safe_storage_path(private_root, bad_key)


def test_reconciliation_role_guards():
    assert can_resolve_reconciliation("Capataz") is True
    assert can_resolve_reconciliation("Propietario") is True
    assert can_resolve_reconciliation("Administrador") is True
    assert can_resolve_reconciliation("Operario") is False
    assert can_resolve_reconciliation(None) is False

    assert can_apply_reconciliation("Capataz") is False
    assert can_apply_reconciliation("Operario") is False
    assert can_apply_reconciliation("Propietario") is True
    assert can_apply_reconciliation("Administrador") is True


def test_csv_parser_delimiters_aliases_and_normalizers():
    assert normalize_header("  Fecha Nacimiento! ") == "fecha_nacimiento"
    assert normalize_official_code("170-123456789012") == (True, "170123456789012")
    assert normalize_official_code("col-001-2026") == (True, "COL-001-2026")
    assert normalize_official_code("INVALIDO") == (False, "INVALIDO")
    assert normalize_sex("F") == "Hembra"
    assert normalize_sex("macho") == "Macho"
    assert parse_optional_date("15/03/2025") == "2025-03-15"
    assert parse_optional_float("325,5") == 325.5

    csv_semicolon = (
        "DIN;Sexo;Fecha Nacimiento;Raza;Peso kg\n"
        "170-000000000001;H;2024-01-10;Brahman;280,5\n"
        "170000000000002;M;10/02/2024;Angus;310\n"
    ).encode("utf-8")
    rows = parse_csv_rows(csv_semicolon)
    assert len(rows) == 2
    assert rows[0]["official_code"] == "170-000000000001"
    assert rows[1]["weight"] == "310"

    with pytest.raises(ReconciliationValidationError):
        parse_csv_rows(b"columna_a,columna_b\n1,2\n")


def test_compare_official_and_local_rows_classifies_all_states():
    parsed = [
        {"row_number": 2, "official_code": "170000000000001", "sex": "Hembra", "birth_date": "2024-01-10", "breed": "Brahman", "weight": "280"},
        {"row_number": 3, "official_code": "170000000000002", "sex": "Hembra", "birth_date": "2024-02-10", "breed": "Angus", "weight": "310"},
        {"row_number": 4, "official_code": "170000000000003", "sex": "Macho", "birth_date": "2025-01-01", "breed": "Brahman", "weight": "120"},
        {"row_number": 5, "official_code": "MALO", "sex": "Macho"},
        {"row_number": 6, "official_code": "170000000000001", "sex": "Hembra"},
    ]
    local = [
        {"id": 1, "record": "A-1", "official_code": "170000000000001", "sex": "Hembra", "birth_date": "2024-01-10", "breed": "Brahman", "weight": 280.0},
        {"id": 2, "record": "A-2", "official_code": "170000000000002", "sex": "Macho", "birth_date": "2024-02-10", "breed": "Angus", "weight": 310.0},
        {"id": 4, "record": "A-4", "official_code": "170000000000004", "sex": "Hembra", "birth_date": "2023-05-05", "breed": "Brahman", "weight": 400.0},
    ]
    items, summary = compare_official_and_local_rows(parsed, local)
    statuses = [it["match_status"] for it in items]
    assert statuses == [
        "MATCH",
        "MISMATCH",
        "ONLY_IN_SINIGAN",
        "INVALID_ROW",
        "INVALID_ROW",
        "ONLY_IN_VILLALUZ",
    ]
    assert summary["matched_count"] == 1
    assert summary["mismatch_count"] == 1
    assert summary["missing_local_count"] == 1
    assert summary["missing_official_count"] == 1
    assert "sex" in items[1]["diff_payload"]


def test_parse_xlsx_rows_roundtrip():
    openpyxl = pytest.importorskip("openpyxl")
    wb = openpyxl.Workbook()
    ws = wb.active
    ws.append(["arete_sinigan", "sexo", "peso_kg"])
    ws.append(["170000000000009", "Hembra", 295.2])
    buf = io.BytesIO()
    wb.save(buf)
    rows = parse_xlsx_rows(buf.getvalue())
    assert len(rows) == 1
    assert rows[0]["official_code"] == "170000000000009"


# ---------------------------------------------------------------------------
# Tier 2: integración real con BD aislada (multi-tenant, no VERIFIED falso)
# ---------------------------------------------------------------------------


def _seed_finca_and_breed(name: str):
    finca = Finca.create(name=name, type=FarmType.Tradicional)
    species = Species.query.filter_by(name="Bovino").first() or Species.create(name="Bovino")
    breed = Breeds.query.filter_by(name="Brahman").first() or Breeds.create(
        name="Brahman", species_id=species.id
    )
    db.session.commit()
    return finca, breed


def test_profile_syncs_rspp_and_alerts_detect_draft(db_session):
    finca, breed = _seed_finca_and_breed("Finca Reg Test")
    profile = RegulatoryProfileService.upsert_profile(
        finca.id,
        {
            "rspp_code": "050010012345",
            "rspp_status": "ACTIVO",
            "rspp_expires_at": date.today().isoformat(),
        },
    )
    assert profile["rspp_code"] == "050010012345"
    assert db.session.get(Finca, finca.id).ica_registration == "050010012345"

    animal = Animals(
        finca_id=finca.id,
        breeds_id=breed.id,
        record="V-01",
        sex=Sex.Hembra,
        birth_date=date(2024, 1, 1),
        weight=300.0,
        status=AnimalStatus.Vivo,
    )
    db.session.add(animal)
    db.session.flush()
    db.session.add(
        AnimalMovement(
            animal_id=animal.id,
            finca_origen_id=finca.id,
            tipo_movimiento=MovementType.Venta_Traslado_Externo,
            movement_status=MovementStatus.BORRADOR,
            fecha_movimiento=date.today(),
        )
    )
    db.session.commit()

    alert_res = RegulatoryProfileService.build_regulatory_alerts(finca.id, warning_days=30)
    codes = {a["code"] for a in alert_res["alerts"]}
    assert "RSPP_EXPIRING" in codes
    assert "MOVEMENT_DRAFT_PENDING" in codes


def test_document_vault_tenant_isolation(db_session, tmp_path):
    finca_a, _ = _seed_finca_and_breed("Finca A")
    finca_b, _ = _seed_finca_and_breed("Finca B")
    saved = RegulatoryDocumentService.save_document_bytes(
        finca_a.id,
        b"%PDF-1.4 demo",
        original_filename="rspp.pdf",
        mime_type="application/pdf",
        doc_type="RSPP",
        storage_root_override=str(tmp_path / "private_vault"),
    )
    assert len(saved["sha256_hash"]) == 64
    assert RegulatoryDocumentService.list_documents(finca_b.id) == []
    with pytest.raises(LookupError):
        RegulatoryDocumentService.get_document_for_download(
            finca_b.id, saved["id"], storage_root_override=str(tmp_path / "private_vault")
        )


def test_reconciliation_upload_never_mutates_and_apply_never_verifies(db_session, tmp_path):
    finca, breed = _seed_finca_and_breed("Finca Conciliacion")
    csv_bytes = (
        "arete_sinigan,sexo,fecha_nacimiento,raza,peso_kg\n"
        "170000000000777,Hembra,2024-03-01,Brahman,250\n"
    ).encode("utf-8")

    batch = SiniganReconciliationService.create_batch_from_upload(
        finca.id,
        csv_bytes,
        filename="censo.csv",
        storage_root_override=str(tmp_path / "private_vault"),
    )
    assert batch["missing_local_count"] == 1
    assert Animals.query.filter_by(finca_id=finca.id).count() == 0

    item_id = batch["items"][0]["id"]
    SiniganReconciliationService.resolve_item(
        finca.id, batch["id"], item_id, resolution="CREATE_DRAFT_ANIMAL", role="Capataz"
    )
    with pytest.raises(ReconciliationForbiddenError):
        SiniganReconciliationService.apply_batch(finca.id, batch["id"], role="Capataz")

    applied = SiniganReconciliationService.apply_batch(finca.id, batch["id"], role="Propietario")
    assert applied["created_drafts"] == 1
    ident = AnimalIdentity.query.filter_by(official_code="170000000000777").first()
    assert ident is not None
    assert ident.status == AnimalIdentityStatus.UNVERIFIED
    assert ident.verified_at is None


def test_accept_official_preserves_existing_verified_evidence(db_session, tmp_path):
    from datetime import datetime

    finca, breed = _seed_finca_and_breed("Finca Verificada")
    animal = Animals(
        finca_id=finca.id,
        breeds_id=breed.id,
        record="V-99",
        sex=Sex.Macho,
        birth_date=date(2023, 5, 1),
        weight=350.0,
        status=AnimalStatus.Vivo,
    )
    db.session.add(animal)
    db.session.flush()

    original_checked_at = datetime(2026, 1, 15, 12, 0, 0)
    db.session.add(
        AnimalIdentity(
            animal_id=animal.id,
            official_code="170000000000888",
            official_system="SINIGAN",
            status=AnimalIdentityStatus.VERIFIED,
            origin_type="LOCAL",
            verification_reference="API-OFICIAL-REF-123",
            verified_at=original_checked_at,
            last_checked_at=original_checked_at,
        )
    )
    db.session.commit()

    csv_bytes = (
        "arete_sinigan,sexo,fecha_nacimiento,raza,peso_kg\n"
        "170000000000888,Macho,2023-05-01,Brahman,380\n"
    ).encode("utf-8")
    batch = SiniganReconciliationService.create_batch_from_upload(
        finca.id,
        csv_bytes,
        filename="diff.csv",
        storage_root_override=str(tmp_path / "private_vault"),
    )
    item = next(it for it in batch["items"] if it["official_code"] == "170000000000888")
    assert item["match_status"] == "MISMATCH"
    SiniganReconciliationService.resolve_item(
        finca.id, batch["id"], item["id"], resolution="ACCEPT_OFFICIAL", role="Propietario"
    )
    applied = SiniganReconciliationService.apply_batch(
        finca.id, batch["id"], role="Propietario"
    )
    assert applied["applied_updates"] == 1
    ident = AnimalIdentity.query.filter_by(animal_id=animal.id).first()
    assert ident.status == AnimalIdentityStatus.VERIFIED
    assert ident.verification_reference == "API-OFICIAL-REF-123"
    assert ident.last_checked_at == original_checked_at
    assert db.session.get(Animals, animal.id).weight == 380.0


def test_update_ruv_cycle_rejects_empty_vaccinated_at(db_session):
    finca, _ = _seed_finca_and_breed("Finca RUV")
    cycle = RegulatoryProfileService.create_ruv_cycle(
        finca.id,
        {"ruv_number": "RUV-2026-01", "vaccinated_at": "2026-05-01"},
    )
    with pytest.raises(RegulatoryValidationError):
        RegulatoryProfileService.update_ruv_cycle(
            finca.id, cycle["id"], {"vaccinated_at": None}
        )


def test_profile_includes_finca_name(db_session):
    finca, _ = _seed_finca_and_breed("Hacienda El Roble")
    saved = RegulatoryProfileService.upsert_profile(
        finca.id,
        {"rspp_code": "050010054321", "rspp_status": "ACTIVO"},
    )
    assert saved["finca_name"] == "Hacienda El Roble"
    fetched = RegulatoryProfileService.get_profile(finca.id)
    assert fetched is not None
    assert fetched["finca_name"] == "Hacienda El Roble"


def test_read_bounded_upload_enforces_limit():
    from app.namespaces.finanzas.regulatory_registry_namespace import (
        read_bounded_upload,
    )

    exact = io.BytesIO(b"a" * 16)
    assert len(read_bounded_upload(exact, 16, "de prueba")) == 16

    oversized = io.BytesIO(b"a" * 17)
    with pytest.raises(ValueError, match="límite"):
        read_bounded_upload(oversized, 16, "de prueba")


def test_http_endpoints_reject_oversized_uploads_with_400(app, client, db_session):
    from flask_jwt_extended import create_access_token
    from app.services.sinigan_reconciliation_service import MAX_IMPORT_BYTES

    finca, _ = _seed_finca_and_breed("Finca Upload Limit")
    with app.app_context():
        token = create_access_token(
            identity="1",
            additional_claims={
                "finca_id": finca.id,
                "finca_type": "Tradicional",
                "role": "Propietario",
            },
        )
    headers = {"Authorization": f"Bearer {token}"}

    doc_resp = client.post(
        "/api/v1/regulatory/documents",
        data={
            "doc_type": "RSPP",
            "file": (io.BytesIO(b"x" * (MAX_FILE_SIZE_BYTES + 1)), "grande.pdf", "application/pdf"),
        },
        content_type="multipart/form-data",
        headers=headers,
    )
    assert doc_resp.status_code == 400
    assert doc_resp.get_json()["success"] is False

    recon_resp = client.post(
        "/api/v1/regulatory/reconciliation/batches",
        data={
            "file": (io.BytesIO(b"a" * (MAX_IMPORT_BYTES + 1)), "censo.csv", "text/csv"),
        },
        content_type="multipart/form-data",
        headers=headers,
    )
    assert recon_resp.status_code == 400
    assert recon_resp.get_json()["success"] is False
