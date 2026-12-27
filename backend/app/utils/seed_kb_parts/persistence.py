"""Helpers idempotentes de persistencia para el seed de la Base de Conocimiento."""

from __future__ import annotations

from collections.abc import Iterable

from app import db
from app.models.knowledge_base import (
    KBCalendario,
    KBRecomendacion,
    KBRegla,
    KBSexo,
    KBUrgencia,
)


def _rec(
    codigo,
    categoria,
    titulo,
    descripcion,
    accion,
    urgencia=KBUrgencia.MEDIA,
    sexo=KBSexo.AMBOS,
    prof=False,
    edad_min=None,
    edad_max=None,
    fuente=None,
):
    r = KBRecomendacion.query.filter_by(codigo=codigo).first()
    if not r:
        r = KBRecomendacion(codigo=codigo)
    r.categoria = categoria
    r.titulo = titulo
    r.descripcion = descripcion
    r.accion = accion
    r.urgencia = urgencia
    r.sexo = sexo
    r.profesional = prof
    r.edad_min_dias = edad_min
    r.edad_max_dias = edad_max
    r.fuente = fuente
    r.activo = True
    return r


def _regla(rec, campo, op, valor, valor_max=None, desc=None):
    expected_valor = str(valor) if valor is not None else None
    for r in rec.reglas:
        if (
            r.campo_condicion == campo
            and r.operador == op
            and r.valor == expected_valor
        ):
            return
    rec.reglas.append(
        KBRegla(
            campo_condicion=campo,
            operador=op,
            valor=expected_valor,
            valor_max=str(valor_max) if valor_max is not None else None,
            descripcion_corta=desc,
        )
    )


def _purge_reglas_de(rec, campo):
    """Retira reglas obsoletas de una recomendación antes de aplicar las vigentes."""
    for r in list(rec.reglas):
        if r.campo_condicion == campo:
            rec.reglas.remove(r)
            db.session.delete(r)


def _cal(
    codigo,
    nombre,
    desc,
    tipo,
    ob_ica=False,
    sexo=KBSexo.AMBOS,
    e_ini=None,
    e_fin=None,
    frec=None,
    prod=None,
    dosis=None,
    fuente=None,
):
    c = KBCalendario.query.filter_by(codigo=codigo).first()
    if not c:
        c = KBCalendario(codigo=codigo)
    c.nombre = nombre
    c.descripcion = desc
    c.tipo = tipo
    c.obligatorio_ica = ob_ica
    c.sexo = sexo
    c.edad_inicio_dias = e_ini
    c.edad_fin_dias = e_fin
    c.frecuencia_dias = frec
    c.producto_sugerido = prod
    c.dosis_referencia = dosis
    c.fuente = fuente
    c.activo = True
    db.session.add(c)


def apply_calendar_seed(events: Iterable[dict]) -> None:
    """Inserta o actualiza de forma idempotente los eventos del calendario sanitario."""
    for event in events:
        _cal(**event)


def apply_recommendations_seed(specs: Iterable[dict]) -> None:
    """Inserta o actualiza de forma idempotente las recomendaciones y sus reglas."""
    for spec in specs:
        rec = _rec(
            spec["codigo"],
            spec["categoria"],
            spec["titulo"],
            spec["descripcion"],
            spec["accion"],
            urgencia=spec.get("urgencia", KBUrgencia.MEDIA),
            sexo=spec.get("sexo", KBSexo.AMBOS),
            prof=spec.get("prof", False),
            edad_min=spec.get("edad_min"),
            edad_max=spec.get("edad_max"),
            fuente=spec.get("fuente"),
        )
        for campo in spec.get("purge_campos", ()):
            _purge_reglas_de(rec, campo)
        for regla in spec.get("reglas", ()):
            _regla(rec, *regla)
        db.session.add(rec)
