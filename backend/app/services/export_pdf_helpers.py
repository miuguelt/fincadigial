"""Fachada compatible de helpers de exportación PDF para ``exports_namespace``.

La implementación se organiza en submódulos cohesivos bajo
``app.services.export_pdf_parts`` preservando íntegramente las firmas y
símbolos públicos históricos.
"""

from app.services.export_pdf_parts import (
    _add_compact_table,
    _build_bulk_health_pdf,
    _build_financial_pdf,
    _build_finca_detail_pdf,
    _build_health_pdf,
    _build_multi_finca_general_pdf,
    _fmt_date,
    _fmt_enum,
    _fmt_money_co,
    _fmt_num_co,
)

__all__ = [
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
]
