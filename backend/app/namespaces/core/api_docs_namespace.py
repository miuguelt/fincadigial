"""Fachada y registro de rutas para documentación de la API (``docs_ns``).

La generación de colecciones Postman, guías estáticas y recursos reside en
``app.namespaces.core.api_docs_parts`` preservando rutas, contratos Swagger,
payloads y símbolos públicos históricos.
"""

from __future__ import annotations

import logging

from flask_restx import Namespace

from app.namespaces.core.api_docs_parts import (
    CodeExamplesResource,
    MobileGuideResource,
    OpenAPISpecResource,
    PostmanCollectionResource,
    generate_postman_collection,
    register_docs_models,
)

logger = logging.getLogger(__name__)

docs_ns = Namespace("docs", description="Documentación y exportación de API")

_models = register_docs_models(docs_ns)
postman_collection_model = _models["postman_collection_model"]
mobile_guide_model = _models["mobile_guide_model"]

docs_ns.add_resource(PostmanCollectionResource, "/postman")
docs_ns.add_resource(MobileGuideResource, "/mobile-guide")
docs_ns.add_resource(CodeExamplesResource, "/examples")
docs_ns.add_resource(OpenAPISpecResource, "/openapi.json")

__all__ = [
    "CodeExamplesResource",
    "MobileGuideResource",
    "OpenAPISpecResource",
    "PostmanCollectionResource",
    "docs_ns",
    "generate_postman_collection",
    "mobile_guide_model",
    "postman_collection_model",
]
