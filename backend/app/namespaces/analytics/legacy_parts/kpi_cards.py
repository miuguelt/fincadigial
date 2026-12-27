"""Constructor de tarjetas KPI para el dashboard del frontend."""

from app.namespaces.analytics.legacy_parts.math_helpers import (
    _round,
    percentage_point_delta,
    safe_percentage,
)


def build_kpi_cards(context: dict) -> list[dict]:
    """Genera las tarjetas KPI utilizadas por el dashboard del frontend."""
    window_days = context.get("window_days", 30)
    active_animals = context.get("active_animals") or 0
    total_animals = context.get("total_animals") or 0
    cards: list[dict] = []

    def create_card(
        card_id, title, value, previous, unit, description, icon, extra=None
    ):
        cards.append(
            {
                "id": card_id,
                "titulo": title,
                "valor": _round(value, 2) if isinstance(value, float) else value,
                "unidad": unit,
                "cambio": percentage_point_delta(value, previous),
                "tendencia": {
                    "periodo_actual": _round(value, 2),
                    "periodo_anterior": _round(previous, 2),
                    "ventana_dias": window_days,
                },
                "descripcion": description,
                "icono": icon,
                "detalle": extra or {},
            }
        )

    health_stats = context.get("health_status_stats") or {}
    healthy_animals = sum(
        health_stats.get(key, 0) for key in ("excelente", "bueno", "sano")
    )
    previous_healthy = max(
        active_animals - (context.get("animals_critical_health_prev") or 0), 0
    )
    create_card(
        "health_index",
        "Índice de salud del ganado",
        safe_percentage(healthy_animals, active_animals),
        safe_percentage(previous_healthy, active_animals),
        "%",
        "Porcentaje de animales evaluados como Sano/Bueno/Excelente en los últimos controles.",
        "heart-pulse",
        {
            "animales_saludables": healthy_animals,
            "animales_criticos": context.get("animals_critical_health", 0),
            "total_activos": active_animals,
        },
    )

    animals_without_vaccination = context.get("animals_without_vaccination") or 0
    animals_without_vaccination_prev = (
        context.get("animals_without_vaccination_prev") or 0
    )
    create_card(
        "vaccination_coverage",
        "Cobertura de vacunación",
        max(0.0, 100.0 - safe_percentage(animals_without_vaccination, active_animals)),
        max(
            0.0,
            100.0 - safe_percentage(animals_without_vaccination_prev, active_animals),
        ),
        "%",
        "Animales con esquemas de vacunación actualizados (≤ 6 meses).",
        "shield-check",
        {
            "pendientes": animals_without_vaccination,
            "pendientes_prev": animals_without_vaccination_prev,
        },
    )

    animals_without_control = context.get("animals_without_control") or 0
    animals_without_control_prev = context.get("animals_without_control_prev") or 0
    create_card(
        "control_compliance",
        "Cumplimiento de controles",
        max(0.0, 100.0 - safe_percentage(animals_without_control, active_animals)),
        max(
            0.0, 100.0 - safe_percentage(animals_without_control_prev, active_animals)
        ),
        "%",
        "Porcentaje de animales con chequeo veterinario en los últimos 30 días.",
        "stethoscope",
        {
            "sin_control": animals_without_control,
            "sin_control_prev": animals_without_control_prev,
        },
    )

    recent_deaths = context.get("recent_deaths") or 0
    recent_deaths_previous = context.get("recent_deaths_previous") or 0
    create_card(
        "mortality_rate_30d",
        "Tasa de mortalidad 30d",
        safe_percentage(recent_deaths, total_animals),
        safe_percentage(recent_deaths_previous, total_animals),
        "%",
        "Bajas registradas en los últimos 30 días sobre el total del ganado.",
        "skull",
        {"muertes_30d": recent_deaths, "muertes_previas": recent_deaths_previous},
    )

    recent_sales = context.get("recent_sales") or 0
    recent_sales_previous = context.get("recent_sales_previous") or 0
    create_card(
        "sales_rate_30d",
        "Tasa de ventas 30d",
        safe_percentage(recent_sales, total_animals),
        safe_percentage(recent_sales_previous, total_animals),
        "%",
        "Animales marcados como vendidos durante los últimos 30 días.",
        "shopping-cart",
        {"ventas_30d": recent_sales, "ventas_previas": recent_sales_previous},
    )

    create_card(
        "treatments_intensity",
        "Intensidad de tratamientos",
        context.get("avg_treatments_per_animal") or 0,
        context.get("avg_treatments_per_animal_prev") or 0,
        "tratamientos/animal",
        "Promedio de tratamientos iniciados por animal en los últimos 30 días.",
        "pill",
        {
            "tratamientos_activos": context.get("active_treatments", 0),
            "tratamientos_previos": context.get("active_treatments_previous", 0),
        },
    )

    create_card(
        "controls_frequency",
        "Frecuencia de controles",
        context.get("avg_controls_per_animal") or 0,
        context.get("avg_controls_per_animal_prev") or 0,
        "controles/animal",
        "Controles clínicos realizados por animal en los últimos 30 días.",
        "clipboard-check",
        {
            "controles_30d": context.get("recent_controls_count", 0),
            "controles_previos": context.get("recent_controls_previous", 0),
        },
    )

    recent_animals = context.get("recent_animals") or 0
    new_animals_previous_period = context.get("new_animals_previous_period") or 0
    create_card(
        "herd_growth_rate",
        "Crecimiento del ganado 30 días",
        safe_percentage(recent_animals, total_animals),
        safe_percentage(new_animals_previous_period, total_animals),
        "%",
        "Ingreso de nuevos animales respecto al tamaño total del ganado.",
        "trending-up",
        {"altas_30d": recent_animals, "altas_previas": new_animals_previous_period},
    )

    total_alerts = context.get("total_alerts") or 0
    total_alerts_previous = context.get("total_alerts_previous") or 0
    create_card(
        "alert_pressure",
        "Presión de alertas",
        safe_percentage(total_alerts, active_animals),
        safe_percentage(total_alerts_previous, active_animals),
        "%",
        "Alertas activas comparadas con el número de animales en seguimiento.",
        "alert-triangle",
        {"alertas_actuales": total_alerts, "alertas_previas": total_alerts_previous},
    )

    pending_tasks = context.get("pending_tasks") or 0
    pending_tasks_previous = context.get("pending_tasks_previous") or 0
    task_load_value = (
        safe_percentage(pending_tasks, active_animals)
        if active_animals
        else pending_tasks
    )
    task_load_previous = (
        safe_percentage(pending_tasks_previous, active_animals)
        if active_animals
        else pending_tasks_previous
    )
    create_card(
        "task_load_index",
        "Índice de carga operativa",
        task_load_value,
        task_load_previous,
        "%" if active_animals else "tareas",
        "Relación de tareas pendientes frente a la capacidad del ganado activo.",
        "list-checks",
        {"tareas_pendientes": pending_tasks, "tareas_previas": pending_tasks_previous},
    )
    return cards
