"""Recursos Flask-RESTX para exportación de documentación y ejemplos."""

from __future__ import annotations

import logging
from datetime import datetime

import flask
from flask_jwt_extended import jwt_required
from flask_restx import Resource

from app.namespaces.core.api_docs_parts.postman_folders_ops import (
    generate_postman_collection,
)
from app.namespaces.core.api_docs_parts.static_guides import (
    build_code_examples,
    build_mobile_guide,
)
from app.utils.response_handler import APIResponse

logger = logging.getLogger(__name__)


class PostmanCollectionResource(Resource):
    """Exportar colección Postman de la API."""

    @jwt_required()
    def get(self):
        """Exportar colección Postman completa de la API."""
        try:
            base_url = flask.request.host_url.rstrip("/")
            if not base_url:
                base_url = (
                    flask.current_app.config.get("API_BASE_URL_NO_VERSION")
                    or flask.request.host_url.rstrip("/")
                    or ""
                )

            collection = generate_postman_collection(base_url)
            collection["info"]["_postman_id"] = (
                f"finca-villa-luz-{datetime.now().strftime('%Y%m%d')}"
            )
            collection["info"]["updated"] = datetime.now().isoformat()

            body, status = APIResponse.success(
                message="Colección Postman generada",
                data=collection,
            )
            response = flask.make_response(flask.jsonify(body), status)
            response.headers["Content-Disposition"] = (
                "attachment; filename=finca-villa-luz-api.postman_collection.json"
            )
            return response
        except Exception as e:
            logger.error(f"Error generando Postman collection: {e}", exc_info=True)
            return APIResponse.error(
                "Error al generar colección", details=None, status_code=500
            )


class MobileGuideResource(Resource):
    """Guía de integración para aplicaciones móviles."""

    def get(self):
        """Obtener guía completa de integración para apps móviles."""
        return APIResponse.success(
            message="Guía de integración móvil", data=build_mobile_guide()
        )


class CodeExamplesResource(Resource):
    """Ejemplos de código para integración."""

    def get(self):
        """Obtener ejemplos de código para diferentes lenguajes y frameworks."""
        return APIResponse.success(
            message="Ejemplos de código", data=build_code_examples()
        )


class OpenAPISpecResource(Resource):
    """Obtener especificación OpenAPI/Swagger completa."""

    def get(self):
        """Exportar especificación OpenAPI 3.0 completa."""
        try:
            api = flask.current_app.extensions.get("restx_api")
            spec = api.specs_json if api else {"error": "API spec no disponible"}

            spec["info"]["x-logo"] = {
                "url": "/assets/logo.png",
                "altText": "Finca Villa Luz",
            }
            base_url_config = (
                flask.current_app.config.get("API_BASE_URL")
                or f"{flask.request.host_url.rstrip('/')}/api/v1"
            )
            spec["servers"] = [
                {"url": base_url_config, "description": "Current environment"},
            ]
            spec["externalDocs"] = {
                "description": "Documentación completa",
                "url": "/api/v1/docs/",
            }
            return flask.jsonify(spec)
        except Exception as e:
            logger.error(f"Error generando OpenAPI spec: {e}", exc_info=True)
            return APIResponse.error(
                "Error al generar especificación",
                details={"error": str(e)},
                status_code=500,
            )
