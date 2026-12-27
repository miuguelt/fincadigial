"""Pruebas unitarias de contrato para la fachada api_docs_namespace."""

from __future__ import annotations

import json

import app.namespaces.core.api_docs_namespace as facade
import app.namespaces.core.api_docs_parts as parts


def test_api_docs_namespace_registers_expected_routes():
    resource_urls = {
        (tuple(sorted(resource.urls)), resource.resource.__name__)
        for resource in facade.docs_ns.resources
    }
    expected = {
        (("/postman",), "PostmanCollectionResource"),
        (("/mobile-guide",), "MobileGuideResource"),
        (("/examples",), "CodeExamplesResource"),
        (("/openapi.json",), "OpenAPISpecResource"),
    }
    assert resource_urls == expected
    assert facade.docs_ns.name == "docs"


def test_api_docs_namespace_preserves_models_and_exports():
    assert set(facade.docs_ns.models.keys()) >= {
        "PostmanCollection",
        "PostmanInfo",
        "MobileGuide",
    }
    for name in (
        "CodeExamplesResource",
        "MobileGuideResource",
        "OpenAPISpecResource",
        "PostmanCollectionResource",
        "generate_postman_collection",
    ):
        assert getattr(facade, name) is getattr(parts, name)


def test_generate_postman_collection_contains_expected_folders_and_valid_bodies():
    collection = facade.generate_postman_collection("https://villaluz.example.test")

    assert collection["info"]["name"] == "Finca Villa Luz API"
    assert collection["variable"][0] == {
        "key": "baseUrl",
        "value": "https://villaluz.example.test",
        "type": "string",
    }
    folder_names = [folder["name"] for folder in collection["item"]]
    assert folder_names == [
        "🔐 Autenticación",
        "🐄 Animales",
        "🏥 Salud",
        "📊 Analytics",
        "🏘️ Multi-Finca",
        "🔔 Push Notifications",
        "📋 Reportes ICA/SENA",
    ]
    for folder in collection["item"]:
        for item in folder["item"]:
            body = item["flask.request"].get("body")
            if body and body.get("mode") == "raw":
                parsed = json.loads(body["raw"])
                assert isinstance(parsed, dict)


def test_static_guides_preserve_expected_sections_and_languages():
    guide = parts.build_mobile_guide()
    assert len(guide["sections"]) == 3
    assert set(guide["code_examples"].keys()) == {
        "android_kotlin",
        "ios_swift",
        "flutter_dart",
    }
    assert len(guide["endpoints_importantes"]) == 8

    examples = parts.build_code_examples()
    assert set(examples.keys()) == {"javascript", "python", "curl"}


def test_api_docs_endpoints_respond_with_expected_contracts(client, auth_headers):
    r_postman = client.get("/api/v1/docs/postman", headers=auth_headers)
    assert r_postman.status_code == 200
    assert "finca-villa-luz-api.postman_collection.json" in (
        r_postman.headers.get("Content-Disposition") or ""
    )
    postman_data = r_postman.get_json()["data"]
    assert postman_data["info"]["_postman_id"].startswith("finca-villa-luz-")
    assert len(postman_data["item"]) == 7

    r_guide = client.get("/api/v1/docs/mobile-guide")
    assert r_guide.status_code == 200
    assert r_guide.get_json()["data"]["version"] == "1.0.0"

    r_examples = client.get("/api/v1/docs/examples")
    assert r_examples.status_code == 200
    assert "python" in r_examples.get_json()["data"]
