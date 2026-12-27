"""Helpers de formato regional es-CO y tablas compactas para PDF."""

from __future__ import annotations

from app.services.export_excel_helpers import _fmt_date, _fmt_enum


def _fmt_num_co(value, decimals: int = 2) -> str:
    """Formatea un número usando separadores es-CO: 2.500.000,00."""
    formatted = f"{value:,.{decimals}f}"
    return formatted.replace(",", "\x00").replace(".", ",").replace("\x00", ".")


def _fmt_money_co(value) -> str:
    """Formatea un monto como moneda colombiana: $2.500.000,00."""
    return f"${_fmt_num_co(value, 2)}"


def _add_compact_table(pdf, title, headers, rows):
    """Renderiza una tabla compacta con salto de página y repetición de encabezado."""
    if pdf.get_y() > 240:
        pdf.add_page()
        pdf.set_y(34)

    pdf.set_font("Helvetica", "B", 9.5)
    pdf.set_text_color(22, 78, 38)
    pdf.cell(0, 6.5, title, ln=True)

    pdf.set_font("Helvetica", "B", 8)
    pdf.set_fill_color(22, 78, 38)
    pdf.set_text_color(255, 255, 255)
    pdf.set_draw_color(22, 78, 38)
    pdf.set_line_width(0.2)
    col_width = (pdf.w - 28) / len(headers)

    for h in headers:
        pdf.cell(col_width, 6.5, h, border=1, fill=True, align="C")
    pdf.ln()

    pdf.set_font("Helvetica", "", 8)
    pdf.set_draw_color(226, 232, 240)
    fill = False
    for row in rows:
        if pdf.get_y() > 265:
            pdf.add_page()
            pdf.set_y(34)
            pdf.set_font("Helvetica", "B", 8)
            pdf.set_fill_color(22, 78, 38)
            pdf.set_text_color(255, 255, 255)
            for h in headers:
                pdf.cell(col_width, 6.5, h, border=1, fill=True, align="C")
            pdf.ln()
            pdf.set_font("Helvetica", "", 8)

        pdf.set_fill_color(248, 252, 248) if fill else pdf.set_fill_color(255, 255, 255)
        pdf.set_text_color(35, 35, 35)

        for val in row:
            text = str(val)
            align = (
                "C"
                if "/" in text or "-" in text and len(text) == 10
                else "R"
                if "kg" in text or "$" in text
                else "L"
            )
            pdf.cell(col_width, 6, text, border="B", fill=True, align=align)
        pdf.ln()
        fill = not fill
    pdf.ln(3)


__all__ = [
    "_add_compact_table",
    "_fmt_date",
    "_fmt_enum",
    "_fmt_money_co",
    "_fmt_num_co",
]
