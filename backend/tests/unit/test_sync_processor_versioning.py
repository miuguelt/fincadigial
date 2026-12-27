"""Pruebas de versionamiento optimista y soporte extendido en SyncProcessorService."""

from datetime import UTC, date, datetime, timedelta
from uuid import uuid4

import pytest

from app import db
from app.models.animals import Animals, AnimalStatus, Sex
from app.models.breeds import BreedPurpose, Breeds
from app.models.diseases import Diseases
from app.models.finca import FarmType, Finca
from app.models.milk_production import MilkProduction, MilkSession
from app.models.route_administration import RouteAdministration
from app.models.species import Species
from app.models.sync import SyncConflict, SyncOperation, SyncOperationStatus
from app.models.treatments import Treatments
from app.models.vaccinations import Vaccinations
from app.models.vaccines import VaccineType, Vaccines
from app.services.sync_processor_service import SyncProcessorService


@pytest.fixture
def sync_env(db_session):
    """Crea dos fincas aisladas con animales y catálogos mínimos válidos."""
    suffix = uuid4().hex[:6]
    finca_a = Finca.create(
        name=f"Finca Alfa {suffix}",
        type=FarmType.Tradicional,
        is_active=True,
    )
    finca_b = Finca.create(
        name=f"Finca Beta {suffix}",
        type=FarmType.Tradicional,
        is_active=True,
    )
    species = Species.create(name=f"Bovino-{suffix}", description="Especie prueba")
    breed = Breeds.create(
        name=f"Holstein-{suffix}",
        species_id=species.id,
        purpose=BreedPurpose.Milk,
        is_active=True,
    )
    animal_a = Animals.create(
        record=f"ALF-{suffix}",
        sex=Sex.Hembra,
        birth_date=date(2022, 1, 15),
        weight=420.0,
        status=AnimalStatus.Vivo,
        is_lactating=True,
        finca_id=finca_a.id,
        breeds_id=breed.id,
    )
    animal_b = Animals.create(
        record=f"BET-{suffix}",
        sex=Sex.Hembra,
        birth_date=date(2022, 3, 10),
        weight=390.0,
        status=AnimalStatus.Vivo,
        is_lactating=True,
        finca_id=finca_b.id,
        breeds_id=breed.id,
    )
    disease = Diseases.create(
        name=f"Fiebre Aftosa {suffix}",
        symptoms="Lesiones vesiculares",
        details="Enfermedad de control oficial",
        finca_id=finca_a.id,
    )
    route = RouteAdministration.create(
        name=f"SC-{suffix}",
        description="Vía subcutánea",
        finca_id=finca_a.id,
    )
    vaccine = Vaccines.create(
        name=f"Aftogan-{suffix}",
        dosis="2ml",
        route_administration_id=route.id,
        vaccination_interval="6 meses",
        type=VaccineType.Inactivada,
        national_plan="Ciclo I",
        target_disease_id=disease.id,
        finca_id=finca_a.id,
    )
    db.session.commit()
    return {
        "finca_a": finca_a,
        "finca_b": finca_b,
        "animal_a": animal_a,
        "animal_b": animal_b,
        "vaccine": vaccine,
    }


def _queue_op(
    *,
    finca_id: int,
    entity_type: str,
    operation: str,
    entity_id: str | None = None,
    payload: dict | None = None,
    base_version: int | None = None,
    created_at_device: datetime | None = None,
    logical_clock: int = 1,
) -> SyncOperation:
    op = SyncOperation.create(
        operation_id=f"op-{uuid4().hex[:12]}",
        entity_type=entity_type,
        entity_id=entity_id,
        operation=operation,
        payload=payload or {},
        base_version=base_version,
        logical_clock=logical_clock,
        origin_device_id="tablet-campo-01",
        finca_id=finca_id,
        created_at_device=created_at_device,
    )
    return op


def test_update_succeeds_when_base_version_matches_version_id(sync_env):
    animal = sync_env["animal_a"]
    assert animal.version_id == 1

    op = _queue_op(
        finca_id=sync_env["finca_a"].id,
        entity_type="animals",
        entity_id=str(animal.id),
        operation="UPDATE",
        payload={"weight": 435.5},
        base_version=1,
    )

    result = SyncProcessorService.process_pending_operations(sync_env["finca_a"].id)

    db.session.refresh(animal)
    db.session.refresh(op)
    assert result == {"processed": 1, "conflicts": 0}
    assert op.status == SyncOperationStatus.APPLIED
    assert animal.weight == 435.5
    assert animal.version_id == 2


def test_update_accepts_version_id_in_payload_without_overwriting_counter(sync_env):
    animal = sync_env["animal_a"]
    op = _queue_op(
        finca_id=sync_env["finca_a"].id,
        entity_type="animals",
        entity_id=str(animal.id),
        operation="UPDATE",
        payload={"weight": 441.0, "version_id": 1},
        base_version=None,
    )

    result = SyncProcessorService.process_pending_operations(sync_env["finca_a"].id)

    db.session.refresh(animal)
    db.session.refresh(op)
    assert result == {"processed": 1, "conflicts": 0}
    assert op.status == SyncOperationStatus.APPLIED
    assert animal.weight == 441.0
    assert animal.version_id == 2


def test_version_mismatch_creates_conflict_even_with_future_device_clock(sync_env):
    animal = sync_env["animal_a"]
    animal.update(weight=450.0)
    assert animal.version_id == 2

    # Reloj del dispositivo adelantado no debe ocultar el conflicto de versión.
    future_clock = datetime.now(UTC) + timedelta(days=3)
    op = _queue_op(
        finca_id=sync_env["finca_a"].id,
        entity_type="animals",
        entity_id=str(animal.id),
        operation="UPDATE",
        payload={"weight": 400.0},
        base_version=1,
        created_at_device=future_clock,
    )

    result = SyncProcessorService.process_pending_operations(sync_env["finca_a"].id)

    db.session.refresh(animal)
    db.session.refresh(op)
    assert result == {"processed": 0, "conflicts": 1}
    assert op.status == SyncOperationStatus.CONFLICT
    assert animal.weight == 450.0
    assert animal.version_id == 2

    conflict = SyncConflict.query.filter_by(operation_id=op.operation_id).first()
    assert conflict is not None
    assert conflict.local_payload["version_id"] == 2
    assert conflict.incoming_payload == {"weight": 400.0}


def test_skewed_device_clock_does_not_cause_false_conflict_when_version_matches(sync_env):
    animal = sync_env["animal_a"]
    # Simulamos reloj atrasado 2 días en el dispositivo de campo.
    past_clock = datetime.now(UTC) - timedelta(days=2)
    op = _queue_op(
        finca_id=sync_env["finca_a"].id,
        entity_type="animals",
        entity_id=str(animal.id),
        operation="UPDATE",
        payload={"weight": 462.0},
        base_version=animal.version_id,
        created_at_device=past_clock,
    )

    result = SyncProcessorService.process_pending_operations(sync_env["finca_a"].id)

    db.session.refresh(animal)
    db.session.refresh(op)
    assert result == {"processed": 1, "conflicts": 0}
    assert op.status == SyncOperationStatus.APPLIED
    assert animal.weight == 462.0
    assert animal.version_id == 2


def test_legacy_client_without_version_uses_updated_at_fallback(sync_env):
    animal = sync_env["animal_a"]
    past_clock = datetime.now(UTC) - timedelta(hours=4)

    conflict_op = _queue_op(
        finca_id=sync_env["finca_a"].id,
        entity_type="animals",
        entity_id=str(animal.id),
        operation="UPDATE",
        payload={"weight": 410.0},
        base_version=None,
        created_at_device=past_clock,
    )
    result = SyncProcessorService.process_pending_operations(sync_env["finca_a"].id)

    db.session.refresh(conflict_op)
    assert result == {"processed": 0, "conflicts": 1}
    assert conflict_op.status == SyncOperationStatus.CONFLICT

    future_clock = datetime.now(UTC) + timedelta(hours=4)
    apply_op = _queue_op(
        finca_id=sync_env["finca_a"].id,
        entity_type="animals",
        entity_id=str(animal.id),
        operation="UPDATE",
        payload={"weight": 432.0},
        base_version=None,
        created_at_device=future_clock,
    )
    result_2 = SyncProcessorService.process_pending_operations(sync_env["finca_a"].id)

    db.session.refresh(apply_op)
    db.session.refresh(animal)
    assert result_2 == {"processed": 1, "conflicts": 0}
    assert apply_op.status == SyncOperationStatus.APPLIED
    assert animal.weight == 432.0


def test_invalid_base_version_payload_creates_conflict(sync_env):
    animal = sync_env["animal_a"]
    op = _queue_op(
        finca_id=sync_env["finca_a"].id,
        entity_type="animals",
        entity_id=str(animal.id),
        operation="UPDATE",
        payload={"weight": 430.0, "base_version": "no-numerico"},
        base_version=None,
    )

    result = SyncProcessorService.process_pending_operations(sync_env["finca_a"].id)

    db.session.refresh(op)
    assert result == {"processed": 0, "conflicts": 1}
    assert op.status == SyncOperationStatus.CONFLICT


def test_conflict_registration_is_idempotent(sync_env):
    animal = sync_env["animal_a"]
    animal.update(weight=455.0)
    op = _queue_op(
        finca_id=sync_env["finca_a"].id,
        entity_type="animals",
        entity_id=str(animal.id),
        operation="UPDATE",
        payload={"weight": 405.0},
        base_version=1,
    )

    first = SyncProcessorService._create_conflict(op, animal)
    second = SyncProcessorService._create_conflict(op, animal)
    db.session.commit()

    # Re-ejecutar el procesamiento sobre la misma operación tampoco duplica.
    SyncProcessorService._process_single_operation(op)
    db.session.commit()

    conflicts = SyncConflict.query.filter_by(operation_id=op.operation_id).all()
    assert len(conflicts) == 1
    assert first.id == second.id == conflicts[0].id


def test_delete_respects_optimistic_version(sync_env):
    animal = sync_env["animal_a"]
    animal.update(weight=444.0)
    assert animal.version_id == 2

    stale_delete = _queue_op(
        finca_id=sync_env["finca_a"].id,
        entity_type="animals",
        entity_id=str(animal.id),
        operation="DELETE",
        base_version=1,
    )
    res_conflict = SyncProcessorService.process_pending_operations(sync_env["finca_a"].id)
    db.session.refresh(animal)
    assert res_conflict == {"processed": 0, "conflicts": 1}
    assert animal.is_deleted is False

    valid_delete = _queue_op(
        finca_id=sync_env["finca_a"].id,
        entity_type="animals",
        entity_id=str(animal.id),
        operation="DELETE",
        base_version=2,
    )
    res_ok = SyncProcessorService.process_pending_operations(sync_env["finca_a"].id)
    db.session.refresh(animal)
    db.session.refresh(valid_delete)
    assert res_ok == {"processed": 1, "conflicts": 0}
    assert valid_delete.status == SyncOperationStatus.APPLIED
    assert animal.is_deleted is True


def test_supports_treatments_create_and_update(sync_env):
    finca_a = sync_env["finca_a"]
    animal_a = sync_env["animal_a"]

    create_op = _queue_op(
        finca_id=finca_a.id,
        entity_type="treatments",
        entity_id="-101",
        operation="CREATE",
        payload={
            "id": -101,
            "treatment_date": "2026-12-01",
            "description": "Desparasitación oral",
            "frequency": "Dosis única",
            "dosis": "10ml",
            "animal_id": animal_a.id,
        },
        logical_clock=1,
    )
    res_create = SyncProcessorService.process_pending_operations(finca_a.id)
    assert res_create == {"processed": 1, "conflicts": 0}

    db.session.refresh(create_op)
    treatment = Treatments.query.get(int(create_op.entity_id))
    assert treatment is not None
    assert treatment.finca_id == finca_a.id
    assert treatment.version_id == 1

    update_op = _queue_op(
        finca_id=finca_a.id,
        entity_type="treatments",
        entity_id=str(treatment.id),
        operation="UPDATE",
        payload={"observations": "Sin novedad clínica"},
        base_version=1,
        logical_clock=2,
    )
    res_update = SyncProcessorService.process_pending_operations(finca_a.id)
    db.session.refresh(treatment)
    db.session.refresh(update_op)
    assert res_update == {"processed": 1, "conflicts": 0}
    assert treatment.observations == "Sin novedad clínica"
    assert treatment.version_id == 2


def test_supports_milk_production_create_and_update(sync_env):
    finca_a = sync_env["finca_a"]
    animal_a = sync_env["animal_a"]

    create_op = _queue_op(
        finca_id=finca_a.id,
        entity_type="milk_production",
        entity_id="-202",
        operation="CREATE",
        payload={
            "id": -202,
            "animal_id": animal_a.id,
            "date": "2026-12-05",
            "liters": 18.5,
            "milking_session": MilkSession.AM.value,
        },
        logical_clock=1,
    )
    res_create = SyncProcessorService.process_pending_operations(finca_a.id)
    assert res_create == {"processed": 1, "conflicts": 0}

    db.session.refresh(create_op)
    milk = MilkProduction.query.get(int(create_op.entity_id))
    assert milk is not None
    assert milk.finca_id == finca_a.id
    assert milk.liters == 18.5
    assert milk.version_id == 1

    update_op = _queue_op(
        finca_id=finca_a.id,
        entity_type="milk_production",
        entity_id=str(milk.id),
        operation="UPDATE",
        payload={"liters": 20.0, "notes": "Ajuste medición"},
        base_version=1,
        logical_clock=2,
    )
    res_update = SyncProcessorService.process_pending_operations(finca_a.id)
    db.session.refresh(milk)
    db.session.refresh(update_op)
    assert res_update == {"processed": 1, "conflicts": 0}
    assert milk.liters == 20.0
    assert milk.version_id == 2


def test_supports_vaccinations_create_and_update(sync_env):
    finca_a = sync_env["finca_a"]
    animal_a = sync_env["animal_a"]
    vaccine = sync_env["vaccine"]

    create_op = _queue_op(
        finca_id=finca_a.id,
        entity_type="vaccinations",
        entity_id="-303",
        operation="CREATE",
        payload={
            "id": -303,
            "animal_id": animal_a.id,
            "vaccine_id": vaccine.id,
            "vaccination_date": "2026-12-10",
            "dosis": "2ml SC",
            "batch_number": "L-2026-01",
        },
        logical_clock=1,
    )
    res_create = SyncProcessorService.process_pending_operations(finca_a.id)
    assert res_create == {"processed": 1, "conflicts": 0}

    db.session.refresh(create_op)
    vaccination = Vaccinations.query.get(int(create_op.entity_id))
    assert vaccination is not None
    assert vaccination.finca_id == finca_a.id
    assert vaccination.version_id == 1

    update_op = _queue_op(
        finca_id=finca_a.id,
        entity_type="vaccinations",
        entity_id=str(vaccination.id),
        operation="UPDATE",
        payload={"notes": "Aplicada en corral norte"},
        base_version=1,
        logical_clock=2,
    )
    res_update = SyncProcessorService.process_pending_operations(finca_a.id)
    db.session.refresh(vaccination)
    db.session.refresh(update_op)
    assert res_update == {"processed": 1, "conflicts": 0}
    assert vaccination.notes == "Aplicada en corral norte"
    assert vaccination.version_id == 2


def test_tenant_isolation_blocks_cross_finca_mutations(sync_env):
    finca_b = sync_env["finca_b"]
    animal_a = sync_env["animal_a"]
    original_weight = animal_a.weight

    cross_update = _queue_op(
        finca_id=finca_b.id,
        entity_type="animals",
        entity_id=str(animal_a.id),
        operation="UPDATE",
        payload={"weight": 999.0},
        base_version=animal_a.version_id,
    )
    cross_delete = _queue_op(
        finca_id=finca_b.id,
        entity_type="animals",
        entity_id=str(animal_a.id),
        operation="DELETE",
        base_version=animal_a.version_id,
    )
    res = SyncProcessorService.process_pending_operations(finca_b.id)

    db.session.refresh(animal_a)
    db.session.refresh(cross_update)
    db.session.refresh(cross_delete)
    assert animal_a.weight == original_weight
    assert animal_a.is_deleted is False
    assert cross_update.status == SyncOperationStatus.CONFLICT
    assert res["conflicts"] == 1

    conflict = SyncConflict.query.filter_by(operation_id=cross_update.operation_id).first()
    assert conflict is not None
    assert conflict.local_payload is None


def test_tenant_isolation_rejects_cross_finca_animal_reference_on_create(sync_env):
    finca_b = sync_env["finca_b"]
    animal_a = sync_env["animal_a"]
    vaccine = sync_env["vaccine"]

    ops = [
        _queue_op(
            finca_id=finca_b.id,
            entity_type="treatments",
            operation="CREATE",
            payload={
                "treatment_date": "2026-12-12",
                "description": "Intento cross-tenant",
                "frequency": "Única",
                "dosis": "5ml",
                "animal_id": animal_a.id,
            },
        ),
        _queue_op(
            finca_id=finca_b.id,
            entity_type="milk_production",
            operation="CREATE",
            payload={
                "animal_id": animal_a.id,
                "date": "2026-12-12",
                "liters": 12.0,
                "milking_session": MilkSession.PM.value,
            },
        ),
        _queue_op(
            finca_id=finca_b.id,
            entity_type="vaccinations",
            operation="CREATE",
            payload={
                "animal_id": animal_a.id,
                "vaccine_id": vaccine.id,
                "vaccination_date": "2026-12-12",
            },
        ),
    ]

    result = SyncProcessorService.process_pending_operations(finca_b.id)
    assert result == {"processed": 0, "conflicts": 0}
    for op in ops:
        db.session.refresh(op)
        assert op.status == SyncOperationStatus.REJECTED

    assert Treatments.query.filter_by(finca_id=finca_b.id).count() == 0
    assert MilkProduction.query.filter_by(finca_id=finca_b.id).count() == 0
    assert Vaccinations.query.filter_by(finca_id=finca_b.id).count() == 0


def test_unsupported_entity_is_rejected(sync_env):
    op = _queue_op(
        finca_id=sync_env["finca_a"].id,
        entity_type="unknown_entity",
        operation="CREATE",
        payload={"foo": "bar"},
    )
    result = SyncProcessorService.process_pending_operations(sync_env["finca_a"].id)
    db.session.refresh(op)
    assert result == {"processed": 0, "conflicts": 0}
    assert op.status == SyncOperationStatus.REJECTED
