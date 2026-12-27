"""Modelos Swagger (Flask-RESTX) del namespace de actividad."""

from __future__ import annotations

from flask_restx import Namespace, fields


def register_activity_models(activity_ns: Namespace) -> dict[str, object]:
    """Registra y retorna los modelos de serialización de ``activity_ns``."""
    actor_model = activity_ns.model(
        "ActivityActor",
        {
            "id": fields.Integer,
            "fullname": fields.String,
        },
    )

    activity_model = activity_ns.model(
        "ActivityItem",
        {
            "id": fields.Integer,
            "action": fields.String,
            "entity": fields.String,
            "entity_id": fields.Integer,
            "title": fields.String,
            "description": fields.String,
            "severity": fields.String,
            "created_at": fields.DateTime,
            "actor": fields.Nested(actor_model),
            "relations": fields.Raw,
            "animal_id": fields.Integer,
        },
    )

    activity_meta_model = activity_ns.model(
        "ActivityMeta",
        {
            "window": fields.Raw(description="Window configuration (from/to/days)"),
            "totals": fields.Raw(
                description="Totals (events, distinct_entities, distinct_animals)"
            ),
            "by_entity": fields.Raw(description="Counts grouped by entity"),
            "by_action": fields.Raw(description="Counts grouped by action"),
            "by_severity": fields.Raw(description="Counts grouped by severity"),
            "daily": fields.Raw(description="Daily counts for trend charts"),
        },
    )

    activity_summary_model = activity_ns.model(
        "ActivitySummary",
        {
            "user_id": fields.Integer,
            "last_activity_at": fields.DateTime,
            "window_7d": fields.Nested(activity_meta_model),
            "window_30d": fields.Nested(activity_meta_model),
        },
    )

    return {
        "actor_model": actor_model,
        "activity_model": activity_model,
        "activity_meta_model": activity_meta_model,
        "activity_summary_model": activity_summary_model,
    }
