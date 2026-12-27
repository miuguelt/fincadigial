"""Submódulos cohesivos para la documentación y exportación de la API."""

from app.namespaces.core.api_docs_parts.models import register_docs_models
from app.namespaces.core.api_docs_parts.postman_folders_ops import (
    generate_postman_collection,
)
from app.namespaces.core.api_docs_parts.resources import (
    CodeExamplesResource,
    MobileGuideResource,
    OpenAPISpecResource,
    PostmanCollectionResource,
)
from app.namespaces.core.api_docs_parts.static_guides import (
    build_code_examples,
    build_mobile_guide,
)

__all__ = [
    "CodeExamplesResource",
    "MobileGuideResource",
    "OpenAPISpecResource",
    "PostmanCollectionResource",
    "build_code_examples",
    "build_mobile_guide",
    "generate_postman_collection",
    "register_docs_models",
]
