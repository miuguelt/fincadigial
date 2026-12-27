"""Guías estáticas de integración móvil y ejemplos de código por lenguaje."""

from __future__ import annotations

from typing import Any


def build_mobile_guide() -> dict[str, Any]:
    """Retorna la guía de integración móvil preservando el payload histórico."""
    return {
        "title": "Guía de Integración Móvil - Finca Villa Luz API",
        "version": "1.0.0",
        "sections": [
            {
                "title": "Autenticación",
                "description": "La API usa JWT para autenticación.",
                "steps": [
                    "Hacer login con identificación y password",
                    "Guardar access_token y refresh_token de forma segura",
                    "Enviar access_token en header Authorization: Bearer {token}",
                    "Usar refresh_token para obtener nuevo access_token cuando expire",
                ],
            },
            {
                "title": "Sincronización Offline",
                "description": "La app debe funcionar sin conexión y sincronizar cuando recupere conectividad.",
                "steps": [
                    "Almacenar operaciones pendientes en SQLite local",
                    'Mostrar indicador de "sin conexión" al usuario',
                    "Cuando hay conexión, enviar operaciones pendientes a /api/v1/animals (POST)",
                    "Usar conflict_resolution=merge para manejar conflictos",
                    "Guardar timestamp de última sincronización",
                ],
            },
            {
                "title": "Push Notifications",
                "description": "Configurar notificaciones push para alertas importantes.",
                "steps": [
                    "Obtener VAPID public key de /api/v1/push/vapid-public-key",
                    "Suscribirse usando Firebase Cloud Messaging (FCM)",
                    "Enviar suscripción a /api/v1/push/subscribe",
                    "Mostrar notificaciones locales cuando llegue push",
                ],
            },
        ],
        "code_examples": {
            "android_kotlin": {
                "auth": """
// Login
val response = api.login(identifier, password)
val accessToken = response.accessToken
val refreshToken = response.refreshToken

// Guardar en EncryptedSharedPreferences
encryptedPrefs.edit()
    .putString("access_token", accessToken)
    .putString("refresh_token", refreshToken)
    .apply()
""",
                "api_request": """
// API flask.request con token
val client = OkHttpClient.Builder()
    .addInterceptor { chain ->
        val token = encryptedPrefs.getString("access_token", "")
        val flask.request = chain.request().newBuilder()
            .addHeader("Authorization", "Bearer $token")
            .build()
        chain.proceed(flask.request)
    }
    .build()
""",
            },
            "ios_swift": {
                "auth": """
// Login
let response = try await api.login(identifier: "99999999", password: "<TEST_PASSWORD>")
Keychain.save(response.accessToken, forKey: "access_token")
Keychain.save(response.refreshToken, forKey: "refresh_token")
""",
                "api_request": """
// API flask.request con token
var flask.request = URLRequest(url: url)
if let token = Keychain.get("access_token") {
    flask.request.setValue("Bearer \\(token)", forHTTPHeaderField: "Authorization")
}
""",
            },
            "flutter_dart": {
                "auth": """
// Login
final response = await api.login(identifier, password);
await secureStorage.write(key: 'access_token', value: response.accessToken);
await secureStorage.write(key: 'refresh_token', value: response.refreshToken);
""",
                "offline_sync": """
// Sincronización offline
final pendingOps = await sqlite.getPendingOperations();
for (final op in pendingOps) {
  try {
    await api.createAnimal(op.data);
    await sqlite.markAsSynced(op.id);
  } catch (e) {
    await sqlite.markAsFailed(op.id, e.message);
  }
}
""",
            },
        },
        "best_practices": [
            "Usar HTTPS siempre en producción",
            "No almacenar tokens en SharedPreferences sin encriptar",
            "Implementar retry con backoff exponencial para operaciones offline",
            "Manejar errores 401 refrescando el token automáticamente",
            "Sincronizar en background usando WorkManager (Android) o BGTaskScheduler (iOS)",
            "Mostrar feedback visual de sincronización al usuario",
        ],
        "endpoints_importantes": [
            {
                "method": "POST",
                "path": "/auth/login",
                "desc": "Login y obtener tokens",
            },
            {
                "method": "POST",
                "path": "/auth/refresh",
                "desc": "Renovar access token",
            },
            {"method": "GET", "path": "/auth/me", "desc": "Perfil del usuario"},
            {"method": "GET", "path": "/animals", "desc": "Listar animales"},
            {"method": "POST", "path": "/animals", "desc": "Crear animal"},
            {
                "method": "GET",
                "path": "/multi-finca/my-fincas",
                "desc": "Fincas del usuario",
            },
            {
                "method": "POST",
                "path": "/multi-finca/switch",
                "desc": "Cambiar finca",
            },
            {
                "method": "GET",
                "path": "/analytics/dashboard",
                "desc": "Dashboard stats",
            },
        ],
    }


def build_code_examples() -> dict[str, Any]:
    """Retorna ejemplos de integración en JavaScript, Python y cURL."""
    return {
        "javascript": {
            "login": """
// Login
const response = await fetch('/api/v1/auth/login', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    identifier: '99999999',
    password: '<TEST_PASSWORD>'
  })
});

const data = await response.json();
localStorage.setItem('access_token', data.data.access_token);
""",
            "authenticated_request": """
// Request autenticado
const token = localStorage.getItem('access_token');
const response = await fetch('/api/v1/animals', {
  headers: {
    'Authorization': `Bearer ${token}`
  }
});
""",
        },
        "python": {
            "requests": """
import requests

# Login
response = requests.post('{{baseUrl}}/api/v1/auth/login', json={
    'identifier': '99999999',
  'password': '<TEST_PASSWORD>'
})

tokens = response.json()['data']
access_token = tokens['access_token']

# Request autenticado
headers = {'Authorization': f'Bearer {access_token}'}
response = requests.get('{{baseUrl}}/api/v1/animals', headers=headers)
animals = response.json()['data']['items']
"""
        },
        "curl": {
            "login": """
curl -X POST {{baseUrl}}/api/v1/auth/login \\
  -H "Content-Type: application/json" \\
  -d '{"identifier":"99999999","password":"<TEST_PASSWORD>"}'
""",
            "list_animals": """
curl -X GET {{baseUrl}}/api/v1/animals \\
  -H "Authorization: Bearer TU_ACCESS_TOKEN"
""",
        },
    }
