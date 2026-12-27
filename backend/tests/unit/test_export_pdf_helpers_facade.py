"""Pruebas unitarias de contrato para la fachada export_pdf_helpers y sus submódulos."""

from __future__ import annotations

import inspect
from datetime import date
from enum import Enum
from types import SimpleNamespace

from fpdf import FPDF

import app.services.export_pdf_helpers as facade
import app.services.export_pdf_parts as parts
from app.models.animals import Sex
from app.services.export_pdf_parts.media import prepare_pdf_image, resolve_image_path


class _StatusEnum(Enum):
    VIVO = "Vivo"


class _FakeQuery:
    def __init__(self, items=None) -> None:
        self._items = list(items or [])

    def filter_by(self, **_kwargs):
        return self

    def first(self):
        return self._items[0] if self._items else None


def _make_animal(sex=Sex.Hembra, health_indicator="stable"):
    return SimpleNamespace(
        id=1,
        record="VL-001",
        breed=SimpleNamespace(name="Holstein"),
        sex=sex,
        age_in_months=36,
        weight=480.5,
        status=_StatusEnum.VIVO,
        health_indicator=health_indicator,
        current_field_name="Potrero Norte Con Nombre Muy Largo",
        images=_FakeQuery(),
        father=SimpleNamespace(record="VL-PADRE"),
        mother=SimpleNamespace(record="VL-MADRE"),
        is_pregnant=True,
        is_lactating=True,
        last_calving_date=date(2026, 2, 10),
        entry_date=date(2024, 1, 15),
        purchase_date=None,
    )


def _make_finca():
    return SimpleNamespace(
        name="Finca Villa Luz",
        nit="900.123.456-7",
        ica_registration="ICA-2026-001",
        municipality="Montería",
        department="Córdoba",
        type=_StatusEnum.VIVO,
    )


def test_facade_reexports_all_expected_symbols():
    expected = {
        "_add_compact_table",
        "_build_bulk_health_pdf",
        "_build_financial_pdf",
        "_build_finca_detail_pdf",
        "_build_health_pdf",
        "_build_multi_finca_general_pdf",
        "_fmt_date",
        "_fmt_enum",
        "_fmt_money_co",
        "_fmt_num_co",
    }
    assert set(facade.__all__) == expected
    for name in expected:
        assert getattr(facade, name) is getattr(parts, name)


def test_facade_preserves_public_signatures():
    assert list(inspect.signature(facade._fmt_num_co).parameters) == [
        "value",
        "decimals",
    ]
    assert list(inspect.signature(facade._fmt_money_co).parameters) == ["value"]
    assert list(inspect.signature(facade._build_bulk_health_pdf).parameters) == [
        "animal_ids"
    ]
    assert list(inspect.signature(facade._build_health_pdf).parameters) == [
        "animal",
        "controls",
        "vaccinations",
        "treatments",
        "diseases",
        "progress",
    ]
    assert list(inspect.signature(facade._build_financial_pdf).parameters) == [
        "finca",
        "txs",
        "total_income",
        "total_expenses",
    ]
    assert list(inspect.signature(facade._build_multi_finca_general_pdf).parameters) == [
        "fincas_data",
        "user_fullname",
    ]
    assert list(inspect.signature(facade._build_finca_detail_pdf).parameters) == [
        "finca",
        "stats",
        "user_fullname",
    ]


def test_formatting_helpers_use_es_co_separators():
    assert facade._fmt_num_co(2500000.5, 2) == "2.500.000,50"
    assert facade._fmt_num_co(1234, 0) == "1.234"
    assert facade._fmt_money_co(1500000) == "$1.500.000,00"


def test_add_compact_table_renders_and_paginates():
    pdf = FPDF()
    pdf.add_page()
    pdf.set_y(245)
    rows = [[f"0{i}/01/2026", "Normal", f"{100 + i}.0 kg"] for i in range(1, 5)]
    facade._add_compact_table(pdf, "Controles", ["Fecha", "Estado", "Peso"], rows)
    out = bytes(pdf.output())
    assert out.startswith(b"%PDF-")


def test_media_helpers_handle_empty_and_non_webp_paths():
    assert resolve_image_path(None) is None
    assert resolve_image_path("") is None
    assert prepare_pdf_image("foto.jpg") == ("foto.jpg", None)


def test_build_health_pdf_generates_valid_pdf_for_female_and_male():
    controls = [
        SimpleNamespace(
            checkup_date=date(2026, 3, 1),
            health_status=_StatusEnum.VIVO,
            weight=480.0,
            height=140.0,
            description="Control normal",
        )
    ]
    vaccinations = [
        SimpleNamespace(
            vaccination_date=date(2026, 3, 2),
            vaccines=SimpleNamespace(name="Aftosa", type="Obligatoria"),
            instructor=SimpleNamespace(fullname="Vet Demo"),
        )
    ]
    treatments = [
        SimpleNamespace(
            treatment_date=date(2026, 3, 3),
            description="Vitaminas",
            frequency="Única",
            dosis="10 ml",
            observations="Sin novedad",
        )
    ]
    diseases = [
        SimpleNamespace(
            diagnosis_date=date(2026, 3, 4),
            disease=SimpleNamespace(name="Mastitis"),
            status="Recuperada",
            severity="Leve",
            recovery_date=date(2026, 3, 10),
            notes="Evolución favorable",
        )
    ]
    progress = [
        SimpleNamespace(
            progress_date=date(2026, 3, 5),
            episode=SimpleNamespace(disease=SimpleNamespace(name="Mastitis")),
            weight=479.0,
            temperature=38.5,
            status="Mejorando",
            observation="Buena respuesta",
        )
    ]

    pdf_female = facade._build_health_pdf(
        _make_animal(sex=Sex.Hembra, health_indicator="critical"),
        controls,
        vaccinations,
        treatments,
        diseases,
        progress=progress,
    )
    pdf_male = facade._build_health_pdf(
        _make_animal(sex=Sex.Macho, health_indicator="warning"),
        [],
        [],
        [],
        [],
    )
    assert pdf_female.startswith(b"%PDF-")
    assert pdf_male.startswith(b"%PDF-")


def test_build_financial_and_finca_comparison_pdfs_generate_valid_pdf():
    finca = _make_finca()
    txs = [
        SimpleNamespace(
            date=date(2026, 4, 1),
            transaction_type="Ingreso",
            category="Venta leche",
            amount=1200000.0,
            description="Entrega quincenal con descripción extensa para truncado",
        ),
        SimpleNamespace(
            date=date(2026, 4, 2),
            transaction_type="Gasto",
            category="Insumos",
            amount=450000.0,
            description="Concentrado",
        ),
    ]
    fin_pdf = facade._build_financial_pdf(finca, txs, 1200000.0, 450000.0)
    assert fin_pdf.startswith(b"%PDF-")

    fincas_data = [
        {
            "name": "Finca Villa Luz Principal",
            "location": "Montería, Córdoba - Vereda",
            "total_animals": 42,
            "total_milk": 1850.5,
            "total_income": 3200000.0,
            "total_expenses": 1100000.0,
            "net_balance": 2100000.0,
        }
    ]
    multi_pdf = facade._build_multi_finca_general_pdf(fincas_data, "Admin Demo")
    assert multi_pdf.startswith(b"%PDF-")

    stats = {
        "total_animals": 42,
        "total_males": 10,
        "total_females": 32,
        "total_fields": 6,
        "total_area": 35.5,
        "total_milk": 1850.5,
        "avg_milk": 12.4,
        "total_income": 3200000.0,
        "total_expenses": 1100000.0,
        "net_balance": 2100000.0,
        "recent_transactions": [
            {
                "date": date(2026, 4, 1),
                "type": "Ingreso",
                "category": "Venta leche",
                "amount": 1200000.0,
                "description": "Entrega quincenal con descripción suficientemente larga",
            }
        ],
    }
    detail_pdf = facade._build_finca_detail_pdf(finca, stats, "Admin Demo")
    assert detail_pdf.startswith(b"%PDF-")
