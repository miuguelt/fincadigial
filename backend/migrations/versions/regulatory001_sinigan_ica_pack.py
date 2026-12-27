"""Crea tablas del pack regulatorio ICA/SINIGAN V6 y columnas aditivas.

Revision ID: regulatory001_sinigan_ica_pack
Revises: perf004_core_finca_indexes
"""

from alembic import op
import sqlalchemy as sa


revision = "regulatory001_sinigan_ica_pack"
down_revision = "perf004_core_finca_indexes"
branch_labels = None
depends_on = None


def _base_columns() -> list[sa.Column]:
    return [
        sa.Column(
            "created_at",
            sa.DateTime(),
            nullable=False,
            server_default=sa.text("CURRENT_TIMESTAMP"),
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(),
            nullable=False,
            server_default=sa.text("CURRENT_TIMESTAMP"),
        ),
        sa.Column("version_id", sa.Integer(), nullable=False, server_default="1"),
        sa.Column(
            "is_deleted",
            sa.Boolean(),
            nullable=False,
            server_default=sa.text("false"),
        ),
        sa.Column("deleted_at", sa.DateTime(), nullable=True),
        sa.Column("created_by", sa.Integer(), nullable=True),
        sa.Column("updated_by", sa.Integer(), nullable=True),
    ]


def _index_exists(inspector, table_name: str, index_name: str) -> bool:
    if not inspector.has_table(table_name):
        return False
    return index_name in {idx["name"] for idx in inspector.get_indexes(table_name)}


def _column_exists(inspector, table_name: str, column_name: str) -> bool:
    if not inspector.has_table(table_name):
        return False
    return column_name in {col["name"] for col in inspector.get_columns(table_name)}


def upgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)

    # 1. Bóveda de documentos privados
    if not inspector.has_table("regulatory_documents"):
        op.create_table(
            "regulatory_documents",
            sa.Column("id", sa.Integer(), primary_key=True, autoincrement=True),
            sa.Column("finca_id", sa.Integer(), sa.ForeignKey("finca.id"), nullable=False),
            sa.Column("doc_type", sa.String(length=40), nullable=False),
            sa.Column("original_filename", sa.String(length=255), nullable=False),
            sa.Column("storage_key", sa.String(length=500), nullable=False, unique=True),
            sa.Column("mime_type", sa.String(length=100), nullable=False),
            sa.Column("size_bytes", sa.Integer(), nullable=False),
            sa.Column("sha256_hash", sa.String(length=64), nullable=False),
            sa.Column("uploaded_by", sa.Integer(), sa.ForeignKey("user.id"), nullable=True),
            sa.Column(
                "uploaded_at",
                sa.DateTime(),
                nullable=False,
                server_default=sa.text("CURRENT_TIMESTAMP"),
            ),
            sa.Column("expires_at", sa.Date(), nullable=True),
            *_base_columns(),
        )
        op.create_index(
            "ix_regulatory_docs_finca_type", "regulatory_documents", ["finca_id", "doc_type"]
        )
        op.create_index(
            "ix_regulatory_docs_finca_deleted", "regulatory_documents", ["finca_id", "is_deleted"]
        )
        op.create_index(
            "ix_regulatory_docs_finca_hash", "regulatory_documents", ["finca_id", "sha256_hash"]
        )

    # 2. Perfil regulatorio predial (RSPP 1:1 con finca)
    if not inspector.has_table("farm_regulatory_profiles"):
        op.create_table(
            "farm_regulatory_profiles",
            sa.Column("id", sa.Integer(), primary_key=True, autoincrement=True),
            sa.Column(
                "finca_id",
                sa.Integer(),
                sa.ForeignKey("finca.id"),
                nullable=False,
                unique=True,
            ),
            sa.Column("rspp_code", sa.String(length=12), nullable=True),
            sa.Column(
                "rspp_status",
                sa.String(length=20),
                nullable=False,
                server_default="EN_TRAMITE",
            ),
            sa.Column("rspp_issued_at", sa.Date(), nullable=True),
            sa.Column("rspp_expires_at", sa.Date(), nullable=True),
            sa.Column("ica_office", sa.String(length=120), nullable=True),
            sa.Column("municipality_dane_code", sa.String(length=5), nullable=True),
            sa.Column("holder_name", sa.String(length=150), nullable=True),
            sa.Column("holder_document_type", sa.String(length=20), nullable=True),
            sa.Column("holder_document_number", sa.String(length=40), nullable=True),
            sa.Column(
                "rspp_document_id",
                sa.Integer(),
                sa.ForeignKey("regulatory_documents.id"),
                nullable=True,
            ),
            *_base_columns(),
        )
        op.create_index(
            "ix_farm_reg_profiles_rspp_code", "farm_regulatory_profiles", ["rspp_code"]
        )
        op.create_index(
            "ix_farm_reg_profiles_finca_status",
            "farm_regulatory_profiles",
            ["finca_id", "rspp_status"],
        )

    # 3. Hierros / marcas municipales
    if not inspector.has_table("farm_brands"):
        op.create_table(
            "farm_brands",
            sa.Column("id", sa.Integer(), primary_key=True, autoincrement=True),
            sa.Column("finca_id", sa.Integer(), sa.ForeignKey("finca.id"), nullable=False),
            sa.Column("brand_name", sa.String(length=150), nullable=False),
            sa.Column("registration_number", sa.String(length=80), nullable=True),
            sa.Column("municipality", sa.String(length=100), nullable=True),
            sa.Column("department", sa.String(length=100), nullable=True),
            sa.Column("authority_office", sa.String(length=150), nullable=True),
            sa.Column("registered_at", sa.Date(), nullable=True),
            sa.Column("expires_at", sa.Date(), nullable=True),
            sa.Column(
                "is_active",
                sa.Boolean(),
                nullable=False,
                server_default=sa.text("true"),
            ),
            sa.Column(
                "document_id",
                sa.Integer(),
                sa.ForeignKey("regulatory_documents.id"),
                nullable=True,
            ),
            *_base_columns(),
        )
        op.create_index("ix_farm_brands_finca_active", "farm_brands", ["finca_id", "is_active"])
        op.create_index(
            "ix_farm_brands_registration_number", "farm_brands", ["registration_number"]
        )

    # 4. Ciclos oficiales RUV / APNV
    if not inspector.has_table("ruv_cycles"):
        op.create_table(
            "ruv_cycles",
            sa.Column("id", sa.Integer(), primary_key=True, autoincrement=True),
            sa.Column("finca_id", sa.Integer(), sa.ForeignKey("finca.id"), nullable=False),
            sa.Column("ruv_number", sa.String(length=50), nullable=False),
            sa.Column("cycle_code", sa.String(length=30), nullable=True),
            sa.Column(
                "record_type",
                sa.String(length=10),
                nullable=False,
                server_default="RUV",
            ),
            sa.Column("vaccinated_at", sa.Date(), nullable=True),
            sa.Column("next_cycle_due_at", sa.Date(), nullable=True),
            sa.Column("executing_entity", sa.String(length=150), nullable=True),
            sa.Column("bovine_count", sa.Integer(), nullable=True),
            sa.Column("buffalo_count", sa.Integer(), nullable=True),
            sa.Column("declared_inventory_total", sa.Integer(), nullable=True),
            sa.Column(
                "document_id",
                sa.Integer(),
                sa.ForeignKey("regulatory_documents.id"),
                nullable=True,
            ),
            sa.Column("notes", sa.String(length=500), nullable=True),
            sa.UniqueConstraint("finca_id", "ruv_number", name="uq_ruv_cycles_finca_number"),
            *_base_columns(),
        )
        op.create_index(
            "ix_ruv_cycles_finca_next_due", "ruv_cycles", ["finca_id", "next_cycle_due_at"]
        )
        op.create_index(
            "ix_ruv_cycles_finca_cycle_code", "ruv_cycles", ["finca_id", "cycle_code"]
        )

    # 5. Lotes de conciliación SINIGAN V6
    if not inspector.has_table("sinigan_reconciliation_batches"):
        op.create_table(
            "sinigan_reconciliation_batches",
            sa.Column("id", sa.Integer(), primary_key=True, autoincrement=True),
            sa.Column("finca_id", sa.Integer(), sa.ForeignKey("finca.id"), nullable=False),
            sa.Column(
                "source_document_id",
                sa.Integer(),
                sa.ForeignKey("regulatory_documents.id"),
                nullable=True,
            ),
            sa.Column("source_format", sa.String(length=10), nullable=False),
            sa.Column(
                "status",
                sa.String(length=20),
                nullable=False,
                server_default="PARSED",
            ),
            sa.Column("total_rows", sa.Integer(), nullable=False, server_default="0"),
            sa.Column("matched_count", sa.Integer(), nullable=False, server_default="0"),
            sa.Column("mismatch_count", sa.Integer(), nullable=False, server_default="0"),
            sa.Column("missing_local_count", sa.Integer(), nullable=False, server_default="0"),
            sa.Column("missing_official_count", sa.Integer(), nullable=False, server_default="0"),
            sa.Column("uploaded_by", sa.Integer(), sa.ForeignKey("user.id"), nullable=True),
            sa.Column("applied_by", sa.Integer(), sa.ForeignKey("user.id"), nullable=True),
            sa.Column("applied_at", sa.DateTime(), nullable=True),
            *_base_columns(),
        )
        op.create_index(
            "ix_sinigan_recon_batches_finca_status",
            "sinigan_reconciliation_batches",
            ["finca_id", "status"],
        )

    # 6. Ítems de conciliación SINIGAN V6
    if not inspector.has_table("sinigan_reconciliation_items"):
        op.create_table(
            "sinigan_reconciliation_items",
            sa.Column("id", sa.Integer(), primary_key=True, autoincrement=True),
            sa.Column(
                "batch_id",
                sa.Integer(),
                sa.ForeignKey("sinigan_reconciliation_batches.id", ondelete="CASCADE"),
                nullable=False,
            ),
            sa.Column("row_number", sa.Integer(), nullable=False),
            sa.Column("official_code", sa.String(length=80), nullable=True),
            sa.Column(
                "animal_id",
                sa.Integer(),
                sa.ForeignKey("animals.id", ondelete="SET NULL"),
                nullable=True,
            ),
            sa.Column("match_status", sa.String(length=24), nullable=False),
            sa.Column("raw_payload", sa.JSON(), nullable=True),
            sa.Column("diff_payload", sa.JSON(), nullable=True),
            sa.Column(
                "resolution",
                sa.String(length=24),
                nullable=False,
                server_default="PENDING",
            ),
            sa.Column("resolved_by", sa.Integer(), sa.ForeignKey("user.id"), nullable=True),
            sa.Column("resolved_at", sa.DateTime(), nullable=True),
            *_base_columns(),
        )
        op.create_index(
            "ix_sinigan_recon_items_batch_match",
            "sinigan_reconciliation_items",
            ["batch_id", "match_status"],
        )
        op.create_index(
            "ix_sinigan_recon_items_batch_resolution",
            "sinigan_reconciliation_items",
            ["batch_id", "resolution"],
        )
        op.create_index(
            "ix_sinigan_recon_items_official_code",
            "sinigan_reconciliation_items",
            ["official_code"],
        )
        op.create_index(
            "ix_sinigan_recon_items_animal_id",
            "sinigan_reconciliation_items",
            ["animal_id"],
        )

    # 7. Columnas aditivas en animal_movements
    if inspector.has_table("animal_movements"):
        missing_mov_cols = [
            (
                "movement_status",
                sa.Column(
                    "movement_status",
                    sa.String(length=20),
                    nullable=False,
                    server_default="RADICADO",
                ),
                None,
            ),
            ("bono_venta_numero", sa.Column("bono_venta_numero", sa.String(length=60), nullable=True), None),
            ("bono_venta_fecha", sa.Column("bono_venta_fecha", sa.Date(), nullable=True), None),
            (
                "ruv_cycle_id",
                sa.Column("ruv_cycle_id", sa.Integer(), nullable=True),
                ("fk_animal_movements_ruv_cycle_id", "ruv_cycles", ["ruv_cycle_id"], ["id"]),
            ),
            (
                "gsmi_document_id",
                sa.Column("gsmi_document_id", sa.Integer(), nullable=True),
                (
                    "fk_animal_movements_gsmi_document_id",
                    "regulatory_documents",
                    ["gsmi_document_id"],
                    ["id"],
                ),
            ),
            (
                "bono_document_id",
                sa.Column("bono_document_id", sa.Integer(), nullable=True),
                (
                    "fk_animal_movements_bono_document_id",
                    "regulatory_documents",
                    ["bono_document_id"],
                    ["id"],
                ),
            ),
        ]
        to_add = [item for item in missing_mov_cols if not _column_exists(inspector, "animal_movements", item[0])]
        if to_add:
            with op.batch_alter_table("animal_movements") as batch_op:
                for _, col, fk in to_add:
                    batch_op.add_column(col)
                    if fk is not None:
                        batch_op.create_foreign_key(*fk)
        if not _index_exists(inspector, "animal_movements", "ix_movements_finca_status"):
            op.create_index(
                "ix_movements_finca_status",
                "animal_movements",
                ["finca_origen_id", "movement_status"],
            )

    # 8. Columnas aditivas en animal_transfers
    if inspector.has_table("animal_transfers"):
        missing_tr_cols = [
            ("bono_venta_numero", sa.Column("bono_venta_numero", sa.String(length=60), nullable=True), None),
            ("bono_venta_fecha", sa.Column("bono_venta_fecha", sa.Date(), nullable=True), None),
            (
                "bono_document_id",
                sa.Column("bono_document_id", sa.Integer(), nullable=True),
                (
                    "fk_animal_transfers_bono_document_id",
                    "regulatory_documents",
                    ["bono_document_id"],
                    ["id"],
                ),
            ),
        ]
        to_add_tr = [item for item in missing_tr_cols if not _column_exists(inspector, "animal_transfers", item[0])]
        if to_add_tr:
            with op.batch_alter_table("animal_transfers") as batch_op:
                for _, col, fk in to_add_tr:
                    batch_op.add_column(col)
                    if fk is not None:
                        batch_op.create_foreign_key(*fk)


def downgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)

    if inspector.has_table("animal_transfers"):
        with op.batch_alter_table("animal_transfers") as batch_op:
            existing_fks = {fk.get("name") for fk in inspector.get_foreign_keys("animal_transfers")}
            if "fk_animal_transfers_bono_document_id" in existing_fks:
                batch_op.drop_constraint("fk_animal_transfers_bono_document_id", type_="foreignkey")
            for col in ("bono_document_id", "bono_venta_fecha", "bono_venta_numero"):
                if _column_exists(inspector, "animal_transfers", col):
                    batch_op.drop_column(col)

    if inspector.has_table("animal_movements"):
        if _index_exists(inspector, "animal_movements", "ix_movements_finca_status"):
            op.drop_index("ix_movements_finca_status", table_name="animal_movements")
        with op.batch_alter_table("animal_movements") as batch_op:
            existing_fks = {fk.get("name") for fk in inspector.get_foreign_keys("animal_movements")}
            for fk_name in (
                "fk_animal_movements_bono_document_id",
                "fk_animal_movements_gsmi_document_id",
                "fk_animal_movements_ruv_cycle_id",
            ):
                if fk_name in existing_fks:
                    batch_op.drop_constraint(fk_name, type_="foreignkey")
            for col in (
                "bono_document_id",
                "gsmi_document_id",
                "ruv_cycle_id",
                "bono_venta_fecha",
                "bono_venta_numero",
                "movement_status",
            ):
                if _column_exists(inspector, "animal_movements", col):
                    batch_op.drop_column(col)

    for table_name in (
        "sinigan_reconciliation_items",
        "sinigan_reconciliation_batches",
        "ruv_cycles",
        "farm_brands",
        "farm_regulatory_profiles",
        "regulatory_documents",
    ):
        if inspector.has_table(table_name):
            op.drop_table(table_name)
