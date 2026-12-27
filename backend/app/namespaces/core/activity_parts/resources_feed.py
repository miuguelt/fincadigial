"""Recursos de listado paginado (feed) para ``activity_ns``."""

from __future__ import annotations

from flask_jwt_extended import get_jwt_identity, jwt_required
from flask_restx import Resource

from app.namespaces.core.activity_parts.feed_query import serve_activity_feed
from app.services.activity_service import _safe_int


class MyActivityList(Resource):
    @jwt_required()
    def get(self):
        user_id = _safe_int(get_jwt_identity())
        return serve_activity_feed(
            user_id=user_id,
            message="Actividad del usuario obtenida",
        )


class ActivityList(Resource):
    @jwt_required()
    def get(self):
        return serve_activity_feed(
            user_id=None,
            message="Actividad obtenida",
        )
