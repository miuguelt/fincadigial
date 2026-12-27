"""Modelos regulatorios prediales para cumplimiento ICA / SINIGAN V6.

Agrupa bóveda de documentos privados con hash SHA-256, perfil RSPP por finca,
hierros o marcas municipales, ciclos oficiales RUV/APNV y staging de lotes de
conciliación contra exportaciones descargadas de SINIGAN V6.
"""

from __future__ import annotations

import enum
from datetime import UTC, datetime

from app import db
from app.models.base_model import BaseModel


class RegulatoryDocumentType(enum.Enum):
    """Tipos de soporte documental regulatorio admitidos por finca."""

    RSPP = "RSPP"
    HIERRO = "HIERRO"
    RUV = "RUV"
    APNV = "APNV"
    GSMI = "GSMI"
    BONO_VENTA = "BONO_VENTA"
    DIN_SOPORTE = "DIN_SOPORTE"
    CONCILIACION_SINIGAN = "CONCILIACION_SINIGAN"
    OTRO = "OTRO"


class RsppStatus(enum.Enum):
    """Estado operativo del Registro Sanitario de Predio Pecuario (RSPP)."""

    ACTIVO = "ACTIVO"
    EN_TRAMITE = "EN_TRAMITE"
    VENCIDO = "VENCIDO"
    SUSPENDIDO = "SUSPENDIDO"


class RuvRecordType(enum.Enum):
    """Tipo de acta oficial de vacunación."""

    RUV = "RUV"
    APNV = "APNV"


class ReconciliationSourceFormat(enum.Enum):
    """Formato de archivo fuente cargado para conciliación SINIGAN."""

    CSV = "CSV"
    XLSX = "XLSX"


class ReconciliationBatchStatus(enum.Enum):
    """Estado del ciclo de vida de un lote de conciliación SINIGAN."""

    PARSED = "PARSED"
    REVIEWING = "REVIEWING"
    APPLIED = "APPLIED"
    CANCELLED = "CANCELLED"


class ReconciliationMatchStatus(enum.Enum):
    """Resultado de comparar una fila oficial contra el inventario local."""

    MATCH = "MATCH"
    MISMATCH = "MISMATCH"
    ONLY_IN_SINIGAN = "ONLY_IN_SINIGAN"
    ONLY_IN_VILLALUZ = "ONLY_IN_VILLALUZ"
    INVALID_ROW = "INVALID_ROW"


class ReconciliationResolution(enum.Enum):
    """Decisión humana registrada para cada fila de un lote de conciliación."""

    PENDING = "PENDING"
    ACCEPT_OFFICIAL = "ACCEPT_OFFICIAL"
    KEEP_LOCAL = "KEEP_LOCAL"
    CREATE_DRAFT_ANIMAL = "CREATE_DRAFT_ANIMAL"
    IGNORE = "IGNORE"


class RegulatoryDocument(BaseModel):
    """Bóveda de adjuntos regulatorios privados aislados por finca."""

    __tablename__ = "regulatory_documents"
    __table_args__ = (
        db.Index("ix_regulatory_docs_finca_type", "finca_id", "doc_type"),
        db.Index("ix_regulatory_docs_finca_deleted", "finca_id", "is_deleted"),
        db.Index("ix_regulatory_docs_finca_hash", "finca_id", "sha256_hash"),
    )

    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    finca_id = db.Column(db.Integer, db.ForeignKey("finca.id"), nullable=False)
    doc_type = db.Column(
        db.Enum(RegulatoryDocumentType, native_enum=False, length=40),
        nullable=False,
    )
    original_filename = db.Column(db.String(255), nullable=False)
    storage_key = db.Column(db.String(500), nullable=False, unique=True)
    mime_type = db.Column(db.String(100), nullable=False)
    size_bytes = db.Column(db.Integer, nullable=False)
    sha256_hash = db.Column(db.String(64), nullable=False)
    uploaded_by = db.Column(db.Integer, db.ForeignKey("user.id"), nullable=True)
    uploaded_at = db.Column(
        db.DateTime,
        nullable=False,
        default=lambda: datetime.now(UTC),
        server_default=db.func.now(),
    )
    expires_at = db.Column(db.Date, nullable=True)

    finca = db.relationship("Finca", lazy="selectin")
    uploader = db.relationship("User", foreign_keys=[uploaded_by], lazy="selectin")

    _namespace_fields = [
        "id",
        "finca_id",
        "doc_type",
        "original_filename",
        "mime_type",
        "size_bytes",
        "sha256_hash",
        "uploaded_by",
        "uploaded_at",
        "expires_at",
        "created_at",
        "updated_at",
    ]
    _enum_fields = {"doc_type": RegulatoryDocumentType}


class FarmRegulatoryProfile(BaseModel):
    """Perfil sanitario oficial (RSPP) asociado 1:1 con cada finca."""

    __tablename__ = "farm_regulatory_profiles"
    __table_args__ = (
        db.Index("ix_farm_reg_profiles_rspp_code", "rspp_code"),
        db.Index("ix_farm_reg_profiles_finca_status", "finca_id", "rspp_status"),
    )

    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    finca_id = db.Column(
        db.Integer, db.ForeignKey("finca.id"), nullable=False, unique=True
    )
    rspp_code = db.Column(db.String(12), nullable=True)
    rspp_status = db.Column(
        db.Enum(RsppStatus, native_enum=False, length=20),
        nullable=False,
        default=RsppStatus.EN_TRAMITE,
    )
    rspp_issued_at = db.Column(db.Date, nullable=True)
    rspp_expires_at = db.Column(db.Date, nullable=True)
    ica_office = db.Column(db.String(120), nullable=True)
    municipality_dane_code = db.Column(db.String(5), nullable=True)
    holder_name = db.Column(db.String(150), nullable=True)
    holder_document_type = db.Column(db.String(20), nullable=True)
    holder_document_number = db.Column(db.String(40), nullable=True)
    rspp_document_id = db.Column(
        db.Integer, db.ForeignKey("regulatory_documents.id"), nullable=True
    )

    finca = db.relationship("Finca", lazy="selectin")
    rspp_document = db.relationship(
        "RegulatoryDocument", foreign_keys=[rspp_document_id], lazy="selectin"
    )

    _namespace_fields = [
        "id",
        "finca_id",
        "rspp_code",
        "rspp_status",
        "rspp_issued_at",
        "rspp_expires_at",
        "ica_office",
        "municipality_dane_code",
        "holder_name",
        "holder_document_type",
        "holder_document_number",
        "rspp_document_id",
        "created_at",
        "updated_at",
    ]
    _enum_fields = {"rspp_status": RsppStatus}


class FarmBrand(BaseModel):
    """Hierro o marca quemada municipal registrada para el predio."""

    __tablename__ = "farm_brands"
    __table_args__ = (
        db.Index("ix_farm_brands_finca_active", "finca_id", "is_active"),
        db.Index("ix_farm_brands_registration_number", "registration_number"),
    )

    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    finca_id = db.Column(db.Integer, db.ForeignKey("finca.id"), nullable=False)
    brand_name = db.Column(db.String(150), nullable=False)
    registration_number = db.Column(db.String(80), nullable=True)
    municipality = db.Column(db.String(100), nullable=True)
    department = db.Column(db.String(100), nullable=True)
    authority_office = db.Column(db.String(150), nullable=True)
    registered_at = db.Column(db.Date, nullable=True)
    expires_at = db.Column(db.Date, nullable=True)
    is_active = db.Column(
        db.Boolean, nullable=False, default=True, server_default="true"
    )
    document_id = db.Column(
        db.Integer, db.ForeignKey("regulatory_documents.id"), nullable=True
    )

    finca = db.relationship("Finca", lazy="selectin")
    document = db.relationship(
        "RegulatoryDocument", foreign_keys=[document_id], lazy="selectin"
    )

    _namespace_fields = [
        "id",
        "finca_id",
        "brand_name",
        "registration_number",
        "municipality",
        "department",
        "authority_office",
        "registered_at",
        "expires_at",
        "is_active",
        "document_id",
        "created_at",
        "updated_at",
    ]


class RuvCycle(BaseModel):
    """Registro de ciclos oficiales de vacunación (RUV / APNV) por finca."""

    __tablename__ = "ruv_cycles"
    __table_args__ = (
        db.UniqueConstraint(
            "finca_id", "ruv_number", name="uq_ruv_cycles_finca_number"
        ),
        db.Index("ix_ruv_cycles_finca_next_due", "finca_id", "next_cycle_due_at"),
        db.Index("ix_ruv_cycles_finca_cycle_code", "finca_id", "cycle_code"),
    )

    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    finca_id = db.Column(db.Integer, db.ForeignKey("finca.id"), nullable=False)
    ruv_number = db.Column(db.String(50), nullable=False)
    cycle_code = db.Column(db.String(30), nullable=True)
    record_type = db.Column(
        db.Enum(RuvRecordType, native_enum=False, length=10),
        nullable=False,
        default=RuvRecordType.RUV,
    )
    vaccinated_at = db.Column(db.Date, nullable=True)
    next_cycle_due_at = db.Column(db.Date, nullable=True)
    executing_entity = db.Column(db.String(150), nullable=True)
    bovine_count = db.Column(db.Integer, nullable=True)
    buffalo_count = db.Column(db.Integer, nullable=True)
    declared_inventory_total = db.Column(db.Integer, nullable=True)
    document_id = db.Column(
        db.Integer, db.ForeignKey("regulatory_documents.id"), nullable=True
    )
    notes = db.Column(db.String(500), nullable=True)

    finca = db.relationship("Finca", lazy="selectin")
    document = db.relationship(
        "RegulatoryDocument", foreign_keys=[document_id], lazy="selectin"
    )

    _namespace_fields = [
        "id",
        "finca_id",
        "ruv_number",
        "cycle_code",
        "record_type",
        "vaccinated_at",
        "next_cycle_due_at",
        "executing_entity",
        "bovine_count",
        "buffalo_count",
        "declared_inventory_total",
        "document_id",
        "notes",
        "created_at",
        "updated_at",
    ]
    _enum_fields = {"record_type": RuvRecordType}


class SiniganReconciliationBatch(BaseModel):
    """Lote de staging para conciliar censos descargados de SINIGAN V6."""

    __tablename__ = "sinigan_reconciliation_batches"
    __table_args__ = (
        db.Index("ix_sinigan_recon_batches_finca_status", "finca_id", "status"),
    )

    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    finca_id = db.Column(db.Integer, db.ForeignKey("finca.id"), nullable=False)
    source_document_id = db.Column(
        db.Integer, db.ForeignKey("regulatory_documents.id"), nullable=True
    )
    source_format = db.Column(
        db.Enum(ReconciliationSourceFormat, native_enum=False, length=10),
        nullable=False,
    )
    status = db.Column(
        db.Enum(ReconciliationBatchStatus, native_enum=False, length=20),
        nullable=False,
        default=ReconciliationBatchStatus.PARSED,
    )
    total_rows = db.Column(db.Integer, nullable=False, default=0, server_default="0")
    matched_count = db.Column(db.Integer, nullable=False, default=0, server_default="0")
    mismatch_count = db.Column(
        db.Integer, nullable=False, default=0, server_default="0"
    )
    missing_local_count = db.Column(
        db.Integer, nullable=False, default=0, server_default="0"
    )
    missing_official_count = db.Column(
        db.Integer, nullable=False, default=0, server_default="0"
    )
    uploaded_by = db.Column(db.Integer, db.ForeignKey("user.id"), nullable=True)
    applied_by = db.Column(db.Integer, db.ForeignKey("user.id"), nullable=True)
    applied_at = db.Column(db.DateTime, nullable=True)

    finca = db.relationship("Finca", lazy="selectin")
    source_document = db.relationship(
        "RegulatoryDocument", foreign_keys=[source_document_id], lazy="selectin"
    )
    items = db.relationship(
        "SiniganReconciliationItem",
        back_populates="batch",
        cascade="all, delete-orphan",
        lazy="selectin",
    )

    _enum_fields = {
        "source_format": ReconciliationSourceFormat,
        "status": ReconciliationBatchStatus,
    }


class SiniganReconciliationItem(BaseModel):
    """Fila individual de comparación y resolución dentro de un lote SINIGAN."""

    __tablename__ = "sinigan_reconciliation_items"
    __table_args__ = (
        db.Index("ix_sinigan_recon_items_batch_match", "batch_id", "match_status"),
        db.Index("ix_sinigan_recon_items_batch_resolution", "batch_id", "resolution"),
        db.Index("ix_sinigan_recon_items_official_code", "official_code"),
        db.Index("ix_sinigan_recon_items_animal_id", "animal_id"),
    )

    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    batch_id = db.Column(
        db.Integer,
        db.ForeignKey("sinigan_reconciliation_batches.id", ondelete="CASCADE"),
        nullable=False,
    )
    row_number = db.Column(db.Integer, nullable=False)
    official_code = db.Column(db.String(80), nullable=True)
    animal_id = db.Column(
        db.Integer, db.ForeignKey("animals.id", ondelete="SET NULL"), nullable=True
    )
    match_status = db.Column(
        db.Enum(ReconciliationMatchStatus, native_enum=False, length=24),
        nullable=False,
    )
    raw_payload = db.Column(db.JSON, nullable=True)
    diff_payload = db.Column(db.JSON, nullable=True)
    resolution = db.Column(
        db.Enum(ReconciliationResolution, native_enum=False, length=24),
        nullable=False,
        default=ReconciliationResolution.PENDING,
    )
    resolved_by = db.Column(db.Integer, db.ForeignKey("user.id"), nullable=True)
    resolved_at = db.Column(db.DateTime, nullable=True)

    batch = db.relationship("SiniganReconciliationBatch", back_populates="items")
    animal = db.relationship("Animals", foreign_keys=[animal_id], lazy="selectin")

    _enum_fields = {
        "match_status": ReconciliationMatchStatus,
        "resolution": ReconciliationResolution,
    }
