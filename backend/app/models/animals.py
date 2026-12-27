"""Modelo ORM ``Animals`` (fachada canónica).

El esquema SQLAlchemy (columnas, índices, constraints, relaciones y enums)
permanece definido aquí; la lógica cohesiva de cálculos, ciclo de vida,
serialización, consultas, paginación y lotes reside en ``app.models.animals_parts``.
"""

from datetime import date
import enum

from app import db
from app.models.animals_parts import (
    AnimalBatchOpsMixin,
    AnimalComputedPropertiesMixin,
    AnimalLifecycleMixin,
    AnimalPaginationMixin,
    AnimalQueryMixin,
    AnimalSerializationMixin,
)
from app.models.base_model import BaseModel
from app.models.electronic_id_mixin import ElectronicIdMixin


class Sex(enum.Enum):
    """Enumeración para el sexo de los animales"""

    Hembra = "Hembra"
    Macho = "Macho"

    @classmethod
    def get_choices(cls):
        return [(choice.value, choice.value) for choice in cls]

    def __str__(self):
        """Devuelve el valor como string para facilitar la conversión"""
        return str(self.value)

    def __repr__(self):
        """Representación detallada para debug"""
        return f"{self.__class__.__name__}.{self.name}"


class AnimalStatus(enum.Enum):
    """Enumeración para el estado de los animales"""

    Vivo = "Vivo"
    Vendido = "Vendido"
    Muerto = "Muerto"

    @classmethod
    def get_choices(cls):
        return [(choice.value, choice.value) for choice in cls]

    def __str__(self):
        """Devuelve el valor como string para facilitar la conversión"""
        return str(self.value)

    def __repr__(self):
        """Representación detallada para debug"""
        return f"{self.__class__.__name__}.{self.name}"


class Animals(
    AnimalLifecycleMixin,
    AnimalComputedPropertiesMixin,
    AnimalSerializationMixin,
    AnimalQueryMixin,
    AnimalPaginationMixin,
    AnimalBatchOpsMixin,
    BaseModel,
    ElectronicIdMixin,
):
    """Modelo para animales optimizado para namespaces - Multi-tenant"""

    __tablename__ = "animals"
    __table_args__ = (
        db.Index("ix_animals_breeds_status", "breeds_id", "status"),
        db.Index("ix_animals_created_at", "created_at"),
        db.Index("ix_animals_updated_at", "updated_at"),
        db.Index("ix_animals_finca_id", "finca_id"),
        db.Index("ix_animals_finca_status", "finca_id", "status"),
        db.Index("ix_animals_birth_date", "birth_date"),
        db.Index("ix_animals_weight", "weight"),
        db.Index(
            "ix_animals_pregnant_true",
            "id",
            postgresql_where=db.text("is_pregnant IS TRUE"),
        ),
        db.Index(
            "ix_animals_lactating_true",
            "id",
            postgresql_where=db.text("is_lactating IS TRUE"),
        ),
        db.UniqueConstraint("record", "finca_id", name="uq_animals_record_finca"),
    )

    id = db.Column(db.Integer, primary_key=True)
    sex = db.Column(db.Enum(Sex), nullable=False)
    birth_date = db.Column(db.Date, nullable=False)
    weight = db.Column(db.Float, nullable=False)
    record = db.Column(db.String(255), nullable=False)
    qr_code = db.Column(db.String(100), unique=True, nullable=True)
    status = db.Column(db.Enum(AnimalStatus), default=AnimalStatus.Vivo)

    # Campos Regulatorios (ICA/SENA)
    entry_date = db.Column(db.Date, nullable=True, default=date.today)
    purchase_date = db.Column(db.Date, nullable=True)
    sale_date = db.Column(db.Date, nullable=True)
    exit_date = db.Column(db.Date, nullable=True)
    exit_reason = db.Column(db.String(255), nullable=True)

    # Foreign Keys
    finca_id = db.Column(db.Integer, db.ForeignKey("finca.id"), nullable=False)
    breeds_id = db.Column(db.Integer, db.ForeignKey("breeds.id"), nullable=False)
    idFather = db.Column(db.Integer, db.ForeignKey("animals.id"), nullable=True)
    idMother = db.Column(db.Integer, db.ForeignKey("animals.id"), nullable=True)

    # Genealogía profunda
    idFatherFather = db.Column(db.Integer, db.ForeignKey("animals.id"), nullable=True)
    idFatherMother = db.Column(db.Integer, db.ForeignKey("animals.id"), nullable=True)
    idMotherFather = db.Column(db.Integer, db.ForeignKey("animals.id"), nullable=True)
    idMotherMother = db.Column(db.Integer, db.ForeignKey("animals.id"), nullable=True)

    # Estados Reproductivos
    is_pregnant = db.Column(db.Boolean, default=False)
    is_lactating = db.Column(db.Boolean, default=False)
    last_calving_date = db.Column(db.Date, nullable=True)

    # Configuración específica para namespaces
    _namespace_fields = [
        "id",
        "record",
        "qr_code",
        *ElectronicIdMixin.ELECTRONIC_ID_FIELDS,
        "sex",
        "birth_date",
        "weight",
        "status",
        "finca_id",
        "breeds_id",
        "idFather",
        "idMother",
        "idFatherFather",
        "idFatherMother",
        "idMotherFather",
        "idMotherMother",
        "is_pregnant",
        "is_lactating",
        "last_calving_date",
        "entry_date",
        "purchase_date",
        "sale_date",
        "exit_date",
        "exit_reason",
        "animal_uid",
        "official_code",
        "official_identity_status",
        "identification_due_at",
        "pending_alerts_count",
        "current_field_id",
        "current_field_name",
        "created_at",
        "updated_at",
    ]
    _namespace_relations = {
        "breed": {"fields": ["id", "name", "species_id"], "depth": 1},
        "father": {"fields": ["id", "record", "sex"], "depth": 1},
        "mother": {"fields": ["id", "record", "sex"], "depth": 1},
        "treatments": {"fields": ["id", "treatment_date", "medication_id"], "depth": 1},
        "vaccinations": {
            "fields": ["id", "vaccination_date", "vaccine_id"],
            "depth": 1,
        },
        "diseases": {"fields": ["id", "disease_id", "diagnosis_date"], "depth": 1},
        "controls": {"fields": ["id", "checkup_date", "weight", "height"], "depth": 1},
        "images": {"fields": ["id", "filename", "filepath", "is_primary"], "depth": 1},
    }
    _searchable_fields = [
        "record",
        "qr_code",
        "nfc_uid",
        "lf_tag_code",
        "exit_reason",
    ]
    _filterable_fields = [
        "id",
        "sex",
        "status",
        "breeds_id",
        "birth_date",
        "weight",
        "created_at",
        "idFather",
        "idMother",
        "is_pregnant",
        "is_lactating",
        "destetar",
        "bajo_peso",
    ]
    _sortable_fields = [
        "id",
        "record",
        "birth_date",
        "weight",
        "created_at",
        "updated_at",
    ]
    _required_fields = ["sex", "birth_date", "weight", "record", "breeds_id"]
    _unique_fields = ["record"]
    _enum_fields = {"sex": Sex, "status": AnimalStatus}
    _input_aliases = {"father_id": "idFather", "mother_id": "idMother"}
    _field_mapping = {
        "idFather": "father_id",
        "idMother": "mother_id",
        "animals_id": "animal_id",
    }

    # Relaciones optimizadas
    finca = db.relationship("Finca", backref="animals", lazy="selectin")
    breed = db.relationship("Breeds", back_populates="animals", lazy="selectin")
    father = db.relationship(
        "Animals", remote_side=[id], foreign_keys=[idFather], lazy="joined"
    )
    mother = db.relationship(
        "Animals", remote_side=[id], foreign_keys=[idMother], lazy="joined"
    )

    treatments = db.relationship(
        "Treatments",
        back_populates="animals",
        lazy="dynamic",
        cascade="all, delete-orphan",
    )
    vaccinations = db.relationship(
        "Vaccinations",
        back_populates="animals",
        lazy="dynamic",
        cascade="all, delete-orphan",
    )
    diseases = db.relationship(
        "AnimalDiseases",
        back_populates="animal",
        lazy="dynamic",
        cascade="all, delete-orphan",
    )
    controls = db.relationship(
        "Control",
        back_populates="animals",
        lazy="dynamic",
        order_by="desc(Control.checkup_date)",
        cascade="all, delete-orphan",
    )
    genetic_improvements = db.relationship(
        "GeneticImprovements",
        back_populates="animals",
        lazy="dynamic",
        cascade="all, delete-orphan",
    )
    animal_fields = db.relationship(
        "AnimalFields",
        back_populates="animal",
        lazy="dynamic",
        cascade="all, delete-orphan",
    )
    images = db.relationship(
        "AnimalImages",
        back_populates="animal",
        lazy="dynamic",
        cascade="all, delete-orphan",
    )
    alerts = db.relationship(
        "AnimalAlert",
        back_populates="animal",
        lazy="dynamic",
        cascade="all, delete-orphan",
    )
    alert_configs = db.relationship(
        "AnimalAlertConfig",
        back_populates="animal",
        lazy="dynamic",
        cascade="all, delete-orphan",
    )
    health_history = db.relationship(
        "AnimalHealthHistory",
        back_populates="animal",
        lazy="dynamic",
        cascade="all, delete-orphan",
    )
    production_metrics = db.relationship(
        "AnimalProductionMetrics",
        back_populates="animal",
        lazy="dynamic",
        cascade="all, delete-orphan",
    )
    identity = db.relationship(
        "AnimalIdentity",
        back_populates="animal",
        uselist=False,
        lazy="selectin",
        passive_deletes=True,
    )

    def __repr__(self):
        return f"<Animal {self.id}: {self.record}>"
