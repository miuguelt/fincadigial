"""Carpetas operativas y generador completo de la colección Postman."""

from __future__ import annotations

import json
from typing import Any

from app.namespaces.core.api_docs_parts.postman_folders_core import (
    build_animals_folder,
    build_auth_folder,
    build_health_folder,
)


def build_analytics_folder() -> dict[str, Any]:
    """Construye la carpeta de endpoints de analítica y KPIs."""
    return {
        "name": "📊 Analytics",
        "description": "Reportes, KPIs, y estadísticas",
        "item": [
            {
                "name": "Dashboard Stats",
                "flask.request": {
                    "method": "GET",
                    "header": [
                        {"key": "Authorization", "value": "Bearer {{accessToken}}"}
                    ],
                    "url": "{{baseUrl}}/api/{{apiVersion}}/analytics/dashboard",
                    "description": "Obtener estadísticas del dashboard",
                },
            },
            {
                "name": "KPIs",
                "flask.request": {
                    "method": "GET",
                    "header": [
                        {"key": "Authorization", "value": "Bearer {{accessToken}}"}
                    ],
                    "url": "{{baseUrl}}/api/{{apiVersion}}/analytics/kpis",
                    "description": "Obtener KPIs de la finca",
                },
            },
            {
                "name": "Live Stats (SSE)",
                "flask.request": {
                    "method": "GET",
                    "header": [
                        {"key": "Authorization", "value": "Bearer {{accessToken}}"}
                    ],
                    "url": "{{baseUrl}}/api/{{apiVersion}}/analytics/live",
                    "description": "Streaming de estadísticas en tiempo real (Server-Sent Events)",
                },
            },
        ],
    }


def build_multifinca_folder() -> dict[str, Any]:
    """Construye la carpeta de endpoints multi-finca."""
    return {
        "name": "🏘️ Multi-Finca",
        "description": "Gestión de múltiples fincas por usuario",
        "item": [
            {
                "name": "Mis Fincas",
                "flask.request": {
                    "method": "GET",
                    "header": [
                        {"key": "Authorization", "value": "Bearer {{accessToken}}"}
                    ],
                    "url": "{{baseUrl}}/api/{{apiVersion}}/multi-finca/my-fincas",
                    "description": "Listar fincas del usuario",
                },
            },
            {
                "name": "Cambiar Finca",
                "flask.request": {
                    "method": "POST",
                    "header": [
                        {"key": "Authorization", "value": "Bearer {{accessToken}}"},
                        {"key": "Content-Type", "value": "application/json"},
                    ],
                    "body": {
                        "mode": "raw",
                        "raw": json.dumps({"finca_id": 2}, indent=2),
                    },
                    "url": "{{baseUrl}}/api/{{apiVersion}}/multi-finca/switch",
                    "description": "Cambiar a otra finca activa",
                },
            },
        ],
    }


def build_push_folder() -> dict[str, Any]:
    """Construye la carpeta de endpoints Web Push."""
    return {
        "name": "🔔 Push Notifications",
        "description": "Gestión de notificaciones Web Push",
        "item": [
            {
                "name": "VAPID Public Key",
                "flask.request": {
                    "method": "GET",
                    "url": "{{baseUrl}}/api/{{apiVersion}}/push/vapid-public-key",
                    "description": "Obtener clave pública VAPID para suscripción",
                },
            },
            {
                "name": "Subscribe",
                "flask.request": {
                    "method": "POST",
                    "header": [
                        {"key": "Authorization", "value": "Bearer {{accessToken}}"},
                        {"key": "Content-Type", "value": "application/json"},
                    ],
                    "body": {
                        "mode": "raw",
                        "raw": json.dumps(
                            {
                                "subscription": {
                                    "endpoint": "https://fcm.googleapis.com/fcm/send/...",
                                    "keys": {"p256dh": "BNc...", "auth": "aBCd..."},
                                }
                            },
                            indent=2,
                        ),
                    },
                    "url": "{{baseUrl}}/api/{{apiVersion}}/push/subscribe",
                    "description": "Suscribir dispositivo a notificaciones",
                },
            },
        ],
    }


def build_reports_folder() -> dict[str, Any]:
    """Construye la carpeta de reportes regulatorios ICA/SENA."""
    return {
        "name": "📋 Reportes ICA/SENA",
        "description": "Reportes regulatorios para fincas tradicionales",
        "item": [
            {
                "name": "Inventario CSV",
                "flask.request": {
                    "method": "GET",
                    "header": [
                        {"key": "Authorization", "value": "Bearer {{accessToken}}"}
                    ],
                    "url": "{{baseUrl}}/api/{{apiVersion}}/regulatory-reports/inventory?format=csv",
                    "description": "Exportar inventario en formato CSV",
                },
            },
            {
                "name": "Movimientos",
                "flask.request": {
                    "method": "GET",
                    "header": [
                        {"key": "Authorization", "value": "Bearer {{accessToken}}"}
                    ],
                    "url": "{{baseUrl}}/api/{{apiVersion}}/regulatory-reports/movements?type=births&format=csv&date_from=2024-01-01",
                    "description": "Reporte de movimientos (nacimientos, muertes, ventas)",
                },
            },
        ],
    }


def generate_postman_collection(base_url: str = "") -> dict[str, Any]:
    """Generar colección Postman completa de la API."""
    return {
        "info": {
            "name": "Finca Villa Luz API",
            "description": "API RESTful para gestión integral de ganado. Incluye autenticación JWT, multi-tenant, operaciones offline, y reportes regulatorios.",
            "version": "1.0.0",
            "schema": "https://schema.getpostman.com/json/collection/v2.1.0/collection.json",
            "contact": {"name": "Finca Villa Luz", "email": "api@fincavillaluz.com"},
        },
        "variable": [
            {"key": "baseUrl", "value": base_url, "type": "string"},
            {"key": "apiVersion", "value": "v1", "type": "string"},
            {"key": "accessToken", "value": "{{access_token}}", "type": "string"},
        ],
        "item": [
            build_auth_folder(),
            build_animals_folder(),
            build_health_folder(),
            build_analytics_folder(),
            build_multifinca_folder(),
            build_push_folder(),
            build_reports_folder(),
        ],
    }
