"""Modelos Swagger (Flask-RESTX) del namespace de documentación."""

from __future__ import annotations

from flask_restx import Namespace, fields


def register_docs_models(docs_ns: Namespace) -> dict[str, object]:
    """Registra y retorna los modelos Swagger de ``docs_ns``."""
    postman_collection_model = docs_ns.model(
        "PostmanCollection",
        {
            "info": fields.Nested(
                docs_ns.model(
                    "PostmanInfo",
                    {
                        "name": fields.String(example="Finca Villa Luz API"),
                        "description": fields.String(),
                        "version": fields.String(example="1.0.0"),
                    },
                )
            ),
            "item": fields.List(fields.Raw),
        },
    )

    mobile_guide_model = docs_ns.model(
        "MobileGuide",
        {
            "title": fields.String(),
            "sections": fields.List(fields.Raw),
            "code_examples": fields.List(fields.Raw),
        },
    )

    return {
        "postman_collection_model": postman_collection_model,
        "mobile_guide_model": mobile_guide_model,
    }
