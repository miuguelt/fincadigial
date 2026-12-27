"""Recursos de estadísticas, resumen y filtros para ``activity_ns``."""

from __future__ import annotations

import flask
from flask_jwt_extended import get_jwt_identity, jwt_required
from flask_restx import Resource

from app.namespaces.core.activity_parts.queries import (
    compute_filters_body,
    compute_stats_body,
    compute_summary_body,
)
from app.services.activity_service import (
    _make_cached_response,
    _safe_int,
    _window_date_bounds,
)
from app.utils.cache_utils import build_cache_key


class ActivityStats(Resource):
    @jwt_required()
    def get(self):
        window_days = flask.request.args.get("days", default=30, type=int)
        start_date, end_date, from_dt, to_dt = _window_date_bounds(window_days)
        actor_id = flask.request.args.get("user_id", type=int)
        requester_id = _safe_int(get_jwt_identity())
        ttl = int(flask.current_app.config.get("ACTIVITY_STATS_CACHE_TTL", 60))

        cache_key = build_cache_key(
            "activity:stats:v2",
            {
                "requester": requester_id,
                "actor_id": actor_id,
                "days": int(window_days) if window_days else None,
                "from": flask.request.args.get("from"),
                "to": flask.request.args.get("to"),
                "entity": flask.request.args.get("entity"),
                "action": flask.request.args.get("action"),
                "severity": flask.request.args.get("severity"),
                "animal_id": flask.request.args.get("animal_id"),
                "entity_id": flask.request.args.get("entity_id"),
            },
        )

        return _make_cached_response(
            cache_key,
            ttl,
            lambda: compute_stats_body(
                actor_id=actor_id,
                query_user_id=None,
                start_date=start_date,
                end_date=end_date,
                from_dt=from_dt,
                to_dt=to_dt,
                window_days=window_days,
                message="Estadísticas de actividad obtenidas",
                log_label="activity.stats",
                fallback_label="Fallback a stats raw (agg no disponible)",
                cache_key=cache_key,
            ),
            private=True,
        )


class MyActivityStats(Resource):
    @jwt_required()
    def get(self):
        user_id = _safe_int(get_jwt_identity())
        window_days = flask.request.args.get("days", default=30, type=int)
        start_date, end_date, from_dt, to_dt = _window_date_bounds(window_days)
        ttl = int(flask.current_app.config.get("ACTIVITY_STATS_CACHE_TTL", 60))

        cache_key = build_cache_key(
            "activity:me:stats:v2",
            {
                "user_id": user_id,
                "days": int(window_days) if window_days else None,
                "from": flask.request.args.get("from"),
                "to": flask.request.args.get("to"),
                "entity": flask.request.args.get("entity"),
                "action": flask.request.args.get("action"),
                "severity": flask.request.args.get("severity"),
                "animal_id": flask.request.args.get("animal_id"),
                "entity_id": flask.request.args.get("entity_id"),
            },
        )

        return _make_cached_response(
            cache_key,
            ttl,
            lambda: compute_stats_body(
                actor_id=user_id,
                query_user_id=user_id,
                start_date=start_date,
                end_date=end_date,
                from_dt=from_dt,
                to_dt=to_dt,
                window_days=window_days,
                message="Estadísticas de actividad del usuario obtenidas",
                log_label="activity.me.stats",
                fallback_label="Fallback a my stats raw (agg no disponible)",
                cache_key=cache_key,
            ),
            private=True,
        )


class MyActivitySummary(Resource):
    @jwt_required()
    def get(self):
        user_id = _safe_int(get_jwt_identity())
        ttl = int(flask.current_app.config.get("ACTIVITY_SUMMARY_CACHE_TTL", 60))
        cache_key = build_cache_key("activity:me:summary:v3", {"user_id": user_id})
        return _make_cached_response(
            cache_key,
            ttl,
            lambda: compute_summary_body(user_id=user_id, cache_key=cache_key),
            private=True,
        )


class ActivityFilters(Resource):
    @jwt_required()
    def get(self):
        requester_id = _safe_int(get_jwt_identity())
        scope = flask.request.args.get("scope") or "me"
        window_days = flask.request.args.get("days", default=365, type=int)
        start_date, end_date, _from_dt, _to_dt = _window_date_bounds(window_days)
        ttl = int(flask.current_app.config.get("ACTIVITY_FILTERS_CACHE_TTL", 120))
        cache_key = build_cache_key(
            "activity:filters:v2",
            {
                "requester": requester_id,
                "scope": scope,
                "days": int(window_days) if window_days else None,
                "from": flask.request.args.get("from"),
                "to": flask.request.args.get("to"),
            },
        )
        return _make_cached_response(
            cache_key,
            ttl,
            lambda: compute_filters_body(
                requester_id=requester_id,
                scope=scope,
                window_days=window_days,
                start_date=start_date,
                end_date=end_date,
                cache_key=cache_key,
            ),
            private=True,
        )
