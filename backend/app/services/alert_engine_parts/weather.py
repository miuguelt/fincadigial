"""Consulta meteorológica con caché local y circuit breaker por finca."""

import logging
import time

logger = logging.getLogger(__name__)


def get_weather_fallback(finca_id):
    """Obtiene configuración meteorológica de respaldo desde SystemContent."""
    from app.models.system_content import SystemContent

    entry = SystemContent.get_by_key("config.weather_fallback", finca_id=finca_id)
    if entry and entry.extra:
        return entry.extra
    return None


def get_finca_weather(cache_store: dict, finca_id, fallback_fn):
    """Consulta clima actual en Open-Meteo con caché en memoria y circuit breaker."""
    from app import cache
    from app.models.finca import Finca
    import requests

    now = time.time()
    cb_key = f"circuit_breaker:open_meteo:{finca_id}"
    cb_fails_key = f"{cb_key}:fails"
    cache_available = True

    try:
        if cache.get(cb_key):
            return None
    except Exception as exc:
        cache_available = False
        logger.warning(
            "Cache no disponible para circuit breaker del clima en Finca %s: %s",
            finca_id,
            exc,
        )

    if finca_id in cache_store:
        data, timestamp = cache_store[finca_id]
        if now - timestamp < 3600:
            return data

    finca = Finca.query.get(finca_id) if finca_id else None
    lat = (
        finca.latitude
        if finca and getattr(finca, "latitude", None) is not None
        else None
    )
    lon = (
        finca.longitude
        if finca and getattr(finca, "longitude", None) is not None
        else None
    )
    if lat is None or lon is None:
        return None

    try:
        url = (
            f"https://api.open-meteo.com/v1/forecast?latitude={lat}&longitude={lon}"
            "&current=temperature_2m,relative_humidity_2m"
        )
        response = requests.get(url, timeout=5)
        response.raise_for_status()
        data = response.json()
        if cache_available:
            try:
                cache.delete(cb_fails_key)
            except Exception:
                pass
        result = {
            "temp": data["current"]["temperature_2m"],
            "humidity": data["current"]["relative_humidity_2m"],
        }
    except Exception as exc:
        if cache_available:
            try:
                fails = (cache.get(cb_fails_key) or 0) + 1
                cache.set(cb_fails_key, fails, timeout=3600)
                if fails >= 3:
                    cache.set(cb_key, "OPEN", timeout=1800)
                    logger.error(
                        "CIRCUIT BREAKER OPEN: Open-Meteo falló %s veces para Finca %s.",
                        fails,
                        finca_id,
                    )
            except Exception as cache_exc:
                logger.warning(
                    "Error actualizando circuit breaker en cache: %s", cache_exc
                )
        else:
            logger.warning(
                "Error en Open-Meteo y cache no disponible para circuit breaker: %s",
                exc,
            )
        logger.warning("Error Open-Meteo Finca %s: %s", finca_id, exc)
        result = fallback_fn(finca_id)

    cache_store[finca_id] = (result, now)
    return result
