"""Pruebas unitarias y de integración para reportes SINIGAN V6 y borradores GSMI."""

import builtins
import csv
from datetime import date, timedelta
from io import BytesIO, StringIO

import openpyxl
import pytest
from flask_jwt_extended import create_access_token

from app import db
from app.models import (
    Animal,
    AnimalFields,
    AnimalIdentity,
    AnimalIdentityStatus,
    AnimalMovement,
    Breed,
    FarmBrand,
    FarmRegulatoryProfile,
    FarmType,
    Fields,
    Finca,
    LivestockSummary,
    MovementStatus,
    MovementType,
    RegulatoryDocument,
    RegulatoryDocumentType,
    Role,
    RsppStatus,
    RuvCycle,
    RuvRecordType,
    Species,
    Transaction,
    Treatments,
    User,
    UserFinca,
)
from app.models.animals import AnimalStatus, Sex
from app.models.user import ApprovalStatus
from app.services.regulatory_reports_service import (
    SINIGAN_V6_INVENTORY_HEADERS,
    SINIGAN_V6_MOVEMENTS_HEADERS,
    build_xlsx_bytes,
    classify_official_code_type,
)

XLSX_MIME = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"


def _make_auth_headers(user, finca):
    """Genera encabezados JWT válidos para un usuario y finca determinados."""
    role_val = user.role.value if hasattr(user.role, "value") else str(user.role)
    finca_type_val = finca.type.value if hasattr(finca.type, "value") else str(finca.type)
    token = create_access_token(
        identity=str(user.id),
        additional_claims={
            "role": role_val,
            "finca_id": finca.id,
            "finca_type": finca_type_val,
        },
    )
    return {"Authorization": f"Bearer {token}"}


def _seed_two_farms():
    """Crea dos fincas tradicionales aisladas con usuarios propietarios, especie y raza."""
    finca_a = Finca.create(
        name="Finca La Esperanza",
        type=FarmType.Tradicional,
        municipality="Moniquirá",
        department="Boyacá",
        ica_registration="154690000111",
        is_active=True,
    )
    finca_b = Finca.create(
        name="Finca El Porvenir",
        type=FarmType.Tradicional,
        municipality="Tunja",
        department="Boyacá",
        ica_registration="150010000222",
        is_active=True,
    )
    user_a = User.create(
        identification=101010101,
        fullname="Propietario A",
        email="propietario_a@sinigan.test",
        phone="3001001001",
        password="TestPass123!",
        role=Role.Propietario,
        status=True,
        finca_id=finca_a.id,
        approval_status=ApprovalStatus.Approved,
    )
    user_b = User.create(
        identification=202020202,
        fullname="Propietario B",
        email="propietario_b@sinigan.test",
        phone="3002002002",
        password="TestPass123!",
        role=Role.Propietario,
        status=True,
        finca_id=finca_b.id,
        approval_status=ApprovalStatus.Approved,
    )
    UserFinca.assign(user_id=user_a.id, finca_id=finca_a.id, role="Propietario", is_active=True, is_primary=True)
    UserFinca.assign(user_id=user_b.id, finca_id=finca_b.id, role="Propietario", is_active=True, is_primary=True)

    species = Species.create(name="Bovino")
    breed = Breed.create(name="Brahman", species_id=species.id)
    db.session.commit()
    return finca_a, finca_b, user_a, user_b, breed


def _seed_regulatory_pack(finca, user):
    """Carga perfil RSPP, marca de hierro y ciclo RUV para la finca."""
    profile = FarmRegulatoryProfile(
        finca_id=finca.id,
        rspp_code="154690001234",
        rspp_status=RsppStatus.ACTIVO,
        ica_office="ICA Moniquirá",
    )
    brand = FarmBrand(
        finca_id=finca.id,
        brand_name="Hierro JM",
        registration_number="HM-2026-045",
        municipality="Moniquirá",
        department="Boyacá",
        is_active=True,
    )
    ruv = RuvCycle(
        finca_id=finca.id,
        ruv_number="RUV-2026-C1-999",
        cycle_code="2026-C1",
        record_type=RuvRecordType.RUV,
        vaccinated_at=date(2026, 5, 10),
        next_cycle_due_at=date(2026, 11, 10),
    )
    doc = RegulatoryDocument(
        finca_id=finca.id,
        doc_type=RegulatoryDocumentType.BONO_VENTA,
        original_filename="bono.pdf",
        storage_key=f"finca_{finca.id}/bono_test.pdf",
        mime_type="application/pdf",
        size_bytes=1024,
        sha256_hash="a" * 64,
        uploaded_by=user.id,
    )
    db.session.add_all([profile, brand, ruv, doc])
    db.session.commit()
    return profile, brand, ruv, doc


# =============================================================================
# Tier 1: Pruebas puras sin mocks ni BD
# =============================================================================


@pytest.mark.unit
def test_classify_official_code_type_variants():
    assert classify_official_code_type("", "PROVISIONAL") == "PROVISIONAL"
    assert classify_official_code_type("170000123456789", "PROVISIONAL") == "PROVISIONAL"
    assert classify_official_code_type("170000123456789", "UNVERIFIED") == "DIN_ISO_11784"
    assert classify_official_code_type("170-000123456789", "UNVERIFIED") == "DIN_ISO_11784"
    assert classify_official_code_type("COL-001-2026", "UNVERIFIED") == "VISUAL_COL"


@pytest.mark.unit
def test_sinigan_v6_headers_match_contract():
    expected_inv = [
        "rspp_predio",
        "marca_hierro_registro",
        "ruv_vigente",
        "id_animal_local",
        "numero_arete_interno",
        "arete_sinigan_din",
        "tipo_codigo",
        "estado_verificacion_local",
        "codigo_rfid_lf",
        "especie",
        "raza",
        "sexo",
        "fecha_nacimiento",
        "edad_meses",
        "peso_kg",
        "estado_animal",
        "potrero_ubicacion",
        "fecha_ingreso",
        "alerta_retiro_sanitario",
    ]
    expected_mov = [
        "rspp_origen",
        "rspp_destino",
        "predio_destino",
        "fecha_movimiento",
        "tipo_movimiento",
        "estado_movimiento",
        "arete_sinigan_din",
        "numero_arete_interno",
        "numero_gsmi",
        "numero_bono_venta",
        "fecha_bono_venta",
        "ruv_vigente",
        "comprador_nombre",
        "comprador_documento",
        "placa_vehiculo",
        "conductor_nombre",
        "conductor_documento",
        "precinto_seguridad",
        "observaciones",
    ]
    assert SINIGAN_V6_INVENTORY_HEADERS == expected_inv
    assert SINIGAN_V6_MOVEMENTS_HEADERS == expected_mov


@pytest.mark.unit
def test_build_xlsx_bytes_generates_valid_workbook():
    rows = [{"rspp_predio": "154690001234", "numero_arete_interno": "VL-001"}]
    headers = ["rspp_predio", "numero_arete_interno"]
    content, err = build_xlsx_bytes(rows, headers, sheet_name="Inventario")
    assert err is None
    assert content is not None

    wb = openpyxl.load_workbook(BytesIO(content))
    ws = wb["Inventario"]
    values = list(ws.iter_rows(values_only=True))
    assert values == [
        ("rspp_predio", "numero_arete_interno"),
        ("154690001234", "VL-001"),
    ]


@pytest.mark.unit
def test_build_xlsx_bytes_handles_missing_openpyxl(monkeypatch):
    real_import = builtins.__import__

    def _blocked_import(name, *args, **kwargs):
        if name == "openpyxl" or name.startswith("openpyxl."):
            raise ImportError("openpyxl simulado como ausente")
        return real_import(name, *args, **kwargs)

    monkeypatch.setattr(builtins, "__import__", _blocked_import)
    content, err = build_xlsx_bytes([], ["col"])
    assert content is None
    assert err is not None
    assert "openpyxl" in err


# =============================================================================
# Tier 2: Reportes SINIGAN V6 (JSON / CSV / XLSX) y aislamiento multi-tenant
# =============================================================================


def test_inventory_report_sinigan_v6_json_csv_xlsx(client, db_session):
    finca_a, finca_b, user_a, _, breed = _seed_two_farms()
    _seed_regulatory_pack(finca_a, user_a)

    field = Fields(name="Potrero Norte", finca_id=finca_a.id, area="10 ha")
    db.session.add(field)
    db.session.flush()

    animal_a = Animal.create(
        record="INT-001",
        sex=Sex.Hembra,
        birth_date=date(2024, 1, 15),
        weight=410.5,
        breeds_id=breed.id,
        finca_id=finca_a.id,
        status=AnimalStatus.Vivo,
        lf_tag_code="170000111222333",
    )
    Animal.create(
        record="AJENO-001",
        sex=Sex.Macho,
        birth_date=date(2024, 2, 1),
        weight=350.0,
        breeds_id=breed.id,
        finca_id=finca_b.id,
        status=AnimalStatus.Vivo,
    )
    db.session.add(
        AnimalFields(
            animal_id=animal_a.id,
            field_id=field.id,
            assignment_date=date(2025, 1, 1),
            finca_id=finca_a.id,
        )
    )
    identity = AnimalIdentity.query.filter_by(animal_id=animal_a.id).first()
    if identity:
        identity.official_code = "170000111222333"
        identity.official_system = "SINIGAN"
        identity.status = AnimalIdentityStatus.UNVERIFIED
    else:
        db.session.add(
            AnimalIdentity(
                animal_id=animal_a.id,
                official_code="170000111222333",
                official_system="SINIGAN",
                status=AnimalIdentityStatus.UNVERIFIED,
            )
        )
    withdrawal_end = date.today() + timedelta(days=7)
    db.session.add(
        Treatments(
            finca_id=finca_a.id,
            animal_id=animal_a.id,
            treatment_date=date.today(),
            description="Antibiótico veterinario",
            frequency="Cada 24 horas",
            dosis="5 ml",
            withdrawal_days=7,
            withdrawal_end_date=withdrawal_end,
        )
    )
    db.session.commit()

    headers = _make_auth_headers(user_a, finca_a)

    # JSON sinigan_v6
    resp_json = client.get(
        "/api/v1/regulatory-reports/inventory?schema=sinigan_v6&format=json",
        headers=headers,
    )
    assert resp_json.status_code == 200
    payload = resp_json.get_json()["data"]
    assert payload["schema"] == "sinigan_v6"
    assert payload["total_animals"] == 1
    row = payload["animals"][0]
    assert row["rspp_predio"] == "154690001234"
    assert row["marca_hierro_registro"] == "HM-2026-045"
    assert row["ruv_vigente"] == "RUV-2026-C1-999"
    assert row["numero_arete_interno"] == "INT-001"
    assert row["arete_sinigan_din"] == "170000111222333"
    assert row["tipo_codigo"] == "DIN_ISO_11784"
    assert row["estado_verificacion_local"] == "UNVERIFIED"
    assert row["codigo_rfid_lf"] == "170000111222333"
    assert row["potrero_ubicacion"] == "Potrero Norte"
    assert withdrawal_end.isoformat() in row["alerta_retiro_sanitario"]

    # CSV sinigan_v6
    resp_csv = client.get(
        "/api/v1/regulatory-reports/inventory?schema=sinigan_v6&format=csv",
        headers=headers,
    )
    assert resp_csv.status_code == 200
    assert "text/csv" in resp_csv.content_type
    reader = csv.DictReader(StringIO(resp_csv.data.decode("utf-8")))
    assert reader.fieldnames == SINIGAN_V6_INVENTORY_HEADERS
    csv_rows = list(reader)
    assert len(csv_rows) == 1
    assert csv_rows[0]["rspp_predio"] == "154690001234"

    # XLSX sinigan_v6
    resp_xlsx = client.get(
        "/api/v1/regulatory-reports/inventory?schema=sinigan_v6&format=xlsx",
        headers=headers,
    )
    assert resp_xlsx.status_code == 200
    assert XLSX_MIME in resp_xlsx.content_type
    assert ".xlsx" in resp_xlsx.headers.get("Content-Disposition", "")
    wb = openpyxl.load_workbook(BytesIO(resp_xlsx.data))
    ws_rows = list(wb.active.iter_rows(values_only=True))
    assert list(ws_rows[0]) == SINIGAN_V6_INVENTORY_HEADERS
    assert ws_rows[1][0] == "154690001234"


def test_inventory_report_missing_openpyxl_returns_400(client, db_session, monkeypatch):
    finca_a, _, user_a, _, _ = _seed_two_farms()
    headers = _make_auth_headers(user_a, finca_a)

    real_import = builtins.__import__

    def _blocked_import(name, *args, **kwargs):
        if name == "openpyxl" or name.startswith("openpyxl."):
            raise ImportError("openpyxl missing")
        return real_import(name, *args, **kwargs)

    monkeypatch.setattr(builtins, "__import__", _blocked_import)
    resp = client.get(
        "/api/v1/regulatory-reports/inventory?schema=sinigan_v6&format=xlsx",
        headers=headers,
    )
    assert resp.status_code == 400
    assert resp.get_json()["success"] is False


def test_movements_report_sinigan_v6_includes_bono_and_status(client, db_session):
    finca_a, _, user_a, _, breed = _seed_two_farms()
    _, _, ruv, doc = _seed_regulatory_pack(finca_a, user_a)

    animal = Animal.create(
        record="MOV-001",
        sex=Sex.Macho,
        birth_date=date(2023, 6, 1),
        weight=480.0,
        breeds_id=breed.id,
        finca_id=finca_a.id,
        status=AnimalStatus.Vendido,
    )
    mov = AnimalMovement(
        animal_id=animal.id,
        finca_origen_id=finca_a.id,
        finca_destino_externa="Subasta Ganadera Centro",
        rpp_destino_externo="150010099999",
        tipo_movimiento=MovementType.Venta_Traslado_Externo,
        movement_status=MovementStatus.RADICADO,
        fecha_movimiento=date(2026, 6, 15),
        arete_sinigan="170000999888777",
        guia_movilizacion="GSMI-2026-4455",
        bono_venta_numero="BV-2026-1020",
        bono_venta_fecha=date(2026, 6, 14),
        ruv_cycle_id=ruv.id,
        bono_document_id=doc.id,
        comprador="Inversiones Agro",
        comprador_nit="900555666-1",
        placa_vehiculo="ABC123",
        nombre_conductor="Pedro Gómez",
        cedula_conductor="79123456",
        precinto_seguridad="PR-001",
        notes="Salida regular",
    )
    db.session.add(mov)
    db.session.commit()

    headers = _make_auth_headers(user_a, finca_a)
    resp = client.get(
        "/api/v1/regulatory-reports/movements?schema=sinigan_v6&type=sales&format=xlsx",
        headers=headers,
    )
    assert resp.status_code == 200
    assert XLSX_MIME in resp.content_type
    wb = openpyxl.load_workbook(BytesIO(resp.data))
    rows = list(wb.active.iter_rows(values_only=True))
    assert list(rows[0]) == SINIGAN_V6_MOVEMENTS_HEADERS
    data = dict(zip(rows[0], rows[1]))
    assert data["rspp_origen"] == "154690001234"
    assert data["rspp_destino"] == "150010099999"
    assert data["estado_movimiento"] == "RADICADO"
    assert data["numero_gsmi"] == "GSMI-2026-4455"
    assert data["numero_bono_venta"] == "BV-2026-1020"
    assert data["fecha_bono_venta"] == "2026-06-14"
    assert data["conductor_nombre"] == "Pedro Gómez"


# =============================================================================
# Tier 2: Borradores GSMI (POST BORRADOR y PATCH radicación)
# =============================================================================


def test_draft_movement_lifecycle_and_tenant_isolation(client, db_session):
    finca_a, finca_b, user_a, user_b, breed = _seed_two_farms()
    _, _, ruv_a, doc_a = _seed_regulatory_pack(finca_a, user_a)
    _, _, ruv_b, doc_b = _seed_regulatory_pack(finca_b, user_b)

    animal = Animal.create(
        record="DRAFT-001",
        sex=Sex.Macho,
        birth_date=date.today() - timedelta(days=90),
        weight=180.0,
        breeds_id=breed.id,
        finca_id=finca_a.id,
        status=AnimalStatus.Vivo,
    )
    field = Fields(name="Potrero Crías", finca_id=finca_a.id, area="5 ha")
    db.session.add(field)
    db.session.flush()
    db.session.add(
        AnimalFields(
            animal_id=animal.id,
            field_id=field.id,
            assignment_date=date.today() - timedelta(days=10),
            finca_id=finca_a.id,
        )
    )
    db.session.commit()
    summary = LivestockSummary.get_for_finca(finca_a.id)
    summary.recalculate()
    active_before = summary.active_animals

    headers_a = _make_auth_headers(user_a, finca_a)
    headers_b = _make_auth_headers(user_b, finca_b)

    # 1. No se permite referenciar documentos/RUV de otra finca
    resp_cross_ref = client.post(
        "/api/v1/animals/movements/",
        json={
            "animal_id": animal.id,
            "tipo_movimiento": "Venta_Traslado_Externo",
            "movement_status": "BORRADOR",
            "fecha_movimiento": date.today().isoformat(),
            "ruv_cycle_id": ruv_b.id,
            "bono_document_id": doc_b.id,
        },
        headers=headers_a,
    )
    assert resp_cross_ref.status_code == 422

    # 2. Crear BORRADOR sin GSMI ni Bono de Venta ni destino obligatorio
    resp_draft = client.post(
        "/api/v1/animals/movements/",
        json={
            "animal_id": animal.id,
            "tipo_movimiento": "Venta_Traslado_Externo",
            "movement_status": "BORRADOR",
            "fecha_movimiento": date.today().isoformat(),
            "precio_venta": 2400000.0,
            "comprador": "Comprador Potencial",
            "ruv_cycle_id": ruv_a.id,
            "bono_document_id": doc_a.id,
        },
        headers=headers_a,
    )
    assert resp_draft.status_code == 200
    draft_data = resp_draft.get_json()["data"]
    movement_id = draft_data["id"]
    assert draft_data["movement_status"] == "BORRADOR"
    assert draft_data["ruv_cycle_id"] == ruv_a.id
    assert draft_data["bono_document_id"] == doc_a.id

    # Verificar que el animal SIGUE VIVO, en el mismo potrero y sin transacción
    db.session.expire_all()
    animal_check = Animal.query.get(animal.id)
    assert animal_check.status == AnimalStatus.Vivo
    assert animal_check.finca_id == finca_a.id
    assert animal_check.sale_date is None
    assert AnimalFields.query.filter_by(animal_id=animal.id, removal_date=None).count() == 1
    assert Transaction.query.filter_by(animal_id=animal.id).count() == 0
    assert LivestockSummary.get_for_finca(finca_a.id).active_animals == active_before

    # 3. Aislamiento multi-tenant: Finca B no puede modificar el borrador de Finca A
    resp_other = client.patch(
        f"/api/v1/animals/movements/{movement_id}",
        json={"bono_venta_numero": "ROBO-001"},
        headers=headers_b,
    )
    assert resp_other.status_code == 404

    # 4. Actualizar datos del borrador manteniéndolo en BORRADOR
    resp_patch_draft = client.patch(
        f"/api/v1/animals/movements/{movement_id}",
        json={
            "finca_destino_externa": "Feria Ganadera",
            "rpp_destino_externo": "150010012345",
            "bono_venta_numero": "BV-2026-077",
            "bono_venta_fecha": date.today().isoformat(),
            "placa_vehiculo": "XYZ789",
        },
        headers=headers_a,
    )
    assert resp_patch_draft.status_code == 200
    assert resp_patch_draft.get_json()["data"]["movement_status"] == "BORRADOR"
    assert resp_patch_draft.get_json()["data"]["bono_venta_numero"] == "BV-2026-077"
    db.session.expire_all()
    assert Animal.query.get(animal.id).status == AnimalStatus.Vivo

    # 5. Intentar radicar sin GSMI falla con 422
    resp_rad_fail = client.patch(
        f"/api/v1/animals/movements/{movement_id}",
        json={"movement_status": "RADICADO"},
        headers=headers_a,
    )
    assert resp_rad_fail.status_code == 422

    # 6. Radicar con GSMI ejecuta la venta real
    resp_rad_ok = client.patch(
        f"/api/v1/animals/movements/{movement_id}",
        json={
            "movement_status": "RADICADO",
            "guia_movilizacion": "GSMI-2026-7788",
        },
        headers=headers_a,
    )
    assert resp_rad_ok.status_code == 200
    assert resp_rad_ok.get_json()["data"]["movement_status"] == "RADICADO"
    db.session.expire_all()
    assert Animal.query.get(animal.id).status == AnimalStatus.Vendido
    assert Transaction.query.filter_by(animal_id=animal.id).count() == 1
    assert AnimalFields.query.filter_by(animal_id=animal.id, removal_date=None).count() == 0

    # 7. No se puede revertir a BORRADOR un movimiento ya radicado
    resp_revert = client.patch(
        f"/api/v1/animals/movements/{movement_id}",
        json={"movement_status": "BORRADOR"},
        headers=headers_a,
    )
    assert resp_revert.status_code == 422
