"""Tarjetas de encabezado, resumen, fotografía y genealogía de ficha sanitaria."""

from __future__ import annotations

import os
from datetime import date

from app.services.export_pdf_parts.formatting import _fmt_date, _fmt_enum
from app.services.export_pdf_parts.media import prepare_pdf_image, resolve_image_path


def create_health_pdf_document():
    """Construye el documento FPDF con cabecera y pie institucional de ficha."""
    from fpdf import FPDF

    class PDF(FPDF):
        def header(self):
            self.set_fill_color(27, 94, 32)
            self.rect(0, 0, 210, 28, style="F")

            self.set_xy(15, 6)
            self.set_font("Helvetica", "B", 15)
            self.set_text_color(255, 255, 255)
            self.cell(0, 6, "FINCA VILLA LUZ", new_x="LMARGIN", new_y="NEXT")

            self.set_x(15)
            self.set_font("Helvetica", "B", 10)
            self.set_text_color(200, 230, 201)
            self.cell(
                0,
                5,
                "FICHA GANADERA DE CONTROL SANITARIO",
                new_x="LMARGIN",
                new_y="NEXT",
            )
            self.ln(7)

        def footer(self):
            self.set_y(-15)
            self.set_font("Helvetica", "I", 8)
            self.set_text_color(128, 128, 128)
            self.set_draw_color(224, 224, 224)
            self.set_line_width(0.3)
            self.line(15, self.get_y(), 195, self.get_y())
            self.ln(2)
            self.set_x(15)
            self.cell(
                0,
                10,
                f"Página {self.page_no()} | Finca Villa Luz | Generado el {date.today().strftime('%d/%m/%Y')}",
                align="C",
            )

    pdf = PDF()
    pdf.set_auto_page_break(auto=True, margin=20)
    pdf.add_page()
    pdf.set_margins(15, 28, 15)
    pdf.set_y(32)
    return pdf


def render_summary_and_photo(pdf, animal) -> None:
    """Renderiza la tarjeta de datos generales y el recuadro fotográfico."""
    start_y = pdf.get_y()
    card_height = 68

    pdf.set_fill_color(241, 248, 233)
    pdf.rect(15, start_y, 120, card_height, style="F")
    pdf.set_draw_color(197, 225, 165)
    pdf.set_line_width(0.5)
    pdf.rect(15, start_y, 120, card_height, style="D")

    pdf.set_xy(18, start_y + 4)
    pdf.set_font("Helvetica", "B", 12)
    pdf.set_text_color(27, 94, 32)
    pdf.cell(0, 6, f"Datos Generales | {animal.record}", new_x="LMARGIN", new_y="NEXT")
    pdf.ln(1)
    pdf.set_text_color(33, 33, 33)

    hi = animal.health_indicator
    hi_label = "ESTABLE"
    hi_color = (46, 125, 50)
    if hi == "critical":
        hi_label = "CRÍTICO"
        hi_color = (198, 40, 40)
    elif hi == "warning":
        hi_label = "ADVERTENCIA"
        hi_color = (255, 143, 0)

    potrero = getattr(animal, "current_field_name", "Sin potrero")
    info_rows = [
        [
            ("Código:", animal.record),
            ("Raza:", animal.breed.name if animal.breed else "-"),
        ],
        [
            ("Sexo:", _fmt_enum(animal.sex)),
            ("Edad:", f"{animal.age_in_months} meses" if animal.age_in_months else "-"),
        ],
        [
            ("Peso:", f"{animal.weight:.1f} kg" if animal.weight is not None else "-"),
            ("Estado:", _fmt_enum(animal.status)),
        ],
        [("Potrero:", potrero), ("Salud:", hi_label)],
    ]

    for row in info_rows:
        pdf.set_x(18)
        label1, val1 = row[0]
        pdf.set_font("Helvetica", "B", 9)
        pdf.cell(18, 6, label1)
        pdf.set_font("Helvetica", "", 9)
        if label1 == "Potrero:" and len(str(val1)) > 16:
            val1 = str(val1)[:14] + ".."
        pdf.cell(38, 6, str(val1))

        label2, val2 = row[1]
        pdf.set_font("Helvetica", "B", 9)
        pdf.cell(15, 6, label2)
        if label2 == "Salud:":
            pdf.set_font("Helvetica", "B", 9)
            pdf.set_text_color(*hi_color)
            pdf.cell(30, 6, val2)
            pdf.set_text_color(33, 33, 33)
        else:
            pdf.set_font("Helvetica", "", 9)
            if label2 == "Raza:" and len(str(val2)) > 16:
                val2 = str(val2)[:14] + ".."
            pdf.cell(30, 6, str(val2))
        pdf.ln(6.5)

    photo_rendered = False
    primary_image = animal.images.filter_by(is_primary=True).first()
    if not primary_image:
        primary_image = animal.images.first()

    photo_x = 140
    photo_w = 55

    if primary_image and primary_image.filepath:
        full_path = resolve_image_path(primary_image.filepath)
        if full_path:
            image_path, temp_path = prepare_pdf_image(full_path)
            try:
                pdf.set_draw_color(197, 225, 165)
                pdf.set_line_width(0.5)
                pdf.rect(photo_x, start_y, photo_w, card_height, style="D")
                pdf.image(
                    image_path,
                    x=photo_x + 1,
                    y=start_y + 1,
                    w=photo_w - 2,
                    h=card_height - 2,
                )
                photo_rendered = True
            except Exception:
                pass
            finally:
                if temp_path:
                    try:
                        os.remove(temp_path)
                    except OSError:
                        pass

    if not photo_rendered:
        pdf.set_fill_color(245, 245, 245)
        pdf.set_draw_color(224, 224, 224)
        pdf.set_line_width(0.5)
        pdf.rect(photo_x, start_y, photo_w, card_height, style="FD")
        pdf.set_xy(photo_x, start_y + (card_height / 2) - 6)
        pdf.set_font("Helvetica", "I", 9)
        pdf.set_text_color(128, 128, 128)
        pdf.cell(photo_w, 5, "Sin Registro", ln=1, align="C")
        pdf.set_x(photo_x)
        pdf.cell(photo_w, 5, "Fotográfico", ln=1, align="C")

    pdf.set_y(start_y + card_height + 5)


def render_genealogy_and_reproduction(pdf, animal) -> None:
    """Renderiza el bloque doble de genealogía y datos reproductivos/adicionales."""
    from app.models.animals import Sex

    pdf.set_font("Helvetica", "B", 11)
    pdf.set_text_color(27, 94, 32)
    pdf.cell(0, 7, "Genealogía y Reproducción", new_x="LMARGIN", new_y="NEXT")

    pdf.set_draw_color(220, 230, 220)
    pdf.set_line_width(0.5)
    pdf.line(15, pdf.get_y(), 195, pdf.get_y())
    pdf.ln(2.5)

    gen_y = pdf.get_y()
    gen_height = 25

    pdf.set_fill_color(252, 252, 252)
    pdf.set_draw_color(235, 235, 235)
    pdf.rect(15, gen_y, 87, gen_height, style="FD")

    pdf.set_xy(18, gen_y + 3)
    pdf.set_font("Helvetica", "B", 9)
    pdf.set_text_color(100, 100, 100)
    pdf.cell(81, 4, "GENEALOGÍA", new_x="LMARGIN", new_y="NEXT")

    father_record = animal.father.record if animal.father else "No registrado"
    mother_record = animal.mother.record if animal.mother else "No registrada"

    pdf.set_x(18)
    pdf.set_font("Helvetica", "B", 9)
    pdf.set_text_color(33, 33, 33)
    pdf.cell(20, 6, "Padre:")
    pdf.set_font("Helvetica", "", 9)
    pdf.cell(61, 6, father_record, new_x="LMARGIN", new_y="NEXT")

    pdf.set_x(18)
    pdf.set_font("Helvetica", "B", 9)
    pdf.cell(20, 6, "Madre:")
    pdf.set_font("Helvetica", "", 9)
    pdf.cell(61, 6, mother_record)

    pdf.rect(108, gen_y, 87, gen_height, style="FD")
    pdf.set_xy(111, gen_y + 3)
    pdf.set_font("Helvetica", "B", 9)
    pdf.set_text_color(100, 100, 100)

    if (
        animal.sex == Sex.Hembra
        or str(animal.sex) == "Sex.Hembra"
        or str(animal.sex) == "Hembra"
    ):
        pdf.cell(81, 4, "DATOS REPRODUCTIVOS", new_x="LMARGIN", new_y="NEXT")
        preg_status = "Preñada" if animal.is_pregnant else "Vacía / No Preñada"
        lact_status = "En Lactancia" if animal.is_lactating else "Seca"
        calving_str = (
            _fmt_date(animal.last_calving_date) if animal.last_calving_date else "-"
        )
        pdf.set_x(111)
        pdf.set_font("Helvetica", "B", 9)
        pdf.set_text_color(33, 33, 33)
        pdf.cell(32, 6, "Estado Gestación:")
        pdf.set_font("Helvetica", "", 9)
        pdf.cell(49, 6, preg_status, new_x="LMARGIN", new_y="NEXT")

        pdf.set_x(111)
        pdf.set_font("Helvetica", "B", 9)
        pdf.cell(32, 6, "Lactancia / Últ. Parto:")
        pdf.set_font("Helvetica", "", 9)
        pdf.cell(49, 6, f"{lact_status} ({calving_str})")
    else:
        pdf.cell(81, 4, "DATOS ADICIONALES (MACHO)", new_x="LMARGIN", new_y="NEXT")
        entry_str = _fmt_date(animal.entry_date) if animal.entry_date else "-"
        purchase_str = (
            _fmt_date(animal.purchase_date)
            if animal.purchase_date
            else "Nacimiento en Finca"
        )
        pdf.set_x(111)
        pdf.set_font("Helvetica", "B", 9)
        pdf.set_text_color(33, 33, 33)
        pdf.cell(30, 6, "F. de Ingreso:")
        pdf.set_font("Helvetica", "", 9)
        pdf.cell(51, 6, entry_str, new_x="LMARGIN", new_y="NEXT")

        pdf.set_x(111)
        pdf.set_font("Helvetica", "B", 9)
        pdf.cell(30, 6, "Adquisición:")
        pdf.set_font("Helvetica", "", 9)
        pdf.cell(51, 6, purchase_str)

    pdf.set_y(gen_y + gen_height + 5)
