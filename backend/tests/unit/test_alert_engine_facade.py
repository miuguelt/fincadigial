"""Pruebas del contrato público y delegación de la fachada AlertEngine."""

from datetime import date
import time
from uuid import uuid4

from flask import Flask

from app import db
from app.models.activity_log import ActivityLog
from app.models.alerts import AlertPriority, AlertType, AnimalAlert, AnimalAlertConfig
from app.models.animals import Animals, AnimalStatus, Sex
from app.models.breeds import BreedPurpose, Breeds
from app.models.finca import FarmType, Finca
from app.models.species import Species
from app.services.alert_engine import AlertEngine
from app.services.push_notification_service import PushNotificationService


def test_alert_engine_preserves_public_surface_and_state_attributes():
    expected_attrs = (
        "_weather_cache",
        "_dedupe_cache",
        "_weather_dedupe",
        "_animal_record_cache",
        "_sse_batch",
        "_EVALUATION_CHUNK_SIZE",
        "_push_batch",
    )
    expected_methods = (
        "_batch_push",
        "_queue_push",
        "_flush_push_batch",
        "_queue_sse",
        "_flush_sse_batch",
        "_get_param",
        "_get_param_int",
        "evaluate_all",
        "_evaluate_all_inner",
        "populate_ai_recommendations",
        "get_finca_weather",
        "_get_weather_fallback",
        "_evaluate_predetermined",
        "_evaluate_custom",
        "_evaluate_inventory",
        "_evaluate_infrastructure_health",
        "_evaluate_water_sources",
        "_evaluate_farm_entities",
        "_log_farm_alert",
        "_check_condition",
        "_trigger_if_not_exists",
    )
    for name in expected_attrs:
        assert hasattr(AlertEngine, name), f"Falta atributo {name}"
    for name in expected_methods:
        assert callable(getattr(AlertEngine, name)), f"Falta método {name}"


def test_check_condition_covers_numbers_dates_strings_and_none():
    assert AlertEngine._check_condition(None, ">10") is False
    assert AlertEngine._check_condition(450, ">=450") is True
    assert AlertEngine._check_condition(449, ">=450") is False
    assert AlertEngine._check_condition(10, "<=10") is True
    assert AlertEngine._check_condition(11, ">10") is True
    assert AlertEngine._check_condition(9, "<10") is True
    assert AlertEngine._check_condition(10, "=10") is True
    assert AlertEngine._check_condition(date(2026, 12, 10), ">=2026-12-01") is True
    assert AlertEngine._check_condition("2026-11-30", "<2026-12-01") is True
    assert AlertEngine._check_condition("Vivo", "Vivo") is True
    assert AlertEngine._check_condition("Muerto", "Vivo") is False


def test_batch_push_and_sse_group_notifications_and_restore_state(monkeypatch):
    sent_pushes: list[dict] = []

    def fake_send_to_finca(**kwargs):
        sent_pushes.append(kwargs)

    monkeypatch.setattr(PushNotificationService, "send_to_finca", fake_send_to_finca)

    class FakeEventBus:
        def __init__(self):
            self.payloads = []

        def publish_payload(self, payload):
            self.payloads.append(payload)

    app = Flask(__name__)
    bus = FakeEventBus()
    app.extensions["event_bus"] = bus

    assert AlertEngine._push_batch is None
    assert AlertEngine._sse_batch is None

    with app.app_context():
        with AlertEngine._batch_push():
            AlertEngine._queue_push(1, "T1", "B1", {"priority": "crítica"})
            AlertEngine._queue_push(1, "T2", "B2", {"priority": "alta"})
            AlertEngine._queue_push(2, "Única", "Detalle", {"priority": "alta"})
            AlertEngine._queue_sse(1, AlertPriority.CRITICAL)
            AlertEngine._queue_sse(1, AlertPriority.HIGH)
            AlertEngine._queue_sse(2, AlertPriority.HIGH)
            assert sent_pushes == []
            assert bus.payloads == []

    assert AlertEngine._push_batch is None
    assert AlertEngine._sse_batch is None
    assert len(sent_pushes) == 2
    by_finca = {p["finca_id"]: p for p in sent_pushes}
    assert by_finca[1]["title"] == "2 alertas nuevas"
    assert "1 crítica(s)" in by_finca[1]["body"]
    assert by_finca[2]["title"] == "Única"

    sse_by_finca = {p["finca_id"]: p for p in bus.payloads}
    assert sse_by_finca[1]["count"] == 2
    assert sse_by_finca[2]["count"] == 1


def test_get_finca_weather_uses_cache_within_ttl(monkeypatch):
    from app import cache

    class FakeCache:
        def get(self, _key):
            return None

    monkeypatch.setattr(cache, "get", FakeCache().get)
    original_cache = dict(AlertEngine._weather_cache)
    try:
        AlertEngine._weather_cache[999123] = (
            {"temp": 26.5, "humidity": 72},
            time.time(),
        )
        assert AlertEngine.get_finca_weather(999123) == {
            "temp": 26.5,
            "humidity": 72,
        }
    finally:
        AlertEngine._weather_cache.clear()
        AlertEngine._weather_cache.update(original_cache)


def test_trigger_dedupe_cache_and_log_farm_alert_and_custom_rule(db_session, monkeypatch):
    suffix = uuid4().hex[:6]
    finca = Finca.create(
        name=f"Finca Facade {suffix}",
        type=FarmType.Tradicional,
        is_active=True,
    )
    species = Species.create(name=f"Bovino-{suffix}", description="Prueba")
    breed = Breeds.create(
        name=f"Normando-{suffix}",
        species_id=species.id,
        purpose=BreedPurpose.Dual,
        is_active=True,
    )
    animal = Animals.create(
        record=f"FAC-{suffix}",
        sex=Sex.Hembra,
        birth_date=date(2023, 1, 1),
        weight=310.0,
        status=AnimalStatus.Vivo,
        finca_id=finca.id,
        breeds_id=breed.id,
    )
    cfg = AnimalAlertConfig(
        animal_id=animal.id,
        finca_id=finca.id,
        dimension="weight",
        condition_value="<350",
        alert_type=AlertType.GROWTH,
        message="Peso por debajo del umbral",
        priority=AlertPriority.HIGH,
        is_active=True,
    )
    db.session.add(cfg)
    db.session.commit()

    pushes = []
    monkeypatch.setattr(
        AlertEngine, "_queue_push", staticmethod(lambda **kw: pushes.append(kw))
    )
    monkeypatch.setattr(AlertEngine, "_queue_sse", staticmethod(lambda *a, **kw: None))

    triggered_first = AlertEngine._evaluate_custom(animal, finca.id, [cfg])
    db.session.commit()
    triggered_second = AlertEngine._evaluate_custom(animal, finca.id, [cfg])

    assert triggered_first == 1
    assert triggered_second == 0
    assert AnimalAlert.query.filter_by(animal_id=animal.id).count() == 1
    assert len(pushes) == 1

    # Deduplicación diaria de alertas de finca en ActivityLog.
    assert AlertEngine._log_farm_alert(finca.id, "INV: Test", "Desc", "warning") is True
    assert AlertEngine._log_farm_alert(finca.id, "INV: Test", "Desc", "warning") is False
    assert ActivityLog.query.filter_by(finca_id=finca.id, title="INV: Test").count() == 1


def test_evaluate_all_empty_farm_returns_expected_contract(db_session):
    suffix = uuid4().hex[:6]
    finca = Finca.create(
        name=f"Finca Vacía {suffix}",
        type=FarmType.Tradicional,
        is_active=True,
    )
    db.session.commit()

    result = AlertEngine.evaluate_all(finca_id=finca.id)
    assert result["processed_animals"] == 0
    assert result["triggered"] == 0
    assert result["errors"] == 0
    assert set(
        {
            "triggered",
            "processed_animals",
            "inventory_alerts",
            "infrastructure_alerts",
            "water_alerts",
            "errors",
        }
    ).issubset(result.keys())
