"""Reportes PDF comparativos multi-finca y detallados por predio."""

from __future__ import annotations

from datetime import datetime

from app.services.export_pdf_parts.formatting import (
    _fmt_date,
    _fmt_money_co,
    _fmt_num_co,
)


def _build_multi_finca_general_pdf(fincas_data, user_fullname):
    """Genera el reporte PDF comparativo consolidado de varias fincas."""
    from fpdf import FPDF

    class PDF(FPDF):
        def header(self):
            self.set_font("Helvetica", "B", 16)
            self.set_text_color(31, 107, 53)
            self.cell(0, 10, "SISTEMA DE GESTIÓN FINCA DIGITAL", ln=True, align="C")
            self.set_font("Helvetica", "B", 12)
            self.set_text_color(100)
            self.cell(
                0, 8, "REPORTE COMPARATIVO GENERAL MULTI-FINCA", ln=True, align="C"
            )
            self.ln(5)

        def footer(self):
            self.set_y(-15)
            self.set_font("Helvetica", "I", 8)
            self.set_text_color(150)
            self.cell(
                0,
                10,
                f"Página {self.page_no()} | Generado el {datetime.now().strftime('%d/%m/%Y %H:%M')} por {user_fullname}",
                align="C",
            )

    pdf = PDF()
    pdf.set_auto_page_break(auto=True, margin=20)
    pdf.add_page()
    pdf.set_margins(15, 15, 15)

    pdf.set_font("Helvetica", "B", 12)
    pdf.set_text_color(0)
    pdf.cell(0, 8, "Resumen Consolidado", ln=True)
    pdf.ln(2)

    total_fincas = len(fincas_data)
    total_animals = sum(f["total_animals"] for f in fincas_data)
    total_milk = sum(f["total_milk"] for f in fincas_data)
    total_income = sum(f["total_income"] for f in fincas_data)
    total_expenses = sum(f["total_expenses"] for f in fincas_data)
    # Suma de los balances ya redondeados por finca, para que el consolidado
    # coincida al centavo con la columna "Neto" de la tabla de abajo.
    net_balance = sum(f["net_balance"] for f in fincas_data)

    pdf.set_font("Helvetica", "", 10)
    pdf.cell(45, 7, f"Total Fincas: {total_fincas}")
    pdf.cell(45, 7, f"Total Animales: {_fmt_num_co(total_animals, 0)}")
    pdf.cell(45, 7, f"Total Leche: {_fmt_num_co(total_milk, 1)} L")
    pdf.ln()
    pdf.cell(60, 7, f"Total Ingresos: {_fmt_money_co(total_income)}")
    pdf.cell(60, 7, f"Total Egresos: {_fmt_money_co(total_expenses)}")
    pdf.cell(60, 7, f"Balance Consolidado: {_fmt_money_co(net_balance)}")
    pdf.ln(10)

    pdf.set_font("Helvetica", "B", 12)
    pdf.cell(0, 8, "Tabla Comparativa de Fincas", ln=True)
    pdf.ln(2)

    headers = [
        "Finca",
        "Ubicación",
        "Animales",
        "Leche (L)",
        "Ingresos ($)",
        "Egresos ($)",
        "Neto ($)",
    ]
    col_widths = [35, 35, 20, 22, 23, 23, 22]

    pdf.set_font("Helvetica", "B", 9)
    pdf.set_fill_color(220, 240, 220)
    for h, w in zip(headers, col_widths):
        pdf.cell(w, 8, h, border=1, fill=True, align="C")
    pdf.ln()

    pdf.set_font("Helvetica", "", 8)
    for idx, f in enumerate(fincas_data):
        fill = idx % 2 == 0
        pdf.set_fill_color(248, 252, 248)

        finca_name = f["name"]
        location = f["location"]
        if len(finca_name) > 18:
            finca_name = finca_name[:16] + ".."
        if len(location) > 18:
            location = location[:16] + ".."

        pdf.cell(35, 7, finca_name, border=1, fill=fill)
        pdf.cell(35, 7, location, border=1, fill=fill)
        pdf.cell(
            20, 7, _fmt_num_co(f["total_animals"], 0), border=1, fill=fill, align="C"
        )
        pdf.cell(22, 7, _fmt_num_co(f["total_milk"], 1), border=1, fill=fill, align="R")
        pdf.cell(
            23, 7, _fmt_money_co(f["total_income"]), border=1, fill=fill, align="R"
        )
        pdf.cell(
            23, 7, _fmt_money_co(f["total_expenses"]), border=1, fill=fill, align="R"
        )
        pdf.cell(22, 7, _fmt_money_co(f["net_balance"]), border=1, fill=fill, align="R")
        pdf.ln()

    return bytes(pdf.output())


def _build_finca_detail_pdf(finca, stats, user_fullname):
    """Genera el reporte PDF detallado de inventario, KPIs y movimientos por finca."""
    from fpdf import FPDF

    class PDF(FPDF):
        def header(self):
            self.set_font("Helvetica", "B", 16)
            self.set_text_color(31, 107, 53)
            self.cell(
                0, 10, f"REPORTE DETALLADO - {finca.name.upper()}", ln=True, align="C"
            )
            self.set_font("Helvetica", "I", 10)
            self.set_text_color(100)
            nit_str = f"NIT: {finca.nit}" if finca.nit else ""
            ica_str = f"ICA: {finca.ica_registration}" if finca.ica_registration else ""
            loc_str = f"{finca.municipality or ''}, {finca.department or ''}".strip(
                ", "
            )
            self.cell(0, 6, f"{nit_str}  {ica_str}  |  {loc_str}", ln=True, align="C")
            self.ln(5)

        def footer(self):
            self.set_y(-15)
            self.set_font("Helvetica", "I", 8)
            self.set_text_color(150)
            self.cell(
                0,
                10,
                f"Página {self.page_no()} | Generado el {datetime.now().strftime('%d/%m/%Y %H:%M')} por {user_fullname}",
                align="C",
            )

    pdf = PDF()
    pdf.set_auto_page_break(auto=True, margin=20)
    pdf.add_page()
    pdf.set_margins(15, 15, 15)

    pdf.set_font("Helvetica", "B", 12)
    pdf.set_text_color(0)
    pdf.cell(0, 8, "Resumen de Inventario y KPIs", ln=True)
    pdf.ln(2)

    pdf.set_font("Helvetica", "B", 10)
    pdf.cell(45, 7, "Tipo de Finca:")
    pdf.set_font("Helvetica", "", 10)
    pdf.cell(45, 7, finca.type.value if finca.type else "Sin tipo")
    pdf.set_font("Helvetica", "B", 10)
    pdf.cell(45, 7, "Total Animales:")
    pdf.set_font("Helvetica", "", 10)
    pdf.cell(
        90,
        7,
        f"{_fmt_num_co(stats['total_animals'], 0)} "
        f"(Machos: {_fmt_num_co(stats['total_males'], 0)}, "
        f"Hembras: {_fmt_num_co(stats['total_females'], 0)})",
    )
    pdf.ln()

    pdf.set_font("Helvetica", "B", 10)
    pdf.cell(45, 7, "Total Potreros:")
    pdf.set_font("Helvetica", "", 10)
    pdf.cell(45, 7, f"{stats['total_fields']}")
    pdf.set_font("Helvetica", "B", 10)
    pdf.cell(45, 7, "Área Total:")
    pdf.set_font("Helvetica", "", 10)
    pdf.cell(45, 7, f"{_fmt_num_co(stats['total_area'], 2)} ha")
    pdf.ln()

    pdf.set_font("Helvetica", "B", 10)
    pdf.cell(45, 7, "Producción de Leche:")
    pdf.set_font("Helvetica", "", 10)
    pdf.cell(
        90,
        7,
        f"{_fmt_num_co(stats['total_milk'], 1)} L "
        f"(Promedio por ordeño registrado: {_fmt_num_co(stats['avg_milk'], 1)} L)",
    )
    pdf.ln(10)

    pdf.set_font("Helvetica", "B", 12)
    pdf.cell(0, 8, "Balance Financiero", ln=True)
    pdf.ln(2)

    net_balance = stats["net_balance"]
    pdf.set_font("Helvetica", "", 10)
    pdf.cell(60, 7, f"Total Ingresos: {_fmt_money_co(stats['total_income'])}")
    pdf.cell(60, 7, f"Total Egresos: {_fmt_money_co(stats['total_expenses'])}")

    pdf.set_font("Helvetica", "B", 10)
    pdf.set_text_color(0, 100, 0) if net_balance >= 0 else pdf.set_text_color(150, 0, 0)
    pdf.cell(60, 7, f"Balance Neto: {_fmt_money_co(net_balance)}")
    pdf.set_text_color(0)
    pdf.ln(10)

    pdf.set_font("Helvetica", "B", 12)
    pdf.cell(0, 8, "Últimos Movimientos Financieros (Recientes)", ln=True)
    pdf.ln(2)

    headers = ["Fecha", "Tipo", "Categoría", "Monto", "Descripción"]
    col_widths = [25, 25, 40, 30, 60]

    pdf.set_font("Helvetica", "B", 9)
    pdf.set_fill_color(220, 240, 220)
    for h, w in zip(headers, col_widths):
        pdf.cell(w, 8, h, border=1, fill=True, align="C")
    pdf.ln()

    pdf.set_font("Helvetica", "", 8)
    for idx, tx in enumerate(stats["recent_transactions"]):
        fill = idx % 2 == 0
        pdf.set_fill_color(248, 252, 248)

        desc = tx["description"]
        if len(desc) > 35:
            desc = desc[:32] + "..."

        pdf.cell(25, 7, _fmt_date(tx["date"]), border=1, fill=fill, align="C")
        pdf.cell(25, 7, tx["type"], border=1, fill=fill, align="C")
        pdf.cell(40, 7, tx["category"], border=1, fill=fill)
        pdf.cell(30, 7, _fmt_money_co(tx["amount"]), border=1, fill=fill, align="R")
        pdf.cell(60, 7, desc, border=1, fill=fill)
        pdf.ln()

    return bytes(pdf.output())
