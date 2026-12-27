"""Pruebas de invariancia del esquema ORM y fachada de ``app.models.animals``.

Verifica que el despiece en ``app.models.animals_parts`` preserva exactamente
las columnas, tipos, índices, constraints, claves foráneas, relaciones, enums
y contratos públicos de ``Animals``.
"""

from datetime import date, timedelta

import pytest

from app import db
from app.models import FarmType, Finca
from app.models.animals import Animals, AnimalStatus, Sex
from app.models.base_model import ValidationError
from app.models.breeds import Breeds
from app.models.species import Species

_EXPECTED_COLUMNS = {
    "birth_date": ("DATE", False, False, False),
    "breeds_id": ("INTEGER", False, False, False),
    "created_at": ("DATETIME", False, False, False),
    "created_by": ("INTEGER", True, False, False),
    "deleted_at": ("DATETIME", True, False, False),
    "entry_date": ("DATE", True, False, False),
    "exit_date": ("DATE", True, False, False),
    "exit_reason": ("VARCHAR(255)", True, False, False),
    "finca_id": ("INTEGER", False, False, False),
    "id": ("INTEGER", False, True, False),
    "idFather": ("INTEGER", True, False, False),
    "idFatherFather": ("INTEGER", True, False, False),
    "idFatherMother": ("INTEGER", True, False, False),
    "idMother": ("INTEGER", True, False, False),
    "idMotherFather": ("INTEGER", True, False, False),
    "idMotherMother": ("INTEGER", True, False, False),
    "is_deleted": ("BOOLEAN", False, False, False),
    "is_lactating": ("BOOLEAN", True, False, False),
    "is_pregnant": ("BOOLEAN", True, False, False),
    "last_calving_date": ("DATE", True, False, False),
    "lf_tag_code": ("VARCHAR(20)", True, False, True),
    "nfc_uid": ("VARCHAR(32)", True, False, True),
    "nfc_written_at": ("DATETIME", True, False, False),
    "purchase_date": ("DATE", True, False, False),
    "qr_code": ("VARCHAR(100)", True, False, True),
    "record": ("VARCHAR(255)", False, False, False),
    "sale_date": ("DATE", True, False, False),
    "sex": ("VARCHAR(6)", False, False, False),
    "status": ("VARCHAR(7)", True, False, False),
    "updated_at": ("DATETIME", False, False, False),
    "updated_by": ("INTEGER", True, False, False),
    "version_id": ("INTEGER", False, False, False),
    "weight": ("FLOAT", False, False, False),
}

_EXPECTED_INDEXES = [
    "ix_animals_birth_date",
    "ix_animals_breeds_status",
    "ix_animals_created_at",
    "ix_animals_finca_id",
    "ix_animals_finca_status",
    "ix_animals_lactating_true",
    "ix_animals_lf_tag_code",
    "ix_animals_nfc_uid",
    "ix_animals_pregnant_true",
    "ix_animals_updated_at",
    "ix_animals_weight",
]

_EXPECTED_FOREIGN_KEYS = [
    "breeds_id->breeds.id",
    "finca_id->finca.id",
    "idFather->animals.id",
    "idFatherFather->animals.id",
    "idFatherMother->animals.id",
    "idMother->animals.id",
    "idMotherFather->animals.id",
    "idMotherMother->animals.id",
]

_EXPECTED_RELATIONSHIPS = [
    "alert_configs",
    "alerts",
    "animal_fields",
    "body_condition_scores",
    "breed",
    "controls",
    "diseases",
    "father",
    "finca",
    "genetic_improvements",
    "groups",
    "health_history",
    "identity",
    "images",
    "mother",
    "movements",
    "production_metrics",
    "sinigan_info",
    "tasks",
    "transfers",
    "treatment_recommendations",
    "treatments",
    "vaccinations",
]


def test_animals_table_schema_matches_snapshot(app):
    with app.app_context():
        table = Animals.__table__
        assert table.name == "animals"

        actual_columns = {
            c.name: (str(c.type), c.nullable, c.primary_key, bool(c.unique))
            for c in table.columns
        }
        assert actual_columns == _EXPECTED_COLUMNS
        assert sorted(idx.name for idx in table.indexes if idx.name) == _EXPECTED_INDEXES
        assert sorted(c.name for c in table.constraints if c.name) == [
            "uq_animals_record_finca"
        ]
        assert sorted(
            f"{fk.parent.name}->{fk.target_fullname}" for fk in table.foreign_keys
        ) == _EXPECTED_FOREIGN_KEYS
        assert sorted(Animals.__mapper__.relationships.keys()) == _EXPECTED_RELATIONSHIPS


def test_animals_enums_and_public_contract():
    assert [v.value for v in Sex] == ["Hembra", "Macho"]
    assert [v.value for v in AnimalStatus] == ["Vivo", "Vendido", "Muerto"]
    for attr in (
        "generate_qr_code",
        "create",
        "update",
        "delete",
        "restore",
        "bulk_create",
        "bulk_update",
        "bulk_delete",
        "_validate_and_normalize",
        "age_in_days",
        "age_in_months",
        "is_adult",
        "pending_alerts_count",
        "max_pending_priority",
        "last_height",
        "frame_score",
        "current_field_id",
        "current_field_name",
        "health_indicator",
        "to_namespace_dict",
        "to_ai_context",
        "_apply_smart_filters",
        "get_namespace_query",
        "get_paginated_response",
        "batch_weight",
        "batch_vaccinate",
    ):
        assert hasattr(Animals, attr), f"Falta símbolo público Animals.{attr}"


def test_animals_facade_lifecycle_properties_serialization_and_batch(app, db_session):
    with app.app_context():
        finca = Finca.create(name="Finca Fachada", type=FarmType.Tradicional, is_active=True)
        species = Species(name="Bovino Fachada")
        db.session.add(species)
        db.session.flush()
        breed = Breeds(name="Normando Fachada", species_id=species.id)
        db.session.add(breed)
        db.session.commit()

        animal = Animals.create(
            sex=Sex.Hembra,
            birth_date=date.today() - timedelta(days=400),
            weight=320.0,
            record="FACH-001",
            breeds_id=breed.id,
            finca_id=finca.id,
        )
        assert animal.qr_code and animal.qr_code.startswith("ANIM-")
        assert animal.age_in_days == 400
        assert animal.age_in_months == round(400 / 30.44)
        assert animal.is_adult() is True
        assert animal.current_field_name == "Sin potrero"
        assert animal.health_indicator == "stable"
        assert repr(animal) == f"<Animal {animal.id}: FACH-001>"

        data = animal.to_namespace_dict()
        assert data["record"] == "FACH-001"
        assert data["age_in_days"] == 400
        assert data["health_indicator"] == "stable"
        assert data["pending_alerts_count"] == 0

        ai_text = animal.to_ai_context()
        assert "FACH-001" in ai_text
        assert "Hembra" in ai_text

        page = Animals.get_paginated_response([animal])
        assert page["total_items"] == 1
        assert page["items"][0]["record"] == "FACH-001"

        controls = Animals.batch_weight(
            [animal.id], weight=335.0, finca_id=finca.id, notes="Pesaje prueba"
        )
        assert len(controls) == 1
        assert controls[0].weight == 335.0

        # Validaciones de dominio preservadas
        with pytest.raises(ValidationError):
            Animals._validate_and_normalize(
                {
                    "sex": "Hembra",
                    "birth_date": date.today() + timedelta(days=5),
                    "weight": 100,
                    "record": "FUT-001",
                    "breeds_id": breed.id,
                }
            )
        with pytest.raises(ValidationError):
            Animals._validate_and_normalize(
                {
                    "sex": "Hembra",
                    "birth_date": date.today() - timedelta(days=10),
                    "weight": -5,
                    "record": "NEG-001",
                    "breeds_id": breed.id,
                }
            )
        with pytest.raises(ValidationError):
            Animals._validate_and_normalize(
                {
                    "sex": "Hembra",
                    "birth_date": date.today() - timedelta(days=10),
                    "weight": 100,
                    "record": "PAR-001",
                    "breeds_id": breed.id,
                    "idFather": 1,
                    "idMother": 1,
                }
            )

        animal.update(weight=340.0)
        assert animal.weight == 340.0
        animal.delete(commit=True, hard_delete=False)
        assert animal.is_deleted is True
        animal.restore(commit=True)
        assert animal.is_deleted is False
