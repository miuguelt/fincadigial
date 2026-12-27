"""Submódulos cohesivos de lógica para el modelo ORM ``Animals``.

El esquema SQLAlchemy (columnas, índices, constraints, relaciones y enums)
permanece intacto en ``app.models.animals``; estos mixins encapsulan cálculos,
ciclo de vida, serialización, consultas, paginación y operaciones por lote.
"""

from app.models.animals_parts.batch_ops import AnimalBatchOpsMixin
from app.models.animals_parts.computed_properties import AnimalComputedPropertiesMixin
from app.models.animals_parts.lifecycle import AnimalLifecycleMixin
from app.models.animals_parts.pagination import AnimalPaginationMixin
from app.models.animals_parts.queries import AnimalQueryMixin
from app.models.animals_parts.serialization import AnimalSerializationMixin

__all__ = [
    "AnimalBatchOpsMixin",
    "AnimalComputedPropertiesMixin",
    "AnimalLifecycleMixin",
    "AnimalPaginationMixin",
    "AnimalQueryMixin",
    "AnimalSerializationMixin",
]
