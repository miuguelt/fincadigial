"""Helper de consulta paginada (keyset o página) del feed de actividad."""

from __future__ import annotations

import flask
from sqlalchemy import and_, or_
from sqlalchemy.orm import joinedload, load_only

from app.models.activity_log import ActivityLog
from app.models.user import User
from app.services.activity_service import (
    _activity_load_only,
    _build_query,
    _decode_cursor,
    _encode_cursor,
    _format_activity,
    _parse_csv,
)
from app.utils.response_handler import APIResponse


def serve_activity_feed(*, user_id: int | None, message: str):
    """Ejecuta la consulta paginada (keyset o página) del feed de actividad."""
    include_set = _parse_csv(flask.request.args.get("include"))
    fields_set = _parse_csv(flask.request.args.get("fields")) or None
    include_actor = True if not include_set else ("actor" in include_set)
    include_relations = True if not include_set else ("relations" in include_set)

    cursor = flask.request.args.get("cursor")
    cursor_mode = flask.request.args.get("cursor_mode")
    use_cursor = bool(cursor) or str(cursor_mode) in ("1", "true", "True")
    limit = (
        flask.request.args.get("limit", type=int)
        or flask.request.args.get("per_page", type=int)
        or 50
    )
    limit = min(max(int(limit), 1), 200)

    query = _build_query(user_id=user_id) if user_id is not None else _build_query()
    query = query.options(
        load_only(
            *_activity_load_only(
                fields_set,
                include_actor=include_actor,
                include_relations=include_relations,
            )
        )
    )
    if include_actor:
        query = query.options(
            joinedload(ActivityLog.actor).load_only(User.id, User.fullname)
        )

    if use_cursor:
        cursor_dt, cursor_id = _decode_cursor(cursor)
        if cursor_dt and cursor_id:
            query = query.filter(
                or_(
                    ActivityLog.created_at < cursor_dt,
                    and_(
                        ActivityLog.created_at == cursor_dt,
                        ActivityLog.id < cursor_id,
                    ),
                )
            )
        rows = query.limit(limit + 1).all()
        has_more = len(rows) > limit
        rows = rows[:limit]
        items = [
            _format_activity(
                r,
                include_actor=include_actor,
                include_relations=include_relations,
                fields_set=fields_set,
            )
            for r in rows
        ]
        next_cursor = (
            _encode_cursor(rows[-1].created_at, rows[-1].id)
            if rows and has_more
            else None
        )
        body, status = APIResponse.success(
            data={
                "items": items,
                "next_cursor": next_cursor,
                "has_more": has_more,
                "limit": limit,
            },
            message=message,
        )
        resp = flask.make_response(flask.jsonify(body), status)
        resp.headers["X-Has-More"] = "1" if has_more else "0"
        return resp

    page = flask.request.args.get("page", default=1, type=int) or 1
    pagination = query.paginate(page=page, per_page=int(limit), error_out=False)
    items = [
        _format_activity(
            r,
            include_actor=include_actor,
            include_relations=include_relations,
            fields_set=fields_set,
        )
        for r in pagination.items
    ]
    return APIResponse.paginated_success(
        data=items,
        page=page,
        limit=int(limit),
        total_items=pagination.total,
        message=message,
    )
