"""Pruebas del contrato público y helpers de ``analytics.legacy``."""

from app.namespaces.analytics import legacy


def test_legacy_ns_preserves_routes_models_and_exports():
    assert legacy.legacy_ns.name == "analytics"
    assert legacy.legacy_ns.path == "/analytics"

    urls = {rule for resource in legacy.legacy_ns.resources for rule in resource.urls}
    assert {
        "/animals/statistics",
        "/predictive/run",
        "/predictive/insights",
        "/fields/health-map",
    }.issubset(urls)

    for symbol in (
        "_tf",
        "_round",
        "calculate_percentage_change",
        "safe_percentage",
        "percentage_point_delta",
        "build_kpi_cards",
        "calculate_live_kpis",
        "dashboard_model",
        "alerts_model",
        "custom_report_model",
        "medical_history_model",
        "production_stats_model",
        "animal_stats_model",
        "health_stats_model",
        "ai_insight_model",
        "AnimalStatistics",
        "RunPredictiveAnalysis",
        "PredictiveInsights",
        "FieldHealthMap",
    ):
        assert hasattr(legacy, symbol), f"Falta símbolo {symbol}"


def test_math_helpers_and_percentage_calculations():
    assert legacy._round(None) == 0.0
    assert legacy._round(3.14159, 2) == 3.14
    assert legacy.safe_percentage(5, 0) == 0.0
    assert legacy.safe_percentage(1, 4) == 25.0
    assert legacy.percentage_point_delta(80.5, 75.0) == 5.5
    assert legacy.calculate_percentage_change(10, 0) == 100.0
    assert legacy.calculate_percentage_change(0, 0) == 0.0
    assert legacy.calculate_percentage_change(5000, 1, cap=100.0) == 100.0
    assert legacy.calculate_percentage_change(120, 100) == 20.0


def test_build_kpi_cards_returns_all_expected_cards():
    cards = legacy.build_kpi_cards(
        {
            "window_days": 30,
            "active_animals": 20,
            "total_animals": 25,
            "health_status_stats": {"excelente": 5, "bueno": 10, "sano": 3},
            "animals_without_vaccination": 4,
            "animals_without_control": 2,
            "recent_deaths": 1,
            "recent_sales": 2,
            "avg_treatments_per_animal": 0.4,
            "avg_controls_per_animal": 1.2,
            "recent_animals": 3,
            "total_alerts": 5,
            "pending_tasks": 6,
        }
    )
    assert len(cards) == 10
    by_id = {card["id"]: card for card in cards}
    assert by_id["health_index"]["valor"] == 90.0
    assert by_id["vaccination_coverage"]["valor"] == 80.0
    assert by_id["control_compliance"]["valor"] == 90.0
    assert by_id["mortality_rate_30d"]["valor"] == 4.0
    assert by_id["task_load_index"]["unidad"] == "%"


def test_field_health_map_requires_auth_and_returns_list(client, token_for):
    assert client.get("/api/v1/analytics/fields/health-map").status_code == 401
    resp = client.get(
        "/api/v1/analytics/fields/health-map",
        headers=token_for("Administrador"),
    )
    assert resp.status_code == 200
    body = resp.get_json()
    assert body["success"] is True
    assert isinstance(body["data"], list)
