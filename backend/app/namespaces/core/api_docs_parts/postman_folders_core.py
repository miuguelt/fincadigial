"""Carpetas base (autenticación, animales y salud) de la colección Postman."""

from __future__ import annotations

import json
from typing import Any


def build_auth_folder() -> dict[str, Any]:
    """Construye la carpeta de endpoints de autenticación JWT."""
    return {
        "name": "🔐 Autenticación",
        "description": "Endpoints para login, registro y gestión de tokens JWT",
        "item": [
            {
                "name": "Login",
                "flask.request": {
                    "method": "POST",
                    "header": [{"key": "Content-Type", "value": "application/json"}],
                    "body": {
                        "mode": "raw",
                        "raw": json.dumps(
                            {"identifier": "99999999", "password": "<TEST_PASSWORD>"},
                            indent=2,
                        ),
                    },
                    "url": "{{baseUrl}}/api/{{apiVersion}}/auth/login",
                    "description": "Autenticar usuario y obtener tokens JWT",
                },
                "response": [],
            },
            {
                "name": "Refresh Token",
                "flask.request": {
                    "method": "POST",
                    "header": [
                        {"key": "Authorization", "value": "Bearer {{refresh_token}}"}
                    ],
                    "url": "{{baseUrl}}/api/{{apiVersion}}/auth/refresh",
                    "description": "Renovar access token usando refresh token",
                },
            },
            {
                "name": "Perfil de Usuario",
                "flask.request": {
                    "method": "GET",
                    "header": [
                        {"key": "Authorization", "value": "Bearer {{accessToken}}"}
                    ],
                    "url": "{{baseUrl}}/api/{{apiVersion}}/auth/me",
                    "description": "Obtener información del usuario autenticado",
                },
            },
        ],
    }


def build_animals_folder() -> dict[str, Any]:
    """Construye la carpeta de endpoints CRUD de animales."""
    return {
        "name": "🐄 Animales",
        "description": "CRUD de animales, búsquedas, y gestión de imágenes",
        "item": [
            {
                "name": "Listar Animales",
                "flask.request": {
                    "method": "GET",
                    "header": [
                        {"key": "Authorization", "value": "Bearer {{accessToken}}"}
                    ],
                    "url": {
                        "raw": "{{baseUrl}}/api/{{apiVersion}}/animals?page=1&per_page=20&sort_by=id&sort_order=desc",
                        "host": ["{{baseUrl}}"],
                        "path": ["api", "{{apiVersion}}", "animals"],
                        "query": [
                            {"key": "page", "value": "1"},
                            {"key": "per_page", "value": "20"},
                            {"key": "sort_by", "value": "id"},
                            {"key": "sort_order", "value": "desc"},
                        ],
                    },
                    "description": "Listar animales con paginación y filtros",
                },
            },
            {
                "name": "Crear Animal",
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
                                "record": "ARETE-001",
                                "sex": "Macho",
                                "birth_date": "2023-01-15",
                                "weight": 450,
                                "species_id": 1,
                                "breed_id": 1,
                                "finca_id": "{{fincaId}}",
                            },
                            indent=2,
                        ),
                    },
                    "url": "{{baseUrl}}/api/{{apiVersion}}/animals",
                    "description": "Registrar nuevo animal en la finca",
                },
            },
            {
                "name": "Obtener Animal",
                "flask.request": {
                    "method": "GET",
                    "header": [
                        {"key": "Authorization", "value": "Bearer {{accessToken}}"}
                    ],
                    "url": "{{baseUrl}}/api/{{apiVersion}}/animals/{{animalId}}",
                    "description": "Obtener detalles de un animal específico",
                },
            },
            {
                "name": "Actualizar Animal",
                "flask.request": {
                    "method": "PUT",
                    "header": [
                        {"key": "Authorization", "value": "Bearer {{accessToken}}"},
                        {"key": "Content-Type", "value": "application/json"},
                    ],
                    "body": {
                        "mode": "raw",
                        "raw": json.dumps(
                            {"weight": 460, "status": "Activo"}, indent=2
                        ),
                    },
                    "url": "{{baseUrl}}/api/{{apiVersion}}/animals/{{animalId}}",
                    "description": "Actualizar datos de un animal",
                },
            },
            {
                "name": "Eliminar Animal",
                "flask.request": {
                    "method": "DELETE",
                    "header": [
                        {"key": "Authorization", "value": "Bearer {{accessToken}}"}
                    ],
                    "url": "{{baseUrl}}/api/{{apiVersion}}/animals/{{animalId}}",
                    "description": "Eliminar animal del sistema",
                },
            },
        ],
    }


def build_health_folder() -> dict[str, Any]:
    """Construye la carpeta de endpoints sanitarios (vacunación y tratamientos)."""
    return {
        "name": "🏥 Salud",
        "description": "Vacunaciones, tratamientos, controles y enfermedades",
        "item": [
            {
                "name": "Registrar Vacunación",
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
                                "animal_id": "{{animalId}}",
                                "vaccine_id": 1,
                                "date": "2024-01-15",
                                "dose": "5ml",
                                "lot_number": "LOT-123",
                                "veterinarian": "Dr. García",
                                "observations": "Vacuna contra brucelosis",
                            },
                            indent=2,
                        ),
                    },
                    "url": "{{baseUrl}}/api/{{apiVersion}}/vaccinations",
                    "description": "Registrar una vacunación",
                },
            },
            {
                "name": "Registrar Tratamiento",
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
                                "animal_id": "{{animalId}}",
                                "medication_id": 1,
                                "date": "2024-01-15",
                                "dose": "10ml",
                                "veterinarian": "Dr. García",
                                "observations": "Tratamiento para infección",
                            },
                            indent=2,
                        ),
                    },
                    "url": "{{baseUrl}}/api/{{apiVersion}}/treatments",
                    "description": "Registrar un tratamiento médico",
                },
            },
        ],
    }
