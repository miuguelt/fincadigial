"""Pruebas unitarias de contrato e idempotencia para seed_knowledge_base."""

from __future__ import annotations

import app.utils.seed_kb_parts as parts
import app.utils.seed_knowledge_base as facade
from app.models.knowledge_base import (
    KBCalendario,
    KBOperador,
    KBRecomendacion,
    KBRegla,
)


def test_seed_kb_facade_reexports_all_symbols():
    for name in (
        "CALENDAR_EVENTS",
        "RECOMMENDATION_SPECS",
        "_cal",
        "_purge_reglas_de",
        "_rec",
        "_regla",
    ):
        assert getattr(facade, name) is getattr(parts, name)
    assert callable(facade.seed_knowledge_base)


def test_calendar_and_recommendation_specs_integrity():
    assert len(facade.CALENDAR_EVENTS) == 12
    cal_codes = [item["codigo"] for item in facade.CALENDAR_EVENTS]
    assert len(set(cal_codes)) == 12
    for item in facade.CALENDAR_EVENTS:
        assert {"codigo", "nombre", "desc", "tipo", "ob_ica", "sexo"} <= item.keys()

    assert len(facade.RECOMMENDATION_SPECS) == 29
    rec_codes = [item["codigo"] for item in facade.RECOMMENDATION_SPECS]
    assert len(set(rec_codes)) == 29
    for spec in facade.RECOMMENDATION_SPECS:
        assert {
            "codigo",
            "categoria",
            "titulo",
            "descripcion",
            "accion",
            "reglas",
        } <= spec.keys()
        assert spec["reglas"], f"{spec['codigo']} debe declarar al menos una regla"


def test_seed_knowledge_base_is_idempotent_and_purges_obsolete_rules(db_session):
    facade.seed_knowledge_base()
    cal_count_1 = KBCalendario.query.count()
    rec_count_1 = KBRecomendacion.query.count()
    rule_count_1 = KBRegla.query.count()

    assert cal_count_1 == 12
    assert rec_count_1 == 29
    assert rule_count_1 >= 35

    # Inyectar regla obsoleta en SAN-001 para verificar purga idempotente
    san001 = KBRecomendacion.query.filter_by(codigo="SAN-001").first()
    assert san001 is not None
    san001.reglas.append(
        KBRegla(
            campo_condicion="dias_desde_control",
            operador=KBOperador.GT,
            valor="15",
        )
    )
    db_session.session.commit()

    facade.seed_knowledge_base()
    assert KBCalendario.query.count() == cal_count_1
    assert KBRecomendacion.query.count() == rec_count_1
    assert KBRegla.query.count() == rule_count_1

    san001_after = KBRecomendacion.query.filter_by(codigo="SAN-001").first()
    campos = {r.campo_condicion for r in san001_after.reglas}
    assert "dias_desde_control" not in campos
    assert "dias_desde_desparasitacion" in campos
