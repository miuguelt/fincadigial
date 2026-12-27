"""Operaciones en lote (bulk_*) y consultas auxiliares de ciclo de vida para ``BaseModel``."""

from datetime import UTC, datetime

from sqlalchemy import or_
from sqlalchemy.orm import selectinload

from app import db


def bulk_create(cls, items_data):
    """Crea múltiples instancias validadas en una sola transacción."""
    instances = [cls(**cls._validate_and_normalize(data)) for data in items_data]
    db.session.add_all(instances)
    db.session.flush()
    db.session.commit()
    for instance in instances:
        db.session.refresh(instance)
    return instances


def bulk_update(cls, updates_data):
    """Actualiza múltiples instancias respetando el aislamiento multi-tenant."""
    from app.utils.tenant_context import apply_tenant_filter

    updated_instances = []
    for update_data in updates_data:
        instance_id = update_data.get("id")
        if not instance_id:
            continue
        instance = (
            apply_tenant_filter(db.session.query(cls), cls)
            .filter(cls.id == instance_id)
            .first()
        )
        if not instance:
            continue
        data_to_update = {k: v for k, v in update_data.items() if k != "id"}
        normalized = cls._validate_and_normalize(
            data_to_update, is_update=True, instance_id=instance_id
        )
        for key, value in normalized.items():
            if hasattr(instance, key):
                setattr(instance, key, value)
        updated_instances.append(instance)

    db.session.flush()
    db.session.commit()
    for instance in updated_instances:
        db.session.refresh(instance)
    return updated_instances


def bulk_delete(cls, ids: list[int], hard_delete: bool = False) -> int:
    """Elimina múltiples instancias por ID con aislamiento multi-tenant."""
    from app.utils.tenant_context import apply_tenant_filter

    count = 0
    instances = apply_tenant_filter(cls.query, cls).filter(cls.id.in_(ids)).all()
    for instance in instances:
        instance.delete(commit=False, hard_delete=hard_delete)
        count += 1
    db.session.commit()
    return count


def get_by_id(cls, record_id, include_relations: bool = False, include_deleted: bool = False):
    """Obtiene una instancia por ID respetando tenant y soft-delete."""
    from app.utils.tenant_context import apply_tenant_filter

    query = apply_tenant_filter(cls.query, cls)
    if not include_deleted and hasattr(cls, "is_deleted"):
        query = query.filter(cls.is_deleted == False)  # noqa: E712
    if include_relations:
        for relation_name in cls._namespace_relations.keys():
            if hasattr(cls, relation_name):
                relation_attr = getattr(cls, relation_name)
                if (
                    hasattr(relation_attr.property, "lazy")
                    and relation_attr.property.lazy == "dynamic"
                ):
                    continue
                query = query.options(selectinload(relation_attr))
    return query.filter_by(id=record_id).first()


def get_all(cls, include_relations: bool = False):
    from app.utils.tenant_context import apply_tenant_filter

    query = apply_tenant_filter(cls.query, cls)
    if include_relations:
        for relation_name in cls._namespace_relations.keys():
            if hasattr(cls, relation_name):
                relation_attr = getattr(cls, relation_name)
                if (
                    hasattr(relation_attr.property, "lazy")
                    and relation_attr.property.lazy == "dynamic"
                ):
                    continue
                query = query.options(selectinload(relation_attr))
    return query.all()


def search(cls, search_term, fields=None, limit: int = 50):
    from app.utils.tenant_context import apply_tenant_filter

    target_fields = fields or cls._searchable_fields
    if not target_fields:
        return []
    search_filters = [
        getattr(cls, f).ilike(f"%{search_term}%") for f in target_fields if hasattr(cls, f)
    ]
    if search_filters:
        return (
            apply_tenant_filter(cls.query, cls)
            .filter(or_(*search_filters))
            .limit(limit)
            .all()
        )
    return []


def get_stats(cls) -> dict:
    from app.utils.tenant_context import apply_tenant_filter

    today_start = datetime.now(UTC).replace(hour=0, minute=0, second=0, microsecond=0)
    recent_count = (
        apply_tenant_filter(cls.query, cls)
        .filter(cls.created_at >= today_start)
        .count()
    )
    return {
        "total": cls.count(),
        "recent_today": recent_count,
        "model_name": cls.__name__,
    }
