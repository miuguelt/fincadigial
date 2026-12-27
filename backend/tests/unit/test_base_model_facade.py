"""Pruebas del contrato público, esquema abstracto y delegación de BaseModel."""

from uuid import uuid4

import pytest

from app import db
from app.models.base_model import BaseModel, ValidationError
from app.models.finca import FarmType, Finca
from app.models.species import Species
from app.utils.namespace_helpers.parts import crud_resources


def test_base_model_preserves_abstract_schema_and_optimistic_locking():
    assert BaseModel.__abstract__ is True
    assert BaseModel.__mapper_args__ == {"version_id_col": BaseModel.version_id}

    expected_methods = (
        "allows_global_scope",
        "_validate_namespace_data",
        "_validate_and_normalize",
        "to_ai_context",
        "to_namespace_dict",
        "to_json",
        "get_namespace_query",
        "get_paginated_response",
        "bulk_create",
        "bulk_update",
        "bulk_delete",
        "save",
        "delete",
        "restore",
        "get_or_create",
        "exists",
        "refresh",
        "get_by_id",
        "create",
        "update",
        "get_all",
        "count",
        "search",
        "get_stats",
    )
    for name in expected_methods:
        assert callable(getattr(BaseModel, name)), f"Falta método {name}"


def test_base_model_crud_serialization_ai_context_and_bulk(db_session):
    suffix = uuid4().hex[:6]
    s1 = Species.create(name=f"Especie-A-{suffix}", description="Desc A")
    assert s1.version_id == 1
    assert s1.is_new is False

    as_dict = s1.to_namespace_dict()
    assert as_dict["name"] == f"Especie-A-{suffix}"
    assert as_dict["version_id"] == 1

    ai_ctx = s1.to_ai_context(include_relations=False)
    assert f"Especie-A-{suffix}" in ai_ctx

    s1.update(description="Actualizada")
    assert s1.version_id == 2
    assert Species.get_by_id(s1.id).description == "Actualizada"

    with pytest.raises(ValidationError):
        Species.create(name=f"Especie-A-{suffix}", description="Duplicada")

    created = Species.bulk_create(
        [
            {"name": f"Especie-B-{suffix}", "description": "B"},
            {"name": f"Especie-C-{suffix}", "description": "C"},
        ]
    )
    assert len(created) == 2

    updated = Species.bulk_update([{"id": created[0].id, "description": "B2"}])
    assert updated[0].description == "B2"

    page_q = Species.get_namespace_query(search=suffix, page=1, per_page=10)
    paginated = Species.get_paginated_response(page_q)
    assert paginated["total_items"] == 3
    assert len(paginated["items"]) == 3

    deleted = Species.bulk_delete([created[0].id, created[1].id])
    assert deleted == 2
    assert Species.get_by_id(created[0].id) is None
    assert Species.get_by_id(created[0].id, include_deleted=True) is not None

    stats = Species.get_stats()
    assert stats["model_name"] == "Species"
    assert stats["total"] >= 1


def test_allows_global_scope_defaults_to_false(db_session):
    assert BaseModel.allows_global_scope({}) is False
    suffix = uuid4().hex[:6]
    finca = Finca.create(
        name=f"Finca BM {suffix}", type=FarmType.Tradicional, is_active=True
    )
    db.session.commit()
    assert finca.id is not None


def test_crud_resources_facade_exports_split_handlers():
    for symbol in (
        "_handle_list_get",
        "_handle_list_post",
        "_handle_detail_get",
        "_handle_detail_write",
        "_handle_detail_delete",
        "register_list_and_detail_resources",
    ):
        assert callable(getattr(crud_resources, symbol)), f"Falta {symbol}"
