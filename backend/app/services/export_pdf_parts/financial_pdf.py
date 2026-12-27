"""Generación del estado financiero consolidado en PDF."""

from __future__ import annotations

from datetime import datetime

from app.services.export_pdf_parts.formatting import (
    _fmt_date,
    _fmt_enum,
    _fmt_money_co,
)


def _build_financial_pdf(finca, txs, total_income, total_expenses):
    """Genera el PDF del balance financiero consolidado de una finca."""
    from fpdf import FPDF

    class PDF(FPDF):
        def header(self):
            self.set_fill_color(22, 78, 38)
            self.rect(0, 0, 210, 32, "F")
            self.set_fill_color(46, 125, 50)
            self.rect(0, 32, 210, 2.5, "F")

            self.set_xy(14, 7)
            self.set_font("Helvetica", "B", 18)
            self.set_text_color(255, 255, 255)
            self.cell(100, 8, "HACIENDA VILLA LUZ", new_x="RIGHT", new_y="TOP")

            self.set_xy(14, 16)
            self.set_font("Helvetica", "B", 8)
            self.set_text_color(200, 230, 201)
            self.cell(
                100,
                5,
                "SISTEMA DE GESTION GANADERA INTELIGENTE",
                new_x="RIGHT",
                new_y="TOP",
            )

            self.set_xy(14, 22)
            self.set_font("Helvetica", "", 7.5)
            self.set_text_color(220, 240, 220)
            self.cell(
                100,
                5,
                f"Predio: {finca.name.upper()} | Registro Contable Oficial",
                new_x="RIGHT",
                new_y="TOP",
            )

            self.set_xy(115, 7)
            self.set_font("Helvetica", "B", 11)
            self.set_text_color(255, 255, 255)
            self.cell(
                81,
                7,
                "ESTADO FINANCIERO CONSOLIDADO",
                align="R",
                new_x="LEFT",
                new_y="NEXT",
            )

            now_str = datetime.now().strftime("%d/%m/%Y %H:%M")
            self.set_x(115)
            self.set_font("Helvetica", "", 8)
            self.set_text_color(200, 230, 201)
            self.cell(
                81, 5, f"Emisión: {now_str}", align="R", new_x="LEFT", new_y="NEXT"
            )

            self.set_x(115)
            self.set_font("Helvetica", "I", 7.5)
            self.set_text_color(220, 240, 220)
            self.cell(81, 5, "Documento Contable y Operativo", align="R")

            self.set_y(40)

        def footer(self):
            self.set_y(-18)
            self.set_font("Helvetica", "I", 7.5)
            self.set_text_color(120, 120, 120)
            self.set_draw_color(210, 215, 220)
            self.set_line_width(0.3)
            self.line(14, self.get_y(), 196, self.get_y())
            self.ln(2.5)
            self.cell(
                110,
                4.5,
                f"Hacienda Villa Luz · Finca: {finca.name} · Libro Oficial de Ingresos y Egresos",
                align="L",
            )
            self.cell(
                0,
                4.5,
                f"Página {self.page_no()} de {self.alias_nb_pages() or '{nb}'}",
                align="R",
                ln=True,
            )

    pdf = PDF()
    pdf.alias_nb_pages()
    pdf.set_auto_page_break(auto=True, margin=22)
    pdf.add_page()

    pdf.set_font("Helvetica", "B", 13)
    pdf.set_text_color(22, 78, 38)
    pdf.cell(0, 7, "RESUMEN DE BALANCE Y LIQUIDEZ OPERATIVA", ln=True)

    start_y = pdf.get_y() + 2
    balance = total_income - total_expenses

    pdf.set_fill_color(22, 78, 38) if balance >= 0 else pdf.set_fill_color(185, 28, 28)
    pdf.rect(14, start_y, 88, 25, "F")
    pdf.set_xy(18, start_y + 4)
    pdf.set_font("Helvetica", "B", 8)
    pdf.set_text_color(200, 230, 201)
    pdf.cell(80, 4, "BALANCE NETO DISPONIBLE:")
    pdf.set_xy(18, start_y + 11)
    pdf.set_font("Helvetica", "B", 15)
    pdf.set_text_color(255, 255, 255)
    pdf.cell(80, 8, _fmt_money_co(balance))

    pdf.set_fill_color(248, 251, 248)
    pdf.set_draw_color(200, 220, 200)
    pdf.rect(106, start_y, 90, 25, "DF")

    pdf.set_xy(110, start_y + 3)
    pdf.set_font("Helvetica", "B", 8)
    pdf.set_text_color(22, 101, 52)
    pdf.cell(42, 5, "Total Ingresos:")
    pdf.set_font("Helvetica", "B", 9)
    pdf.cell(40, 5, _fmt_money_co(total_income), align="R", ln=True)

    pdf.set_xy(110, start_y + 11)
    pdf.set_font("Helvetica", "B", 8)
    pdf.set_text_color(185, 28, 28)
    pdf.cell(42, 5, "Total Egresos:")
    pdf.set_font("Helvetica", "B", 9)
    pdf.cell(40, 5, _fmt_money_co(total_expenses), align="R", ln=True)

    pdf.set_xy(110, start_y + 18)
    pdf.set_font("Helvetica", "", 7)
    pdf.set_text_color(100, 116, 139)
    pdf.cell(82, 4, f"Transacciones en periodo: {len(txs)} movimientos", align="R")

    pdf.set_y(start_y + 32)

    pdf.set_font("Helvetica", "B", 11)
    pdf.set_text_color(22, 78, 38)
    pdf.cell(0, 7, "DETALLE CRONOLOGICO DE TRANSACCIONES", ln=True)

    headers = ["Fecha", "Tipo", "Categoría", "Monto", "Descripción"]
    col_widths = [26, 24, 42, 34, 56]

    pdf.set_font("Helvetica", "B", 8.5)
    pdf.set_fill_color(22, 78, 38)
    pdf.set_text_color(255, 255, 255)
    pdf.set_draw_color(22, 78, 38)
    for h, w in zip(headers, col_widths):
        pdf.cell(w, 8, h, border=1, fill=True, align="C")
    pdf.ln()

    pdf.set_font("Helvetica", "", 8)
    pdf.set_draw_color(226, 232, 240)
    fill = False

    for t in txs:
        if pdf.get_y() > 255:
            pdf.add_page()
            pdf.set_font("Helvetica", "B", 8.5)
            pdf.set_fill_color(22, 78, 38)
            pdf.set_text_color(255, 255, 255)
            for h, w in zip(headers, col_widths):
                pdf.cell(w, 8, h, border=1, fill=True, align="C")
            pdf.ln()
            pdf.set_font("Helvetica", "", 8)

        pdf.set_fill_color(248, 252, 248) if fill else pdf.set_fill_color(255, 255, 255)
        pdf.set_text_color(35, 35, 35)

        tx_type_str = _fmt_enum(t.transaction_type)
        is_inc = "ingreso" in tx_type_str.lower()
        desc = getattr(t, "description", None) or "-"
        if len(desc) > 35:
            desc = desc[:32] + "..."

        pdf.cell(26, 7, _fmt_date(t.date), border="B", fill=True, align="C")
        if is_inc:
            pdf.set_text_color(22, 101, 52)
            pdf.set_font("Helvetica", "B", 8)
        else:
            pdf.set_text_color(185, 28, 28)
            pdf.set_font("Helvetica", "B", 8)
        pdf.cell(24, 7, tx_type_str, border="B", fill=True, align="C")

        pdf.set_font("Helvetica", "", 8)
        pdf.set_text_color(35, 35, 35)
        pdf.cell(42, 7, _fmt_enum(t.category), border="B", fill=True)
        pdf.cell(34, 7, _fmt_money_co(t.amount), border="B", fill=True, align="R")
        pdf.cell(56, 7, desc, border="B", fill=True)
        pdf.ln()
        fill = not fill

    y = pdf.get_y() + 10
    if y > 240:
        pdf.add_page()
        y = 50

    pdf.set_draw_color(100, 116, 139)
    pdf.set_line_width(0.4)
    pdf.line(25, y, 90, y)
    pdf.set_xy(25, y + 2)
    pdf.set_font("Helvetica", "B", 8.5)
    pdf.set_text_color(30, 41, 59)
    pdf.cell(65, 4.5, "Firma Administrador / Contador", align="C", ln=True)

    pdf.line(120, y, 185, y)
    pdf.set_xy(120, y + 2)
    pdf.set_font("Helvetica", "B", 8.5)
    pdf.set_text_color(30, 41, 59)
    pdf.cell(65, 4.5, "Firma Propietario / Gerente", align="C", ln=True)

    return bytes(pdf.output())
