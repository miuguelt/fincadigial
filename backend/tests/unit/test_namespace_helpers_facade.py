"""Pruebas del contrato público y helpers extraídos de namespace_helpers.legacy."""

import pytest
from flask import Flask
from flask_restx import Namespace

from app.models.species import Species
from app.utils import namespace_helpers
from app.utils.namespace_helpers import legacy
from app.utils.namespace_helpers.parts import errors, query_params


def test_legacy_and_package_reexport_all_expected_symbols():
    expected = (
        "API_VERSION",
        "create_optimized_namespace",
        "_cache_clear",
        "_cache_set",
        "_cache_get",
        "_detail_cache_get",
        "_detail_cache_set",
        "_detail_cache_clear",
        "_generate_cache_headers",
        "_check_conditional_request",
        "_validate_sql_identifier",
        "_field_definitions_for_model",
        "_build_models",
        "_parse_bool",
        "_etag_scope",
        "_scoped_etag",
    )
    for symbol in expected:
        assert hasattr(legacy, symbol), f"legacy no exporta {symbol}"
        assert hasattr(namespace_helpers, symbol), f"__init__ no exporta {symbol}"
        assert getattr(legacy, symbol) is getattr(namespace_helpers, symbol)


def test_validate_sql_identifier_and_parse_bool():
    legacy._validate_sql_identifier("valid_column_1")
    for bad in ("", "1col", "col; DROP TABLE x", "col-name", None):
        with pytest.raises(ValueError):
            legacy._validate_sql_identifier(bad)  # type: ignore[arg-type]

    assert legacy._parse_bool(True) is True
    assert legacy._parse_bool("yes") is True
    assert legacy._parse_bool("0") is False
    assert legacy._parse_bool(None, default=True) is True


def test_build_models_and_create_optimized_namespace_registers_routes(app):
    with app.app_context():
        ns_tmp = Namespace("tmp_species", path="/tmp-species")
        input_m, resp_m, list_m = legacy._build_models(ns_tmp, Species)
        assert input_m.name == "SpeciesInput"
        assert resp_m.name == "SpeciesResponse"
        assert list_m.name == "SpeciesList"

        ns = legacy.create_optimized_namespace(
            name="species_facade_test",
            description="Prueba fachada",
            model_class=Species,
            path="/species-facade-test",
            enable_bulk=True,
            enable_patch=True,
            enable_stats=True,
        )
        assert hasattr(ns, "_model_list_resource")
        assert hasattr(ns, "_model_detail_resource")
        urls = {rule for resource in ns.resources for rule in resource.urls}
        assert "/" in urls
        assert "/<int:record_id>" in urls
        assert "/<int:record_id>/dependencies" in urls
        assert "/batch-dependencies" in urls
        assert "/metadata" in urls
        assert "/bulk" in urls
        assert "/stats" in urls


def test_is_cache_busted_and_pagination_and_version_header():
    app = Flask(__name__)
    with app.test_request_context("/items?cache_bust=1&page=2&limit=999"):
        from flask import request

        assert legacy._is_cache_busted(request) is True
        page, per_page, err = query_params.extract_pagination(request.args, 100)
        assert (page, per_page, err) == (2, 100, None)

    with app.test_request_context(
        "/items/1", headers={"If-Match": 'W/"7"'}
    ):
        payload = {"name": "Nueva"}
        assert errors.pop_expected_version(payload) == 7
        assert "version_id" not in payload
