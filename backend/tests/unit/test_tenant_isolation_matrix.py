"""Pruebas unitarias y de integración SQLite para aislamiento multi-tenant.

Verifica:
- Fail-closed sin finca_id en modelos directos (TENANT_MODELS) y puente (TENANT_PARENT_MODELS).
- Aislamiento cruzado real Finca A vs. Finca B en modelos representativos.
- Fail-closed con registro de error cuando falla _resolve_parent_model.
- Integridad del registro TENANT_PARENT_MODELS frente a TENANT_MODELS.
"""

from datetime import date
import logging

import flask
import pytest
from app import db
from app.models import Animal, FarmType, Finca, Role, User
from app.models.breeds import Breeds
from app.models.diseases import Diseases
from app.models.fields import Fields, LandStatus
from app.models.medications import Medications
from app.models.route_administration import RouteAdministration
from app.models.species import Species
from app.models.treatment_medications import TreatmentMedications
from app.models.treatment_vaccines import TreatmentVaccines
from app.models.treatments import Treatments
from app.models.user import ApprovalStatus
from app.models.vaccines import VaccineType, Vaccines
from app.utils import tenant_context
from app.utils.tenant_context import (
    TENANT_MODELS,
    TENANT_PARENT_MODELS,
    apply_tenant_filter,
)


def _seed_two_farms(session):
    """Crea dos fincas aisladas con datos directos y tablas puente reales."""
    finca_a = Finca.create(
        name="Finca A Matriz",
        type=FarmType.Tradicional,
        is_active=True,
    )
    finca_b = Finca.create(
        name="Finca B Matriz",
        type=FarmType.Educativa,
        is_active=True,
    )
    species = Species(name="Bovino Matriz")
    session.add(species)
    session.flush()

    breed = Breeds(name="Criollo Matriz", species_id=species.id)
    session.add(breed)
    session.flush()

    seeded = {}
    for label, finca in (("a", finca_a), ("b", finca_b)):
        user = User.create(
            identification=900100 if label == "a" else 900200,
            fullname=f"Usuario {label.upper()}",
            email=f"matriz_{label}@villaluz.test",
            phone="3001112233" if label == "a" else "3004445566",
            password="Str0ngTestPass!1",
            role=Role.Operario,
            finca_id=finca.id,
            approval_status=ApprovalStatus.Approved,
            status=True,
        )
        animal = Animal.create(
            sex="Hembra",
            birth_date=date(2023, 5, 10),
            weight=340,
            record=f"MTX-{label.upper()}-01",
            breeds_id=breed.id,
            finca_id=finca.id,
        )
        field = Fields.create(
            name=f"Potrero {label.upper()}",
            area="10",
            state=LandStatus.Activo,
            finca_id=finca.id,
        )
        route = RouteAdministration.create(
            name=f"Intramuscular {label.upper()}",
            status=True,
            finca_id=finca.id,
        )
        disease = Diseases.create(
            name=f"Enfermedad {label.upper()}",
            symptoms="Fiebre",
            details="Detalle de prueba",
            finca_id=finca.id,
        )
        medication = Medications.create(
            name=f"Medicamento {label.upper()}",
            description="Analgésico de prueba",
            route_administration_id=route.id,
            finca_id=finca.id,
        )
        vaccine = Vaccines.create(
            name=f"Vacuna {label.upper()}",
            dosis="2ml",
            route_administration_id=route.id,
            vaccination_interval="180 días",
            type=VaccineType.Inactivada,
            national_plan="Plan Prueba",
            target_disease_id=disease.id,
            finca_id=finca.id,
        )
        treatment = Treatments.create(
            treatment_date=date(2026, 1, 15),
            description=f"Tratamiento {label.upper()}",
            frequency="Cada 24 horas",
            dosis="5ml",
            animal_id=animal.id,
            finca_id=finca.id,
        )
        tm = TreatmentMedications.create(
            treatment_id=treatment.id,
            medication_id=medication.id,
            quantity=0,
        )
        tv = TreatmentVaccines.create(
            treatment_id=treatment.id,
            vaccine_id=vaccine.id,
            quantity=0,
        )
        seeded[label] = {
            "finca": finca,
            "user": user,
            "animal": animal,
            "field": field,
            "medication": medication,
            "vaccine": vaccine,
            "treatment": treatment,
            "treatment_medication": tm,
            "treatment_vaccine": tv,
        }

    session.commit()
    return seeded


@pytest.fixture
def dual_farm_data(app, db_session):
    with app.app_context():
        yield _seed_two_farms(db.session)


def test_tenant_parent_models_registry_integrity():
    """Todo modelo puente debe figurar en TENANT_MODELS con una regla válida."""
    model_map = {
        "TreatmentMedications": TreatmentMedications,
        "TreatmentVaccines": TreatmentVaccines,
    }
    assert set(TENANT_PARENT_MODELS.keys()) == set(model_map.keys())
    for model_name, rule in TENANT_PARENT_MODELS.items():
        assert model_name in TENANT_MODELS
        assert isinstance(rule, tuple) and len(rule) == 3
        fk_col, module_path, class_name = rule
        assert hasattr(model_map[model_name], fk_col)
        parent = tenant_context._resolve_parent_model(module_path, class_name)
        assert hasattr(parent, "finca_id")


@pytest.mark.parametrize(
    "model_cls",
    [Animal, Fields, Treatments, Medications, Vaccines],
)
def test_fail_closed_without_finca_id_direct_models(app, dual_farm_data, model_cls):
    """Sin finca_id en request context, los modelos directos devuelven 0 filas."""
    with app.test_request_context("/api/test"):
        flask.g.finca_id = None
        flask.g.is_admin = False
        rows = apply_tenant_filter(model_cls.query, model_cls).all()
        assert rows == []


@pytest.mark.parametrize(
    "model_cls",
    [TreatmentMedications, TreatmentVaccines],
)
def test_fail_closed_without_finca_id_parent_models(app, dual_farm_data, model_cls):
    """Sin finca_id en request context, los modelos puente devuelven 0 filas."""
    with app.test_request_context("/api/test"):
        flask.g.finca_id = None
        flask.g.is_admin = False
        rows = apply_tenant_filter(model_cls.query, model_cls).all()
        assert rows == []


@pytest.mark.parametrize(
    "model_cls,key",
    [
        (Animal, "animal"),
        (Fields, "field"),
        (Treatments, "treatment"),
        (Medications, "medication"),
        (Vaccines, "vaccine"),
    ],
)
def test_cross_tenant_isolation_direct_models(app, dual_farm_data, model_cls, key):
    """Finca A solo ve registros de Finca A y Finca B solo ve registros de Finca B."""
    finca_a_id = dual_farm_data["a"]["finca"].id
    finca_b_id = dual_farm_data["b"]["finca"].id
    expected_a_id = dual_farm_data["a"][key].id
    expected_b_id = dual_farm_data["b"][key].id

    with app.test_request_context("/api/test"):
        flask.g.is_admin = False
        flask.g.finca_id = finca_a_id
        rows_a = apply_tenant_filter(model_cls.query, model_cls).all()
        ids_a = {row.id for row in rows_a}
        assert expected_a_id in ids_a
        assert expected_b_id not in ids_a
        assert all(row.finca_id == finca_a_id for row in rows_a)
        assert len(rows_a) == model_cls.query.filter_by(finca_id=finca_a_id).count()

        flask.g.finca_id = finca_b_id
        rows_b = apply_tenant_filter(model_cls.query, model_cls).all()
        ids_b = {row.id for row in rows_b}
        assert expected_b_id in ids_b
        assert expected_a_id not in ids_b
        assert all(row.finca_id == finca_b_id for row in rows_b)
        assert len(rows_b) == model_cls.query.filter_by(finca_id=finca_b_id).count()

    assert ids_a.isdisjoint(ids_b)


@pytest.mark.parametrize(
    "model_cls,key",
    [
        (TreatmentMedications, "treatment_medication"),
        (TreatmentVaccines, "treatment_vaccine"),
    ],
)
def test_cross_tenant_isolation_parent_models(app, dual_farm_data, model_cls, key):
    """Modelos puente heredan correctamente el aislamiento por finca del padre."""
    finca_a_id = dual_farm_data["a"]["finca"].id
    finca_b_id = dual_farm_data["b"]["finca"].id
    expected_a_id = dual_farm_data["a"][key].id
    expected_b_id = dual_farm_data["b"][key].id

    with app.test_request_context("/api/test"):
        flask.g.is_admin = False
        flask.g.finca_id = finca_a_id
        ids_a = [row.id for row in apply_tenant_filter(model_cls.query, model_cls).all()]
        assert ids_a == [expected_a_id]

        flask.g.finca_id = finca_b_id
        ids_b = [row.id for row in apply_tenant_filter(model_cls.query, model_cls).all()]
        assert ids_b == [expected_b_id]

    assert set(ids_a).isdisjoint(set(ids_b))


@pytest.mark.parametrize(
    "model_cls",
    [TreatmentMedications, TreatmentVaccines],
)
@pytest.mark.parametrize(
    "exc_cls,exc_msg",
    [
        (ImportError, "No se pudo importar módulo padre simulado"),
        (AttributeError, "Clase padre inexistente simulada"),
    ],
)
def test_parent_model_resolution_failure_is_fail_closed(
    app, dual_farm_data, monkeypatch, caplog, model_cls, exc_cls, exc_msg
):
    """Si falla _resolve_parent_model debe bloquear la query (fk == -1) y registrar ERROR."""

    def _broken_resolver(module_path: str, class_name: str):
        raise exc_cls(exc_msg)

    monkeypatch.setattr(tenant_context, "_resolve_parent_model", _broken_resolver)
    finca_a_id = dual_farm_data["a"]["finca"].id

    with caplog.at_level(logging.ERROR, logger="app.utils.tenant_context"):
        with app.test_request_context("/api/test"):
            flask.g.is_admin = False
            flask.g.finca_id = finca_a_id
            filtered_query = apply_tenant_filter(model_cls.query, model_cls)
            rows = filtered_query.all()

    assert rows == [], (
        f"{model_cls.__name__} permitió acceso fail-open al fallar _resolve_parent_model"
    )
    compiled_sql = str(filtered_query.statement.compile(compile_kwargs={"literal_binds": True}))
    assert "-1" in compiled_sql
    error_records = [r for r in caplog.records if r.levelno >= logging.ERROR]
    assert error_records, "Debe registrarse un log de nivel ERROR ante el fallo de resolución"


def test_explicit_finca_id_overrides_context(app, dual_farm_data):
    """Pasar finca_id explícito mantiene compatibilidad con llamadas existentes."""
    finca_a_id = dual_farm_data["a"]["finca"].id
    finca_b_id = dual_farm_data["b"]["finca"].id
    expected_b_id = dual_farm_data["b"]["animal"].id

    with app.test_request_context("/api/test"):
        flask.g.is_admin = False
        flask.g.finca_id = finca_a_id
        rows = apply_tenant_filter(Animal.query, Animal, finca_id=finca_b_id).all()
        assert [r.id for r in rows] == [expected_b_id]


def test_user_and_finca_fail_closed_without_finca_id(app, dual_farm_data):
    """User y Finca bloquean el acceso cuando no hay finca_id ni rol de admin global."""
    with app.test_request_context("/api/test"):
        flask.g.is_admin = False
        flask.g.finca_id = None
        assert apply_tenant_filter(User.query, User).all() == []
        assert apply_tenant_filter(Finca.query, Finca).all() == []
