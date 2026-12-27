"""Pruebas unitarias de contrato y cálculos deterministas para growth_namespace."""

from __future__ import annotations

from datetime import date, timedelta
from types import SimpleNamespace

import pytest

import app.namespaces.animals.growth_namespace as facade
import app.namespaces.animals.growth_parts as parts
from app.models.animals import Sex
from app.models.breed_growth_standards import GrowthStage


def test_growth_namespace_registers_all_expected_routes():
    resource_urls = {
        (tuple(sorted(resource.urls)), resource.resource.__name__)
        for resource in facade.growth_ns.resources
    }
    expected = {
        (("/animal/<int:animal_id>",), "AnimalGrowthCurve"),
        (("/summary",), "GrowthSummary"),
        (("/alerts",), "GrowthAlerts"),
        (("/projection/<int:animal_id>",), "GrowthProjection"),
        (("/bcs/<int:animal_id>",), "AnimalBCS"),
        (("/bcs",), "HerdBCS"),
        (("/breed-standards",), "BreedStandardsList"),
        (("/seasonal-adjustments",), "SeasonalAdjustmentsList"),
    }
    assert resource_urls == expected


def test_growth_namespace_reexports_all_public_symbols():
    for name in facade.__all__:
        if name == "growth_ns":
            continue
        assert getattr(facade, name) is getattr(parts, name)


def test_linear_trend_deterministic_cases():
    assert facade._linear_trend([], []) is None
    assert facade._linear_trend([0], [100]) is None
    assert facade._linear_trend([5, 5], [100, 120]) is None
    assert facade._linear_trend([0, 10, 20], [100, 105, 110]) == pytest.approx(0.5)
    assert facade._linear_trend([0, 10], [200, 190]) == pytest.approx(-1.0)


@pytest.mark.parametrize(
    ("age_months", "expected_stage"),
    [
        (0.0, GrowthStage.Neonato),
        (0.9, GrowthStage.Neonato),
        (1.0, GrowthStage.Lactancia),
        (5.9, GrowthStage.Lactancia),
        (6.0, GrowthStage.Destete),
        (11.9, GrowthStage.Destete),
        (12.0, GrowthStage.Desarrollo),
        (23.9, GrowthStage.Desarrollo),
        (24.0, GrowthStage.Adulto),
        (60.0, GrowthStage.Adulto),
    ],
)
def test_growth_stage_boundaries(age_months, expected_stage):
    assert facade._get_growth_stage(age_months) == expected_stage


def test_expected_weight_generic_interpolates_and_clamps(monkeypatch):
    from app.models.system_content import SystemContent

    monkeypatch.setattr(SystemContent, "get_by_key", staticmethod(lambda _k: None))
    assert facade._expected_weight_generic(-1) == 35
    assert facade._expected_weight_generic(0) == 35
    # Entre mes 0 (35 kg) y mes 1 (52 kg) -> 43.5 kg
    assert facade._expected_weight_generic(0.5) == 43.5
    assert facade._expected_weight_generic(120) == 500


def test_build_animal_growth_calculates_adg_trend_score_and_projection(monkeypatch):
    from app.models.body_condition_scores import BodyConditionScore
    from app.models.breed_growth_standards import BreedGrowthStandard
    from app.models.system_content import SystemContent

    monkeypatch.setattr(SystemContent, "get_by_key", staticmethod(lambda _k: None))
    monkeypatch.setattr(
        BreedGrowthStandard,
        "get_expected_weight",
        staticmethod(lambda *_args: (None, None, None)),
    )
    monkeypatch.setattr(
        BodyConditionScore, "get_latest", staticmethod(lambda _animal_id: None)
    )

    today = date.today()
    birth = today - timedelta(days=180)  # ~5.9 meses (< 12m para proyección)
    animal = SimpleNamespace(
        id=42,
        record="VL-042",
        sex=Sex.Hembra,
        breeds_id=1,
        birth_date=birth,
        weight=190.0,
    )
    controls = [
        SimpleNamespace(
            checkup_date=today - timedelta(days=100),
            weight=90.0,
            height=95.0,
            health_status=None,
        ),
        SimpleNamespace(
            checkup_date=today,
            weight=190.0,
            height=115.0,
            health_status=None,
        ),
    ]

    result = facade._build_animal_growth(animal, controls)

    assert result["animal_id"] == 42
    assert result["controls_count"] == 2
    assert result["current_bcs"] is None
    assert result["stats"]["first_weight"] == 90.0
    assert result["stats"]["last_weight"] == 190.0
    assert result["stats"]["total_gain_kg"] == 100.0
    # 100 kg / 100 días = 1.0 kg/día
    assert result["stats"]["avg_daily_gain_kg"] == 1.0
    assert result["stats"]["trend"] == "positivo"
    assert result["stats"]["slope_kg_per_day"] == 1.0
    assert result["stats"]["projected_weight_12m"] is not None
    assert result["stats"]["projected_weight_12m"] > 190.0
    assert 0 <= result["stats"]["growth_score"] <= 100
    assert result["reference_curve"]


def test_growth_endpoints_require_finca_id_and_fail_closed_on_missing_animal(
    client, auth_headers
):
    r_bcs = client.get("/api/v1/growth/bcs", headers=auth_headers)
    assert r_bcs.status_code == 400

    r_seasonal = client.get(
        "/api/v1/growth/seasonal-adjustments", headers=auth_headers
    )
    assert r_seasonal.status_code == 400

    r_missing = client.get("/api/v1/growth/animal/999999", headers=auth_headers)
    assert r_missing.status_code == 404
