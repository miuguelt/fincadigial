"""Pruebas unitarias e integración para SiniganService, puerto oficial y modelos regulatorios."""

from datetime import date, timedelta
import flask
import pytest

from app import db
from app.models import (
    Animals,
    AnimalIdentity,
    AnimalIdentityStatus,
    AnimalMovement,
    AnimalTransfer,
    Breeds,
    FarmBrand,
    FarmRegulatoryProfile,
    FarmType,
    Finca,
    MovementStatus,
    MovementType,
    ReconciliationBatchStatus,
    ReconciliationMatchStatus,
    ReconciliationResolution,
    ReconciliationSourceFormat,
    RegulatoryDocument,
    RegulatoryDocumentType,
    RsppStatus,
    RuvCycle,
    RuvRecordType,
    SiniganReconciliationBatch,
    SiniganReconciliationItem,
    SiniganRegistrations,
    Species,
    TransferStatus,
)
from app.models.animals import AnimalStatus, Sex
from app.models.user import User
from app.services.official_registry import (
    ManualExchangeProvider,
    OfficialRegistryProvider,
)
from app.services.sinigan_service import (
    SiniganConflictError,
    SiniganService,
    SiniganValidationError,
)


def test_manual_exchange_provider_satisfies_protocol_and_never_verifies():
    """Tier 1: el proveedor manual cumple el Protocol y nunca devuelve VERIFIED."""
    provider = ManualExchangeProvider()
    assert isinstance(provider, OfficialRegistryProvider)
    assert provider.provider_code == "manual_exchange"
    assert provider.supports_live_verification() is False

    verify_res = provider.verify_animal_identity(
        official_code="170000123456789", rspp_code="050010012345"
    )
    assert verify_res.verified is False
    assert verify_res.status == "UNVERIFIED"
    assert verify_res.verified_at is None
    assert verify_res.provider_code == "manual_exchange"

    inv_res = provider.fetch_farm_inventory(rspp_code="050010012345")
    assert inv_res.available is False
    assert inv_res.rows == ()

    sub_res = provider.submit_movement_draft(movement_payload={"animal_id": 1})
    assert sub_res.submitted is False
    assert sub_res.status == "MANUAL_REQUIRED"
    assert sub_res.external_reference is None


def test_validate_sinigan_code_pure_cases():
    """Tier 1: valida formatos DIN ISO 11784, visual COL y rechazos."""
    ok, code, fmt, err = SiniganService.validate_sinigan_code("170-123456789012")
    assert (ok, code, fmt, err) == (True, "170123456789012", "DIN_ISO_11784", None)

    ok, code, fmt, err = SiniganService.validate_sinigan_code("col-042-2026")
    assert (ok, code, fmt, err) == (True, "COL-042-2026", "VISUAL_COL", None)

    ok, _, _, err = SiniganService.validate_sinigan_code("171000123456789")
    assert ok is False
    assert err is not None

    ok, _, _, err = SiniganService.validate_sinigan_code("")
    assert ok is False
    assert err is not None


@pytest.fixture
def regulatory_setup(app):
    """Prepara finca y catálogo base para pruebas con SQLAlchemy real."""
    with app.app_context():
        finca = Finca.create(
            name="Finca Cumplimiento ICA Test",
            type=FarmType.Tradicional,
            department="Antioquia",
            municipality="Rionegro",
            is_active=True,
        )
        flask.g.finca_id = finca.id

        species = Species.query.filter_by(name="Bovino").first()
        if not species:
            species = Species(name="Bovino")
            db.session.add(species)
            db.session.flush()

        breed = Breeds.query.filter_by(name="Brahman").first()
        if not breed:
            breed = Breeds(name="Brahman", species_id=species.id)
            db.session.add(breed)
            db.session.flush()

        db.session.commit()
        yield {"finca": finca, "breed": breed}


def _create_animal(finca_id: int, breed_id: int, record: str, lf_tag_code: str | None = None):
    return Animals.create(
        finca_id=finca_id,
        breeds_id=breed_id,
        record=record,
        sex=Sex.Hembra,
        birth_date=date.today() - timedelta(days=400),
        status=AnimalStatus.Vivo,
        weight=380.0,
        lf_tag_code=lf_tag_code,
    )


def test_assign_sinigan_with_manual_guia_stays_unverified(app, regulatory_setup):
    """Una GSMI digitada manualmente jamás debe marcar VERIFIED ni fijar verified_at."""
    with app.app_context():
        finca = regulatory_setup["finca"]
        animal = _create_animal(finca.id, regulatory_setup["breed"].id, "SIN-MAN-01")

        reg, identity = SiniganService.assign_sinigan_to_animal(
            animal_id=animal.id,
            arete_sinigan="170000999888777",
            finca_id=finca.id,
            guia_movilizacion="GSMI-MANUAL-2026-99",
        )

        assert reg.arete_sinigan == "170000999888777"
        assert reg.guia_movilizacion == "GSMI-MANUAL-2026-99"
        assert identity.official_code == "170000999888777"
        assert identity.official_system == "SINIGAN"
        assert identity.status == AnimalIdentityStatus.UNVERIFIED
        assert identity.verified_at is None
        assert "sin verificar ICA" in (identity.verification_reference or "")
        assert "GSMI-MANUAL-2026-99" in (identity.verification_reference or "")
        assert animal.lf_tag_code == "170000999888777"


def test_assign_sinigan_resets_previous_verified_status_on_manual_update(app, regulatory_setup):
    """Si un usuario cambia manualmente un registro previo, se revoca el estado VERIFIED."""
    with app.app_context():
        finca = regulatory_setup["finca"]
        animal = _create_animal(finca.id, regulatory_setup["breed"].id, "SIN-MAN-02")

        _, identity = SiniganService.assign_sinigan_to_animal(
            animal_id=animal.id,
            arete_sinigan="COL-100-2026",
            finca_id=finca.id,
        )
        # Simular verificación oficial previa
        identity.status = AnimalIdentityStatus.VERIFIED
        from datetime import UTC, datetime

        identity.verified_at = datetime.now(UTC)
        db.session.add(identity)
        db.session.commit()

        _, updated = SiniganService.assign_sinigan_to_animal(
            animal_id=animal.id,
            arete_sinigan="COL-101-2026",
            finca_id=finca.id,
            guia_movilizacion="GSMI-EDITADA-01",
        )
        assert updated.status == AnimalIdentityStatus.UNVERIFIED
        assert updated.verified_at is None


def test_assign_sinigan_blocks_stealing_lf_tag_code(app, regulatory_setup):
    """No permite hidratar lf_tag_code si otro animal ya posee ese serial RFID LF."""
    with app.app_context():
        finca = regulatory_setup["finca"]
        owner = _create_animal(
            finca.id,
            regulatory_setup["breed"].id,
            "LF-OWNER-01",
            lf_tag_code="170555444333222",
        )
        other = _create_animal(finca.id, regulatory_setup["breed"].id, "LF-OTHER-01")

        with pytest.raises(SiniganConflictError) as exc_info:
            SiniganService.assign_sinigan_to_animal(
                animal_id=other.id,
                arete_sinigan="170555444333222",
                finca_id=finca.id,
            )

        assert "RFID LF" in str(exc_info.value)
        db.session.rollback()
        assert Animals.query.get(owner.id).lf_tag_code == "170555444333222"
        assert Animals.query.get(other.id).lf_tag_code is None
        assert SiniganRegistrations.query.filter_by(animal_id=other.id).first() is None


def test_assign_sinigan_rejects_wrong_finca_and_invalid_code(app, regulatory_setup):
    """Verifica rechazo por finca incorrecta y código fuera de estándar."""
    with app.app_context():
        finca = regulatory_setup["finca"]
        animal = _create_animal(finca.id, regulatory_setup["breed"].id, "SIN-ERR-01")

        with pytest.raises(SiniganValidationError):
            SiniganService.assign_sinigan_to_animal(
                animal_id=animal.id,
                arete_sinigan="170000111111111",
                finca_id=finca.id + 9999,
            )

        with pytest.raises(SiniganValidationError):
            SiniganService.assign_sinigan_to_animal(
                animal_id=animal.id,
                arete_sinigan="BAD-CODE",
                finca_id=finca.id,
            )


def test_regulatory_models_and_movement_transfer_columns(app, regulatory_setup):
    """Persistencia real de los 6 modelos regulatorios y nuevas columnas de movimiento/transferencia."""
    with app.app_context():
        finca = regulatory_setup["finca"]
        animal = _create_animal(finca.id, regulatory_setup["breed"].id, "REG-MOD-01")

        doc = RegulatoryDocument(
            finca_id=finca.id,
            doc_type=RegulatoryDocumentType.RSPP,
            original_filename="rspp.pdf",
            storage_key=f"{finca.id}/rspp-test-key.pdf",
            mime_type="application/pdf",
            size_bytes=1024,
            sha256_hash="a" * 64,
        )
        db.session.add(doc)
        db.session.flush()

        profile = FarmRegulatoryProfile(
            finca_id=finca.id,
            rspp_code="050010012345",
            rspp_status=RsppStatus.ACTIVO,
            rspp_document_id=doc.id,
        )
        brand = FarmBrand(
            finca_id=finca.id,
            brand_name="VL Estrellas",
            registration_number="HR-2026-01",
            document_id=doc.id,
        )
        ruv = RuvCycle(
            finca_id=finca.id,
            ruv_number="RUV-2026-0001",
            cycle_code="2026-C1",
            record_type=RuvRecordType.RUV,
            bovine_count=12,
            document_id=doc.id,
        )
        batch = SiniganReconciliationBatch(
            finca_id=finca.id,
            source_document_id=doc.id,
            source_format=ReconciliationSourceFormat.CSV,
            status=ReconciliationBatchStatus.PARSED,
            total_rows=1,
            mismatch_count=1,
        )
        db.session.add_all([profile, brand, ruv, batch])
        db.session.flush()

        item = SiniganReconciliationItem(
            batch_id=batch.id,
            row_number=1,
            official_code="170000111222333",
            animal_id=animal.id,
            match_status=ReconciliationMatchStatus.MISMATCH,
            raw_payload={"sexo": "H"},
            diff_payload={"peso": [380, 390]},
            resolution=ReconciliationResolution.PENDING,
        )
        db.session.add(item)

        movement = AnimalMovement.create(
            commit=False,
            animal_id=animal.id,
            finca_origen_id=finca.id,
            tipo_movimiento=MovementType.Venta_Traslado_Externo,
            movement_status=MovementStatus.BORRADOR,
            fecha_movimiento=date.today(),
            bono_venta_numero="BV-2026-01",
            bono_venta_fecha=date.today(),
            ruv_cycle_id=ruv.id,
            gsmi_document_id=doc.id,
            bono_document_id=doc.id,
        )
        seller = User.query.first()
        transfer = AnimalTransfer(
            animal_id=animal.id,
            origin_finca_id=finca.id,
            seller_user_id=seller.id if seller else 1,
            status=TransferStatus.OPEN,
            fingerprint_hash="b" * 64,
            claim_code_hash="c" * 64,
            original_record=animal.record,
            bono_venta_numero="BV-TR-01",
            bono_venta_fecha=date.today(),
            bono_document_id=doc.id,
        )
        db.session.add_all([movement, transfer])
        db.session.commit()

        assert profile.rspp_status == RsppStatus.ACTIVO
        assert brand.is_active is True
        assert ruv.record_type == RuvRecordType.RUV
        assert len(batch.items) == 1
        assert movement.movement_status == MovementStatus.BORRADOR
        assert movement.bono_venta_numero == "BV-2026-01"
        assert transfer.to_dict()["bono_venta_numero"] == "BV-TR-01"
