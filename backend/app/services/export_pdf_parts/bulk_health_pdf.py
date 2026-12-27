"""Generación de reporte PDF consolidado de lote sanitario."""

from __future__ import annotations

from datetime import datetime

from app.services.export_pdf_parts.formatting import (
    _add_compact_table,
    _fmt_date,
    _fmt_enum,
)


def _build_bulk_health_pdf(animal_ids):
    """Genera un PDF consolidado con las fichas sanitarias del lote indicado."""
    from fpdf import FPDF
    from app.models.animalDiseases import AnimalDiseases
    from app.models.animals import Animals
    from app.models.control import Control
    from app.models.treatments import Treatments
    from app.models.vaccinations import Vaccinations

    class PDF(FPDF):
        def header(self):
            self.set_fill_color(22, 78, 38)
            self.rect(0, 0, 210, 28, style="F")
            self.set_fill_color(46, 125, 50)
            self.rect(0, 28, 210, 2, style="F")

            self.set_xy(14, 6)
            self.set_font("Helvetica", "B", 15)
            self.set_text_color(255, 255, 255)
            self.cell(100, 6, "HACIENDA VILLA LUZ", new_x="RIGHT", new_y="TOP")

            self.set_xy(14, 14)
            self.set_font("Helvetica", "B", 8)
            self.set_text_color(200, 230, 201)
            self.cell(
                100,
                5,
                "REPORTE CONSOLIDADO DE LOTE SANITARIO",
                new_x="RIGHT",
                new_y="TOP",
            )

            self.set_xy(115, 6)
            self.set_font("Helvetica", "B", 9)
            self.set_text_color(255, 255, 255)
            self.cell(
                81,
                6,
                "CONTROL VETERINARIO",
                align="R",
                new_x="LEFT",
                new_y="NEXT",
            )

            self.set_x(115)
            self.set_font("Helvetica", "", 7.5)
            self.set_text_color(200, 230, 201)
            self.cell(
                81,
                5,
                f"Emisión: {datetime.now().strftime('%d/%m/%Y %H:%M')}",
                align="R",
                new_x="LEFT",
                new_y="NEXT",
            )

            self.set_x(115)
            self.set_font("Helvetica", "I", 7)
            self.set_text_color(220, 240, 220)
            self.cell(81, 4, f"Lote: {len(animal_ids)} animales evaluados", align="R")

            self.set_y(34)

        def footer(self):
            self.set_y(-16)
            self.set_font("Helvetica", "I", 7.5)
            self.set_text_color(128, 128, 128)
            self.set_draw_color(224, 224, 224)
            self.set_line_width(0.3)
            self.line(14, self.get_y(), 196, self.get_y())
            self.ln(2)
            self.cell(
                110,
                5,
                "Hacienda Villa Luz · Control de Sanidad e Historial Clínico",
                align="L",
            )
            self.cell(
                0,
                5,
                f"Página {self.page_no()} de {self.alias_nb_pages() or '{nb}'}",
                align="R",
            )

    pdf = PDF()
    pdf.alias_nb_pages()
    pdf.set_auto_page_break(auto=True, margin=20)

    for a_id in animal_ids:
        animal = Animals.get_by_id(a_id)
        if not animal:
            continue

        pdf.add_page()
        pdf.set_y(34)

        controls = (
            Control.query.filter_by(animal_id=a_id)
            .order_by(Control.checkup_date.desc())
            .limit(10)
            .all()
        )
        vaccinations = (
            Vaccinations.query.filter_by(animal_id=a_id)
            .order_by(Vaccinations.vaccination_date.desc())
            .limit(10)
            .all()
        )
        treatments = (
            Treatments.query.filter_by(animal_id=a_id)
            .order_by(Treatments.treatment_date.desc())
            .limit(10)
            .all()
        )
        # Se preserva la consulta histórica aunque no se tabule en este resumen.
        _diseases = (
            AnimalDiseases.query.filter_by(animal_id=a_id)
            .order_by(AnimalDiseases.diagnosis_date.desc())
            .limit(10)
            .all()
        )

        start_y = pdf.get_y()
        pdf.set_fill_color(248, 251, 248)
        pdf.set_draw_color(200, 220, 200)
        pdf.set_line_width(0.3)
        pdf.rect(14, start_y, 182, 22, "DF")

        pdf.set_xy(18, start_y + 3)
        pdf.set_font("Helvetica", "B", 11)
        pdf.set_text_color(22, 78, 38)
        pdf.cell(85, 5, f"FICHA SANITARIA: {animal.record or f'ID-{animal.id}'}")

        pdf.set_font("Helvetica", "B", 8.5)
        pdf.set_text_color(71, 85, 105)
        pdf.cell(20, 5, "Estado:")
        pdf.set_font("Helvetica", "B", 8.5)
        if animal.status and animal.status.value == "Vivo":
            pdf.set_text_color(22, 101, 52)
        else:
            pdf.set_text_color(185, 28, 28)
        pdf.cell(60, 5, animal.status.value if animal.status else "Vivo", ln=True)

        y = start_y + 9
        pdf.set_xy(18, y)
        pdf.set_font("Helvetica", "B", 8)
        pdf.set_text_color(71, 85, 105)
        pdf.cell(16, 5, "Raza:")
        pdf.set_font("Helvetica", "", 8)
        pdf.set_text_color(15, 23, 42)
        pdf.cell(40, 5, str(animal.breed.name if animal.breed else "N/A"))

        pdf.set_font("Helvetica", "B", 8)
        pdf.set_text_color(71, 85, 105)
        pdf.cell(14, 5, "Sexo:")
        pdf.set_font("Helvetica", "", 8)
        pdf.set_text_color(15, 23, 42)
        pdf.cell(30, 5, animal.sex.value if animal.sex else "N/A")

        pdf.set_font("Helvetica", "B", 8)
        pdf.set_text_color(71, 85, 105)
        pdf.cell(14, 5, "Peso:")
        pdf.set_font("Helvetica", "", 8)
        pdf.set_text_color(15, 23, 42)
        pdf.cell(26, 5, f"{animal.weight:.1f} kg" if animal.weight is not None else "-")

        pdf.set_font("Helvetica", "B", 8)
        pdf.set_text_color(71, 85, 105)
        pdf.cell(14, 5, "Edad:")
        pdf.set_font("Helvetica", "", 8)
        pdf.set_text_color(15, 23, 42)
        pdf.cell(
            20,
            5,
            f"{animal.age_in_months} meses" if animal.age_in_months else "-",
            ln=True,
        )

        pdf.set_y(start_y + 26)

        if controls:
            _add_compact_table(
                pdf,
                "Últimos Controles de Salud y Pesaje",
                ["Fecha", "Estado de Salud", "Peso Corporal"],
                [
                    [
                        _fmt_date(c.checkup_date),
                        _fmt_enum(c.health_status),
                        f"{c.weight:.1f} kg" if c.weight is not None else "-",
                    ]
                    for c in controls
                ],
            )

        if vaccinations:
            _add_compact_table(
                pdf,
                "Historial de Vacunación",
                ["Fecha", "Vacuna Aplicada", "Dosis Administrada"],
                [
                    [
                        _fmt_date(v.vaccination_date),
                        v.vaccines.name if v.vaccines else "N/A",
                        str(v.dose or "-"),
                    ]
                    for v in vaccinations
                ],
            )

        if treatments:
            _add_compact_table(
                pdf,
                "Tratamientos Médicos y Medicación",
                ["Fecha", "Medicamento / Principio", "Dosis"],
                [
                    [
                        _fmt_date(t.treatment_date),
                        t.medication.name if t.medication else "N/A",
                        str(t.dose or "-"),
                    ]
                    for t in treatments
                ],
            )

    return bytes(pdf.output())
