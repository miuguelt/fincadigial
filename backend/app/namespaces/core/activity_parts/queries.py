"""Helpers de consultas y agregación para estadísticas y filtros de actividad."""

from __future__ import annotations

import logging
import time
from datetime import date, datetime, timedelta, UTC

from sqlalchemy import func

from app import db
from app.models.activity_daily_agg import ActivityDailyAgg
from app.models.activity_log import ActivityLog
from app.services.activity_service import (
    _agg_stats_payload,
    _apply_bounds,
    _build_query,
    _can_use_daily_agg,
    _iso,
    _stats_payload,
    _window_bounds,
)
from app.utils.response_handler import APIResponse

logger = logging.getLogger(__name__)


def compute_stats_body(
    *,
    actor_id: int | None,
    query_user_id: int | None,
    start_date,
    end_date,
    from_dt,
    to_dt,
    window_days,
    message: str,
    log_label: str,
    fallback_label: str,
    cache_key: str,
):
    """Calcula estadísticas desde la tabla diaria agregada con respaldo raw."""
    t0 = time.perf_counter()
    if _can_use_daily_agg(from_dt, to_dt):
        try:
            payload = _agg_stats_payload(
                actor_id=actor_id,
                start_date=start_date,
                end_date=end_date,
                days=window_days,
            )
        except Exception:
            logger.debug(fallback_label, exc_info=True)
            base = (
                _build_query(user_id=query_user_id)
                if query_user_id is not None
                else _build_query()
            )
            base = _apply_bounds(base, from_dt, to_dt).order_by(None)
            payload = _stats_payload(
                base, from_dt=from_dt, to_dt=to_dt, window_days=window_days
            )
    else:
        base = (
            _build_query(user_id=query_user_id)
            if query_user_id is not None
            else _build_query()
        )
        base = _apply_bounds(base, from_dt, to_dt).order_by(None)
        payload = _stats_payload(
            base, from_dt=from_dt, to_dt=to_dt, window_days=window_days
        )

    body, _ = APIResponse.success(data=payload, message=message)
    elapsed_ms = (time.perf_counter() - t0) * 1000
    if elapsed_ms > 250:
        logger.info("%s slow path %.1fms key=%s", log_label, elapsed_ms, cache_key[:80])
    return body


def compute_summary_body(*, user_id: int | None, cache_key: str):
    """Calcula el resumen 7d/30d del perfil del usuario."""
    t0 = time.perf_counter()
    last_dt = (
        ActivityLog.query.with_entities(func.max(ActivityLog.created_at))
        .filter(ActivityLog.actor_id == user_id)
        .scalar()
    )
    end_date = datetime.now(UTC).date()
    start_30 = end_date - timedelta(days=30)
    start_7 = end_date - timedelta(days=7)

    try:
        rows = (
            db.session.query(
                ActivityDailyAgg.date,
                ActivityDailyAgg.entity,
                ActivityDailyAgg.action,
                ActivityDailyAgg.severity,
                ActivityDailyAgg.animal_id,
                ActivityDailyAgg.count,
            )
            .filter(
                ActivityDailyAgg.actor_id == int(user_id),
                ActivityDailyAgg.date >= start_30,
                ActivityDailyAgg.date <= end_date,
            )
            .all()
        )
    except Exception:
        logger.debug("Fallback a summary raw (agg no disponible)", exc_info=True)
        from_7, to_7 = _window_bounds(7)
        base_7 = _apply_bounds(
            ActivityLog.query.filter(ActivityLog.actor_id == user_id), from_7, to_7
        ).order_by(None)
        from_30, to_30 = _window_bounds(30)
        base_30 = _apply_bounds(
            ActivityLog.query.filter(ActivityLog.actor_id == user_id), from_30, to_30
        ).order_by(None)
        body, _ = APIResponse.success(
            data={
                "user_id": user_id,
                "last_activity_at": _iso(last_dt),
                "window_7d": _stats_payload(
                    base_7, from_dt=from_7, to_dt=to_7, window_days=7
                ),
                "window_30d": _stats_payload(
                    base_30, from_dt=from_30, to_dt=to_30, window_days=30
                ),
            },
            message="Resumen de actividad obtenido",
        )
        return body

    stats_30 = _aggregate_summary_window(rows, start_30, end_date, 30)
    stats_7 = _aggregate_summary_window(rows, start_7, end_date, 7)
    body, _ = APIResponse.success(
        data={
            "user_id": user_id,
            "last_activity_at": _iso(last_dt),
            "window_7d": stats_7,
            "window_30d": stats_30,
        },
        message="Resumen de actividad obtenido",
    )
    elapsed_ms = (time.perf_counter() - t0) * 1000
    if elapsed_ms > 250:
        logger.info(
            "activity.me.summary slow path %.1fms key=%s", elapsed_ms, cache_key[:80]
        )
    return body


def _aggregate_summary_window(
    rows, start_date_local: date, end_date: date, days_local: int
):
    events = 0
    entities = set()
    animals = set()
    by_entity: dict[str, int] = {}
    by_action: dict[str, int] = {}
    by_severity: dict[str, int] = {}
    daily: dict[date, int] = {}

    for d, ent, act, sev, aid, cnt in rows:
        if d < start_date_local:
            continue
        c = int(cnt or 0)
        events += c
        if ent:
            entities.add(ent)
            by_entity[ent] = by_entity.get(ent, 0) + c
        if act:
            by_action[act] = by_action.get(act, 0) + c
        if sev:
            by_severity[sev] = by_severity.get(sev, 0) + c
        if aid and int(aid) != 0:
            animals.add(int(aid))
        daily[d] = daily.get(d, 0) + c

    return {
        "window": {
            "days": int(days_local),
            "from": f"{start_date_local.isoformat()}T00:00:00Z",
            "to": f"{end_date.isoformat()}T23:59:59Z",
        },
        "totals": {
            "events": int(events),
            "distinct_entities": int(len(entities)),
            "distinct_animals": int(len(animals)),
        },
        "by_entity": [
            {"entity": k, "count": int(v)}
            for k, v in sorted(by_entity.items(), key=lambda x: (-x[1], x[0]))
        ],
        "by_action": [
            {"action": k, "count": int(v)}
            for k, v in sorted(by_action.items(), key=lambda x: (-x[1], x[0]))
        ],
        "by_severity": [
            {"severity": k, "count": int(v)}
            for k, v in sorted(by_severity.items(), key=lambda x: (-x[1], x[0]))
        ],
        "daily": [
            {"date": d.isoformat(), "count": int(v)}
            for d, v in sorted(daily.items(), key=lambda x: x[0])
        ],
    }


def compute_filters_body(
    *,
    requester_id: int | None,
    scope: str,
    window_days,
    start_date,
    end_date,
    cache_key: str,
):
    """Obtiene los valores distintos para filtros desplegables de actividad."""
    t0 = time.perf_counter()
    try:
        base = db.session.query(ActivityDailyAgg).filter(
            ActivityDailyAgg.date >= start_date,
            ActivityDailyAgg.date <= end_date,
        )
        if scope != "global":
            base = base.filter(ActivityDailyAgg.actor_id == int(requester_id))
        entities = _distinct_values(base, ActivityDailyAgg.entity)
        actions = _distinct_values(base, ActivityDailyAgg.action)
        severities = _distinct_values(base, ActivityDailyAgg.severity)
    except Exception:
        logger.debug("Fallback a filters raw (agg no disponible)", exc_info=True)
        from_dt, to_dt = _window_bounds(window_days)
        raw = _apply_bounds(ActivityLog.query, from_dt, to_dt).order_by(None)
        if scope != "global":
            raw = raw.filter(ActivityLog.actor_id == int(requester_id))
        entities = _distinct_values(raw, ActivityLog.entity)
        actions = _distinct_values(raw, ActivityLog.action)
        severities = _distinct_values(raw, ActivityLog.severity)

    body, _ = APIResponse.success(
        data={
            "window": {
                "days": int(window_days) if window_days else None,
                "from": f"{start_date.isoformat()}T00:00:00Z" if start_date else None,
                "to": f"{end_date.isoformat()}T23:59:59Z" if end_date else None,
            },
            "scope": scope,
            "entities": entities,
            "actions": actions,
            "severities": severities,
        },
        message="Filtros de actividad obtenidos",
    )
    elapsed_ms = (time.perf_counter() - t0) * 1000
    if elapsed_ms > 250:
        logger.info(
            "activity.filters slow path %.1fms key=%s", elapsed_ms, cache_key[:80]
        )
    return body


def _distinct_values(query, column):
    return [
        r[0]
        for r in query.with_entities(column).distinct().order_by(column.asc()).all()
    ]
