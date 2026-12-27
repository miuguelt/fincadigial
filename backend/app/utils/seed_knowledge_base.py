"""Seed para la Base de Conocimiento Agropecuaria (Knowledge Base).

Basado en normativas ICA, FEDEGAN, SENA y protocolos veterinarios colombianos.
Versión 2.0 — datos y persistencia modularizados en ``app.utils.seed_kb_parts``.
"""

from __future__ import annotations

import logging

from app import db
from app.utils.seed_kb_parts import (
    CALENDAR_EVENTS,
    RECOMMENDATION_SPECS,
    _cal,
    _purge_reglas_de,
    _rec,
    _regla,
    apply_calendar_seed,
    apply_recommendations_seed,
)

logger = logging.getLogger("startup")


def seed_knowledge_base():
    """Puebla la KB con datos de ganadería colombiana. Idempotente."""
    try:
        logger.info("Iniciando carga de Base de Conocimiento v2.0 (ICA/FEDEGAN)...")
        apply_calendar_seed(CALENDAR_EVENTS)
        apply_recommendations_seed(RECOMMENDATION_SPECS)
        db.session.commit()
        logger.info(
            "✅ Base de Conocimiento v2.0 poblada: 50+ reglas, 12 calendarios."
        )
    except Exception as e:
        db.session.rollback()
        logger.error(f"❌ Error al poblar Base de Conocimiento: {e}")


__all__ = [
    "CALENDAR_EVENTS",
    "RECOMMENDATION_SPECS",
    "_cal",
    "_purge_reglas_de",
    "_rec",
    "_regla",
    "seed_knowledge_base",
]
