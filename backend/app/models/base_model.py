"""Clase base abstracta ORM para modelos con soporte de namespaces y bloqueo optimista."""

from datetime import UTC, datetime
import logging
from typing import Any

from sqlalchemy import inspect

from app import db
from app.models.base_model_parts import lifecycle, queries, serialization, validation

logger = logging.getLogger(__name__)


class ValidationError(Exception):
    """Excepción para errores de validación interna en modelos."""

    def __init__(self, message, code="validation_error", field=None, errors=None):
        super().__init__(message)
        self.message = message
        self.code = code
        self.field = field
        self.errors = errors


class BaseModel(db.Model):
    """Clase base abstracta para modelos de dominio con soft delete, auditoría y ``version_id``.

    La lógica extensa reside en ``base_model_parts/`` sin alterar el esquema SQLAlchemy
    ni la firma pública de las subclases.
    """

    __abstract__ = True

    created_at = db.Column(
        db.DateTime,
        default=lambda: datetime.now(UTC),
        server_default=db.func.now(),
        nullable=False,
    )
    updated_at = db.Column(
        db.DateTime,
        default=lambda: datetime.now(UTC),
        onupdate=lambda: datetime.now(UTC),
        server_default=db.func.now(),
        nullable=False,
    )

    # Bloqueo Optimista para resolución de conflictos (Offline Sync)
    version_id = db.Column(db.Integer, default=1, server_default="1", nullable=False)

    # Soft Delete (Audit & Resilience)
    is_deleted = db.Column(
        db.Boolean, default=False, server_default="false", nullable=False
    )
    deleted_at = db.Column(db.DateTime, nullable=True)

    # Audit Log (Traceability)
    created_by = db.Column(db.Integer, nullable=True)
    updated_by = db.Column(db.Integer, nullable=True)

    __mapper_args__ = {"version_id_col": version_id}

    # Configuraciones por defecto para namespaces (sobreescribibles en subclases)
    _namespace_fields: list[str] = []
    _namespace_relations: dict[str, Any] = {}
    _searchable_fields: list[str] = []
    _filterable_fields: list[str] = []
    _sortable_fields: list[str] = []
    _required_fields: list[str] = []
    _unique_fields: list[str] = []
    _enum_fields: dict[str, Any] = {}
    _allowed_input_fields: list[str] = []

    _cache_config = {
        "ttl": 30,
        "type": "private",
        "strategy": "network-first",
        "max_age": 0,
        "stale_while_revalidate": 0,
        "stale_if_error": 3600,
    }

    @classmethod
    def allows_global_scope(cls, data: dict) -> bool:
        """Indica si una fila de un modelo tenant puede guardarse sin ``finca_id``."""
        return False

    @classmethod
    def _validate_namespace_data(cls, data):
        """Hook opcional para validaciones adicionales en modelos hijos."""
        pass

    @classmethod
    def _validate_and_normalize(cls, data, is_update=False, instance_id=None):
        return validation.validate_and_normalize(
            cls,
            data,
            is_update=is_update,
            instance_id=instance_id,
            validation_error_cls=ValidationError,
        )

    def to_ai_context(self, include_relations=True, depth=1):
        return serialization.build_ai_context(
            self, include_relations=include_relations, depth=depth
        )

    def to_namespace_dict(self, include_relations=False, depth=1, fields=None):
        return serialization.to_namespace_dict(
            self, include_relations=include_relations, depth=depth, fields=fields
        )

    def to_json(self):  # pragma: no cover - simple delegación
        return self.to_namespace_dict()

    @classmethod
    def get_namespace_query(
        cls,
        filters=None,
        search=None,
        search_type="auto",
        sort_by=None,
        sort_order="asc",
        page=None,
        per_page=None,
        include_relations=False,
    ):
        return queries.build_namespace_query(
            cls,
            filters=filters,
            search=search,
            search_type=search_type,
            sort_by=sort_by,
            sort_order=sort_order,
            page=page,
            per_page=per_page,
            include_relations=include_relations,
        )

    @classmethod
    def get_paginated_response(cls, query_result, include_relations=False, depth=1):
        return queries.format_paginated_response(
            query_result, include_relations=include_relations, depth=depth
        )

    @classmethod
    def bulk_create(cls, items_data):
        return lifecycle.bulk_create(cls, items_data)

    @classmethod
    def bulk_update(cls, updates_data):
        return lifecycle.bulk_update(cls, updates_data)

    @classmethod
    def bulk_delete(cls, ids: list[int], hard_delete: bool = False) -> int:
        return lifecycle.bulk_delete(cls, ids, hard_delete=hard_delete)

    def save(self, commit=True):
        """Persiste cambios en base de datos."""
        try:
            self.updated_at = datetime.now(UTC)
        except Exception:
            pass
        db.session.add(self)
        db.session.flush()
        if commit:
            db.session.commit()
            try:
                db.session.refresh(self)
            except Exception:
                pass
        return self

    def delete(self, commit=True, hard_delete=False):
        """Elimina la instancia (soft delete por defecto, con su cascada)."""
        from app.utils.deletion.cascade import apply_delete

        apply_delete(self, hard_delete=hard_delete)
        if commit:
            db.session.commit()
        return True

    def restore(self, commit=True):
        """Restaura una instancia eliminada junto con su cascada."""
        from app.utils.deletion.cascade import apply_restore

        apply_restore(self)
        if commit:
            db.session.commit()
        return self

    @classmethod
    def get_or_create(cls, **kwargs):
        instance = cls.query.filter_by(**kwargs).first()
        if instance:
            return instance, False
        instance = cls(**kwargs)
        instance.save()
        return instance, True

    @classmethod
    def exists(cls, **kwargs):
        return cls.query.filter_by(**kwargs).first() is not None

    def refresh(self):
        db.session.refresh(self)
        return self

    @property
    def is_new(self):
        return inspect(self).transient

    @classmethod
    def get_by_id(cls, record_id, include_relations=False, include_deleted=False):
        return lifecycle.get_by_id(
            cls,
            record_id,
            include_relations=include_relations,
            include_deleted=include_deleted,
        )

    @classmethod
    def create(cls, commit=True, **kwargs):
        normalized_data = cls._validate_and_normalize(kwargs, is_update=False)
        instance = cls(**normalized_data)
        instance.save(commit=commit)
        return instance

    def update(self, commit=True, **kwargs):
        normalized_data = self.__class__._validate_and_normalize(
            kwargs, is_update=True, instance_id=self.id
        )
        for key, value in normalized_data.items():
            if hasattr(self, key):
                setattr(self, key, value)
        if commit:
            self.save()
        return self

    @classmethod
    def get_all(cls, include_relations=False):
        return lifecycle.get_all(cls, include_relations=include_relations)

    @classmethod
    def count(cls, **filters):
        from app.utils.tenant_context import apply_tenant_filter

        query = apply_tenant_filter(cls.query, cls)
        if filters:
            query = query.filter_by(**filters)
        return query.count()

    @classmethod
    def search(cls, search_term, fields=None, limit=50):
        return lifecycle.search(cls, search_term, fields=fields, limit=limit)

    @classmethod
    def get_stats(cls):
        return lifecycle.get_stats(cls)
