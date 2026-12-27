"""Generación de la ficha ganadera sanitaria individual en PDF."""

from __future__ import annotations

from app.services.export_pdf_parts.formatting import _fmt_date, _fmt_enum
from app.services.export_pdf_parts.health_pdf_cards import (
    create_health_pdf_document,
    render_genealogy_and_reproduction,
    render_summary_and_photo,
)


def _render_event_section(pdf, title, rows, col_headers, col_widths) -> None:
    """Renderiza una sección tabular de eventos sanitarios con paginación."""
    if pdf.get_y() > 240:
        pdf.add_page()

    pdf.set_font("Helvetica", "B", 11)
    pdf.set_text_color(27, 94, 32)
    pdf.cell(0, 8, f"{title} ({len(rows)} registros)", new_x="LMARGIN", new_y="NEXT")
    pdf.set_text_color(33, 33, 33)

    if not rows:
        pdf.set_font("Helvetica", "I", 9)
        pdf.set_text_color(117, 117, 117)
        pdf.cell(
            0,
            6,
            "Sin registros históricos registrados.",
            new_x="LMARGIN",
            new_y="NEXT",
        )
        pdf.set_text_color(33, 33, 33)
        pdf.ln(2.5)
        return

    pdf.set_font("Helvetica", "B", 9)
    pdf.set_fill_color(27, 94, 32)
    pdf.set_text_color(255, 255, 255)
    pdf.set_draw_color(27, 94, 32)
    pdf.set_line_width(0.3)
    for h, w in zip(col_headers, col_widths):
        pdf.cell(w, 7, h, border=1, fill=True, align="C")
    pdf.ln()

    pdf.set_font("Helvetica", "", 9)
    pdf.set_text_color(33, 33, 33)
    pdf.set_draw_color(224, 224, 224)

    for idx, row in enumerate(rows):
        if pdf.get_y() > 270:
            pdf.add_page()
            pdf.set_font("Helvetica", "B", 9)
            pdf.set_fill_color(27, 94, 32)
            pdf.set_text_color(255, 255, 255)
            pdf.set_draw_color(27, 94, 32)
            for h, w in zip(col_headers, col_widths):
                pdf.cell(w, 7, h, border=1, fill=True, align="C")
            pdf.ln()
            pdf.set_font("Helvetica", "", 9)
            pdf.set_text_color(33, 33, 33)
            pdf.set_draw_color(224, 224, 224)

        fill = idx % 2 == 0
        pdf.set_fill_color(248, 252, 248)
        for val, w in zip(row, col_widths):
            text = str(val)
            max_chars = int(w * 0.45)
            if len(text) > max_chars:
                text = text[: max_chars - 2] + ".."
            pdf.cell(
                w,
                6,
                text,
                border="B",
                fill=fill,
                align="C" if "/" in text or "kg" in text or "cm" in text else "L",
            )
        pdf.ln()
    pdf.ln(3.5)


def _build_health_pdf(
    animal, controls, vaccinations, treatments, diseases, progress=None
):
    """Genera el PDF completo de la ficha sanitaria individual de un animal."""
    pdf = create_health_pdf_document()
    render_summary_and_photo(pdf, animal)
    render_genealogy_and_reproduction(pdf, animal)

    _render_event_section(
        pdf,
        "Controles Veterinarios / Pesajes",
        [
            [
                _fmt_date(c.checkup_date),
                _fmt_enum(c.health_status),
                f"{c.weight:.1f} kg" if c.weight is not None else "-",
                f"{c.height:.1f} cm" if c.height is not None else "-",
                c.description or "Sin observaciones",
            ]
            for c in controls
        ],
        ["Fecha", "Estado", "Peso", "Talla", "Observaciones Checkup"],
        [25, 25, 20, 20, 90],
    )

    _render_event_section(
        pdf,
        "Historial de Vacunación",
        [
            [
                _fmt_date(v.vaccination_date),
                v.vaccines.name if v.vaccines else "-",
                _fmt_enum(v.vaccines.type) if v.vaccines else "-",
                v.instructor.fullname if v.instructor else "-",
            ]
            for v in vaccinations
        ],
        ["Fecha", "Vacuna Aplicada", "Tipo Vacuna", "Instructor Responsable"],
        [25, 55, 45, 55],
    )

    _render_event_section(
        pdf,
        "Tratamientos Médicos Suministrados",
        [
            [
                _fmt_date(t.treatment_date),
                t.description or "-",
                t.frequency or "-",
                t.dosis or "-",
                t.observations or "-",
            ]
            for t in treatments
        ],
        ["Fecha", "Descripción Tratamiento", "Frecuencia", "Dosis", "Observaciones"],
        [22, 53, 30, 30, 45],
    )

    if progress:
        rows = []
        for p in progress:
            disease_name = (
                p.episode.disease.name if p.episode and p.episode.disease else "-"
            )
            observation = p.observation or ""
            if observation and disease_name != "-":
                observation = f"{disease_name}: {observation}"
            rows.append(
                [
                    _fmt_date(p.progress_date),
                    f"{p.weight} kg" if p.weight is not None else "-",
                    f"{p.temperature} °C" if p.temperature is not None else "-",
                    p.status or "-",
                    observation,
                ]
            )
        _render_event_section(
            pdf,
            "Seguimiento Clínico del Caso (Avances)",
            rows,
            ["Fecha", "Peso", "Temp", "Estado", "Observación"],
            [25, 22, 22, 32, 79],
        )

    _render_event_section(
        pdf,
        "Historial de Diagnósticos / Enfermedades",
        [
            [
                _fmt_date(d.diagnosis_date),
                d.disease.name if d.disease else "-",
                d.status or "-",
                d.severity or "-",
                _fmt_date(d.recovery_date) if d.recovery_date else "En curso",
                d.notes or "-",
            ]
            for d in diseases
        ],
        [
            "Fecha",
            "Diagnóstico / Enfermedad",
            "Estado actual",
            "Gravedad",
            "Alta",
            "Notas Veterinarias",
        ],
        [24, 48, 26, 20, 20, 42],
    )

    return bytes(pdf.output())
