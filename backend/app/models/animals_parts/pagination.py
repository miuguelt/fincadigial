"""Paginación y precarga por lotes (anti N+1) para listados de ``Animals``."""

from sqlalchemy import func, select

from app import db


class AnimalPaginationMixin:
    """Serializa páginas de animales precargando solo los campos solicitados."""

    @classmethod
    def get_paginated_response(cls, query_result, include_relations=False, depth=1):
        """Serialize animal pages while prefetching only requested computed fields."""
        animals = query_result.items if hasattr(query_result, "items") else query_result

        requested_fields = None
        try:
            from flask import has_request_context, request

            if has_request_context():
                fields_param = request.args.get("fields")
                if fields_param:
                    requested_fields = {
                        field.strip()
                        for field in fields_param.split(",")
                        if field.strip()
                    }
        except Exception:
            requested_fields = None

        needs_all = requested_fields is None
        needs_controls = needs_all or bool(
            {"frame_score", "health_indicator", "last_height"} & requested_fields
        )
        needs_vaccinations = needs_all or "health_indicator" in requested_fields
        needs_active_field = needs_all or bool(
            {"current_field_id", "current_field_name", "current_field"}
            & requested_fields
        )
        needs_alert_count = needs_all or "pending_alerts_count" in requested_fields
        needs_alert_priority = needs_all or "max_pending_priority" in requested_fields

        if animals:
            animal_ids = [a.id for a in animals]

            latest_controls = {}
            latest_vaccs = {}
            active_fields_map = {}
            alert_counts = {}
            alerts_map = {}

            def _latest_related_records(model_class, date_column):
                """Fetch one related row per animal instead of whole histories."""
                ranked = (
                    select(
                        model_class.id.label("related_id"),
                        func.row_number()
                        .over(
                            partition_by=model_class.animal_id,
                            order_by=(date_column.desc(), model_class.id.desc()),
                        )
                        .label("row_number"),
                    )
                    .where(model_class.animal_id.in_(animal_ids))
                    .subquery()
                )
                return (
                    db.session.query(model_class)
                    .join(ranked, model_class.id == ranked.c.related_id)
                    .filter(ranked.c.row_number == 1)
                    .all()
                )

            if needs_controls:
                from app.models.control import Control

                for c in _latest_related_records(Control, Control.checkup_date):
                    if c.animal_id not in latest_controls:
                        latest_controls[c.animal_id] = c

            if needs_vaccinations:
                from app.models.vaccinations import Vaccinations

                for v in _latest_related_records(
                    Vaccinations, Vaccinations.vaccination_date
                ):
                    if v.animal_id not in latest_vaccs:
                        latest_vaccs[v.animal_id] = v

            if needs_active_field:
                from sqlalchemy.orm import joinedload

                from app.models.animalFields import AnimalFields

                active_fields = (
                    db.session.query(AnimalFields)
                    .options(joinedload(AnimalFields.field))
                    .filter(
                        AnimalFields.animal_id.in_(animal_ids),
                        AnimalFields.removal_date.is_(None),
                        AnimalFields.is_deleted.is_(False),
                    )
                    .all()
                )
                for af in active_fields:
                    if af.field:
                        active_fields_map[af.animal_id] = af

            if needs_alert_count or needs_alert_priority:
                from app.models.alerts import AlertPriority, AnimalAlert

                priority_weight = db.case(
                    {"Crítica": 4, "Alta": 3, "Media": 2, "Baja": 1},
                    value=AnimalAlert.priority,
                    else_=0,
                )
                alert_rows = (
                    db.session.query(
                        AnimalAlert.animal_id,
                        db.func.count(AnimalAlert.id),
                        db.func.max(priority_weight),
                    )
                    .filter(
                        AnimalAlert.animal_id.in_(animal_ids),
                        AnimalAlert.is_read.is_(False),
                        AnimalAlert.superseded_by_id.is_(None),
                    )
                    .group_by(AnimalAlert.animal_id)
                    .all()
                )
                weight_to_priority = {
                    4: AlertPriority.CRITICAL.value,
                    3: AlertPriority.HIGH.value,
                    2: AlertPriority.MEDIUM.value,
                    1: AlertPriority.LOW.value,
                }
                for animal_id, count, max_weight in alert_rows:
                    alert_counts[animal_id] = int(count or 0)
                    if needs_alert_priority:
                        alerts_map[animal_id] = weight_to_priority.get(max_weight)

            for a in animals:
                if needs_controls:
                    a._prefetched_control = latest_controls.get(a.id)
                if needs_vaccinations:
                    a._prefetched_vacc = latest_vaccs.get(a.id)
                if needs_active_field:
                    a._prefetched_active_field = active_fields_map.get(a.id)
                if needs_alert_count:
                    a._prefetched_alert_count = alert_counts.get(a.id, 0)
                if needs_alert_priority:
                    a._prefetched_max_priority = alerts_map.get(a.id)

        serialized = [
            animal.to_namespace_dict(
                include_relations=include_relations,
                depth=depth,
                fields=list(requested_fields) if requested_fields is not None else None,
            )
            for animal in animals
        ]

        if hasattr(query_result, "items"):
            return {
                "items": serialized,
                "total_items": query_result.total,
                "limit": query_result.per_page,
                "per_page": query_result.per_page,
                "page": query_result.page,
                "total_pages": query_result.pages,
                "has_next_page": query_result.has_next,
                "has_previous_page": query_result.has_prev,
            }

        return {
            "items": serialized,
            "total_items": len(serialized),
            "limit": len(serialized),
            "per_page": len(serialized),
            "page": 1,
            "total_pages": 1,
            "has_next_page": False,
            "has_previous_page": False,
        }
