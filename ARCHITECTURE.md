# Arquitectura del Sistema — Finca Villa Luz

> Esta documentación refleja la arquitectura verificada en el repositorio y el entorno de desarrollo nativo en Windows. Los informes fechados en `docs/` son históricos y no sustituyen el código fuente, `start-windows.ps1`, `backend/config.py`, `frontend/vite.config.ts` ni `docker-compose.yaml`.

## Stack tecnológico

| Capa | Tecnología |
|---|---|
| Frontend | React 18 (`18.3.1`) + Vite 7 (`^7.3.8`) + TypeScript (`5.7.2`) + Tailwind CSS 4 (`4.1.13`) |
| Estado y datos | TanStack Query v5 (`5.87.4`) + contextos React en `src/app/providers/` (`AuthenticationContext`, `CacheContext`, `AppStateContext`, `FieldModeContext`, etc.) |
| Enrutamiento | React Router v7 (`^7.18.7`) |
| Gráficas e íconos | `recharts` y `lucide-react` (eliminados `chart.js`, `react-chartjs-2`, `react-icons` y `@tabler/icons-react`) |
| Backend | Flask 3 (`3.1.3`) + Flask-RESTX (`1.3.0`) + SQLAlchemy (`2.0.43`) + Gunicorn/Gevent en producción |
| Autenticación | Flask-JWT-Extended (cookies HttpOnly y `Authorization: Bearer`) con roles `Administrador`, `Propietario`, `Capataz`, `Operario`, `Veterinario`, `Instructor` y `Aprendiz` |
| Caché y mensajería | Redis (Memurai en Windows local) + EventBus (`RedisEventBus` / `InMemoryEventBus`) para SSE e invalidación entre workers |
| Tareas asíncronas | Celery (`5.6.3`) + Celery Beat (`backend/app/tasks/`, 4 módulos) |
| Base de datos | PostgreSQL 18 (puerto local `5434`; despliegue remoto Coolify en producción) |
| Analítica y predicción | Servicios estadísticos y reglas en `services/analytics/prediction_service.py` y `services/predictive_engine_service.py` (sin `services/ml/` ni `scikit-learn`); adaptador LLM opcional en `services/cortex_service.py` (deshabilitado por defecto) |
| Notificaciones Push | Web Push estándar con `pywebpush` y VAPID (`services/push_notification_service.py`) |
| PWA y offline | `vite-plugin-pwa` (`injectManifest` sobre `src/sw.ts`) + IndexedDB (`idb`) + cola de sincronización y adaptadores de transporte P2P/LAN |

## Puertos locales (Windows nativo)

| Servicio | Dirección / Puerto |
|---|---|
| Backend Flask | `http://localhost:8092` |
| Frontend Vite | `http://localhost:3005` (proxy `/api` → `http://127.0.0.1:8092`) |
| PostgreSQL 18 | `127.0.0.1:5434` |
| Redis (Memurai) | `127.0.0.1:6380` (DB `0` caché/bus, DB `1` broker/backend Celery) |

> En esta máquina no se ejecuta Docker local. El archivo `docker-compose.yaml` se mantiene como artefacto de despliegue remoto en Coolify (Nginx `villaluz-frontend` + Gunicorn/Gevent `villaluz-backend` en puerto interno `8081` sobre la red externa `coolify`).

## Arranque local

```powershell
# Backend (Flask + workers si Redis está disponible)
pwsh -File .\start-windows.ps1 -BackendOnly

# Frontend (Vite en puerto 3005)
pwsh -File .\start-windows.ps1 -FrontendOnly
```

## Diagrama de arquitectura

```mermaid
flowchart TB
  subgraph Client["Frontend React 18 + Vite 7 (FSD)"]
    P["pages (492 archivos)"]
    W["widgets (515 archivos)"]
    F["features (224 archivos)"]
    E["entities (191 archivos)"]
    S["shared (368 archivos) + app (36 archivos)"]
    P --> W --> F --> E --> S
  end

  subgraph Offline["Capa offline y PWA"]
    SW["Service Worker (src/sw.ts)"]
    IDB["IndexedDB (offlineQueue)"]
    TA["TransportAdapter (LAN, QR, WebRTC, Nativo)"]
    S --> IDB
    IDB --> SW
    IDB --> TA
  end

  subgraph Backend["Backend Flask 3 + Flask-RESTX"]
    API["api/ (registro, docs, limiter, SSE, compat)"]
    NS["namespaces/ (149 módulos por dominio)"]
    SVC["services/ (148 módulos de negocio)"]
    MOD["models/ (87 archivos, 90 subclases BaseModel)"]
    UTL["utils/ (82 módulos: tenant_context, sse_limiter, db_rls, deletion/, namespace_helpers/)"]
    TSK["tasks/ (Celery: alerts, predictive, system, weather)"]
    API --> NS --> SVC --> MOD
    NS --> UTL
    SVC --> UTL
    TSK --> SVC
  end

  subgraph Infra["Infraestructura y datos"]
    PG["PostgreSQL 18 (local 5434 / Coolify)"]
    RD["Redis / Memurai (local 6380): caché, EventBus, Celery"]
    ST["Almacenamiento (StorageProvider: Local / S3 compatible)"]
  end

  S -->|"HTTP/JSON (/api/v1) y SSE"| API
  MOD --> PG
  API --> RD
  TSK --> RD
  SVC --> ST
```

---

## Estructura del backend (`backend/app/`)

```text
backend/app/
  __init__.py               # create_app() factory (soporta modo minimal para CLI/migraciones)
  api/                      # __init__.py, contract_compat.py, docs.py, limiter.py, namespaces_registry.py, sse.py
  extensions/               # db, jwt, migrate, cache, init_extensions (2 archivos)
  models/                   # 87 archivos .py (90 subclases BaseModel; 195 db.Index, 14 index=True, 33 unique=True; incluye animals_parts/ y base_model_parts/)
  namespaces/               # 149 archivos .py agrupados por dominio (incluye auth_parts/, activity_parts/, api_docs_parts/, membership_parts/, multi_finca_parts/, growth_parts/ y analytics/legacy_parts/):
    analytics/              #   18 archivos (dashboard, animals, alerts, production, health, ai_insights, predictions, live, legacy...)
    animals/                #   23 archivos (animals, breeds, species, reproduction, milk_production, movements, transfers, nfc...)
    core/                   #   17 archivos (activity, alerts, chat, sync, devices, corral, attachments, p2p_signal, kb...)
    farm/                   #   15 archivos (fields, fincas, food_types, route_administration, inventory, tasks, campesino...)
    finanzas/               #    5 archivos (financial, exports, multi_finca, regulatory_reports, regulatory_registry)
    health/                 #   12 archivos (control, treatments, vaccinations, vaccines, medications, diseases, protocols...)
    search/                 #    2 archivos
    system/                 #    3 archivos (enums, monitor, projects)
    users/                  #   11 archivos (auth, users, membership, invitations, notifications, push, preferences...)
    weather/                #    1 archivo
  services/                 # 148 archivos .py (incluye storage_provider.py, storage_integration.py, async_dispatch.py, sync_processor_service.py, alert_engine_parts/, export_pdf_parts/, animal_transfer_parts/ y catalog_init_parts/)
  tasks/                    # 4 módulos Celery: alert_tasks.py, predictive_tasks.py, system_tasks.py, weather_tasks.py
  utils/                    # 82 archivos .py, incluyendo:
    cache/                  #   utilidades de caché y coordinación entre workers
    deletion/               #   10 módulos para borrado con integridad referencial explicada
    namespace_helpers/      #   fachada legacy.py (58 líneas) + parts/ (crud_resources.py 118 L + list_handlers.py + detail_handlers.py)
    seed_kb_parts/          #   5 módulos de datos semilla e inserción idempotente para seed_knowledge_base.py (49 L)
    tenant_context.py       #   filtrado y contexto multi-finca (fail-closed)
    request_hooks.py        #   hooks de request (incluye RLS opt-in vía DB_RLS_ENABLED)
    sse_limiter.py          #   cupos SSE en Redis con TTL y respaldo en memoria
    db_rls.py               #   helpers SQLAlchemy y DDL idempotente para PostgreSQL RLS
  templates/                # Plantillas Jinja2 para correos y reportes
```

### Flujo de capas del backend

```text
Request → api/ (prefix /api/v1) → Namespace → Service → Model (SQLAlchemy) → PostgreSQL
                                                              ↓
                                                  Response (APIResponse)
```

- **Eliminación de referencias obsoletas:** ya no existen `namespaces/finanzas/analytics_namespace.py`, `app/api/namespaces/ml_namespace.py`, `app/controllers/` ni `app/services/ml/`.
- **Módulos legacy ya modularizados:** `utils/namespace_helpers/legacy.py` (`58` líneas sobre `parts/`) y `namespaces/analytics/legacy.py` (`74` líneas sobre `legacy_parts/`).

---

## Estructura del frontend (`frontend/src/`)

Sigue **Feature-Sliced Design (FSD)** con conteo actual de archivos por capa:

```text
frontend/src/
  app/         # 36 archivos: entrada, rutas, estilos y providers (Auth, Cache, AppState, FieldMode, Inventory, Theme, Toast...)
  pages/       # 492 archivos: vistas completas por ruta y rol (auth, dashboard/admin, instructor, apprentice, user...)
  widgets/     # 515 archivos: bloques compuestos de interfaz (admin-crud, analytics, dashboard, regulatory...)
  features/    # 224 archivos: casos de uso e interacciones de usuario
  entities/    # 191 archivos: modelos de dominio, clientes API y componentes base por recurso
  shared/      # 368 archivos: api/ (client, apiFetch, cache, offline, generated), hooks/ (useResource.ts de 155 líneas delegando en resource/), ui/, config/, lib/, types/
  components/  # 1 archivo remanente (Navigation/Breadcrumbs.tsx)
```

### Regla de dependencias FSD y lint

```text
pages → widgets → features → entities → shared
```

- `frontend/eslint.config.js` aplica `react-hooks`, `typescript-eslint` y `eslint-plugin-devbrain.js` (reglas `devbrain/no-es-es`, `devbrain/require-locale`, `devbrain/no-legacy-screen-header`, `devbrain/no-mid-word-break`, `devbrain/no-truncate`, `devbrain/no-tiny-text`).
- `frontend/eslint.architecture.config.js` reporta métricas estructurales no bloqueantes (`max-lines: 200`, `max-lines-per-function: 50`, `max-depth: 4`, `max-params: 5`, `complexity: 10`), ejecutable de forma incremental mediante `npm run lint:architecture:changed` (`frontend/scripts/lint-architecture-changed.mjs`). No se usa `eslint-plugin-boundaries`.

---

## Patrones de diseño clave

- **Strategy / Adapter en transporte offline (`frontend/src/shared/api/offline/transports/TransportAdapter.ts`):** interfaz común (`discover`, `send`, `receive?`) para intercambiar canales de sincronización en campo sin acoplar la cola offline: `LanNodeTransport.ts`, `QrFileTransport.ts`, `WebRtcManualTransport.ts` (con `WebRtcLanSignaling.ts`) y `NativeTransports.ts`.
- **Application Factory (`backend/app/__init__.py`):** `create_app(config_name, minimal=False)` desacopla entornos (`development`, `testing`, `production`) y permite arranque liviano (`minimal=True`) para migraciones CLI y bootstrap.
- **CRUD declarativo por metadatos (`utils/namespace_helpers/` + `models/base_model.py`):** `create_optimized_namespace()` construye endpoints RESTX consistentes a partir de los atributos declarados en cada subclase de `BaseModel` (`_namespace_fields`, `_searchable_fields`, `_filterable_fields`, `_cache_config`).
- **Bloqueo optimista y borrado lógico (`models/base_model.py`):** todas las subclases heredan `version_id` (`__mapper_args__ = {"version_id_col": version_id}`), `is_deleted`, `deleted_at`, `created_by` y `updated_by`.
- **Integridad referencial explicada (`utils/deletion/`):** 10 módulos especializados (`dependency_map.py`, `report.py`, `errors.py`, `cascade.py`, `bulk.py`, etc.) deciden políticas `BLOCK`/`CASCADE`/`DETACH`/`KEEP` y traducen violaciones de llaves foráneas en mensajes claros para el operador.
- **EventBus, cupos SSE y caché entre workers (`api/sse.py` + `utils/sse_limiter.py`):** publicación en Redis (`RedisEventBus`) con respaldo `InMemoryEventBus` para propagar eventos SSE e invalidaciones de caché LRU entre procesos de Gunicorn, cupos SSE compartidos en Redis (TTL y respaldo en memoria con `threading.Lock`) y validación estricta de `Origin` contra `CORS_ORIGINS`.
- **StorageProvider desacoplado (`services/storage_provider.py`):** interfaz `StorageProvider` (ABC) con `LocalStorageProvider` (protegido contra *path traversal* con `resolve()`/`is_relative_to()`), `S3StorageProvider` (import perezoso de `boto3`) y factory `get_storage_provider(config)`.

---

## Integración Frontend ↔ Backend y endpoints críticos

| Aspecto | Implementación verificada |
|---|---|
| Prefijo API | `/api/v1` (Blueprint `api` en `backend/app/api/__init__.py`) |
| Nomenclatura | Backend `snake_case` → Frontend `camelCase` mediante `shared/api/responseNormalizer.ts` |
| Autenticación | JWT en cookie HttpOnly o encabezado `Authorization: Bearer`, más protección CSRF |
| Offline-first | `apiFetch.ts` → IndexedDB (`shared/api/offline/`) → Service Worker (`src/sw.ts`) y endpoints `/api/v1/sync/*` |
| Errores y compresión | `error-parser.ts` en frontend; `Flask-Compress` en backend |
| CORS | `Flask-CORS` configurado desde `CORS_ORIGINS` en `backend/config.py` |

### Endpoints críticos verificados

| Recurso | Método y ruta | Origen en backend |
|---|---|---|
| Salud (liveness / detalle / BD / caché) | `GET /api/v1/health/live`, `/detailed`, `/database`, `/cache` | `utils/health_check.py` |
| Dashboard completo | `GET /api/v1/analytics/dashboard/complete` | `namespaces/analytics/dashboard.py` |
| Dashboard base | `GET /api/v1/analytics/dashboard` | `namespaces/analytics/dashboard.py` |
| Estadísticas de animales | `GET /api/v1/analytics/animals/statistics` | `namespaces/analytics/legacy.py` |
| Distribución y eventos próximos | `GET /api/v1/analytics/animals/distribution`, `/upcoming-events` | `namespaces/analytics/animals.py` |
| Insights de IA (desde BD) | `GET /api/v1/ai-insights` | `namespaces/analytics/ai_insights.py` |
| Predicciones | `GET /api/v1/analytics/predictions/weight/<id>`, `/market-readiness/<id>`, `/anomalies` | `namespaces/analytics/predictions.py` |
| Stream analítico en tiempo real | `GET /api/v1/analytics/live/stream` | `namespaces/analytics/live.py` |
| Stream SSE general | `GET /api/v1/sse/events` | `api/__init__.py` → `api/sse.py` |
| Sincronización offline | `GET /api/v1/sync/health`, `POST /push`, `GET /pull`, `POST /resolve-conflict` | `namespaces/core/sync_namespace.py` |
| Tipos de alimentación | `GET /api/v1/food_types` *(guion bajo)* | `namespaces/farm/food_types_namespace.py` |
| Rutas de administración | `GET /api/v1/route-administrations` *(guion)* | `namespaces/farm/route_administration_namespace.py` |

---

## Evolución y deuda técnica activa

### Deuda técnica verificada en disco

- **Consultas ORM directas fuera de capa de repositorio:** en código no comentado hay `185` usos de `.query.` en `45` archivos de `namespaces/` (`69` de `db.session.query(`) y `421` usos de `.query.` en `70` archivos de `services/` (`86` de `db.session.query(`).
- **Migraciones Alembic verificadas en PostgreSQL `5434` (`finca_db`):** `rls_core_tables_001` (`6/6` políticas RLS activas) y `perf005_tenant_delta_indexes` (`7/7` índices compuestos `(finca_id, is_deleted, updated_at)`) ya están aplicadas en el *head* único local.
- **Auditoría de índices multi-tenant:** documentada en `docs/architecture/tenant-indexes-audit.md` sobre los `65` modelos de `TENANT_MODELS`.
- **Migración FSD residual:** queda `1` archivo en `frontend/src/components/` (`Navigation/Breadcrumbs.tsx`).
- **Saneamientos ya completados (verificados en disco):** `shared/hooks/useResource.ts` fue reducido a `155` líneas delegando en `shared/hooks/resource/` (`11` módulos); `shared/api/client.ts` y `shared/api/offline/offlineQueue.ts` están modularizados.

### Implementado (Olas 1 a 8 verificadas)

> Balance acumulado de modularización: **31 archivos despiezados** (`27` verificados entre Olas 2 y 8 — `2` en Ola 2, `5` en Ola 3, `6` en Ola 4 incluyendo `crud_resources.py`, `4` en Ola 5, `5` en Ola 7 y `5` en Ola 8 — más `4` en disco en Ola 9 pendientes de verificación final).

#### Ola 1

- **Aislamiento multi-tenant y seguridad SSE (`tenant-sec`):**
  - `backend/app/utils/tenant_context.py` opera en modo *fail-closed* (`fk == -1` y `logger.error(..., exc_info=True)`) cuando falla la resolución del modelo padre en `TENANT_PARENT_MODELS`.
  - `backend/app/utils/sse_limiter.py` gestiona cupos SSE por usuario/IP con Redis (pipeline transaccional y TTL) y respaldo seguro en memoria con `threading.Lock`.
  - `backend/app/api/sse.py` valida `Origin` de forma exacta contra `CORS_ORIGINS`, excluye `*` y omite cabeceras CORS/credenciales cuando el origen no está autorizado o falta.
- **Sincronización offline con bloqueo optimista (`offline-sync`):**
  - `backend/app/services/sync_processor_service.py` valida `version_id` estricto (conserva fallback `updated_at > created_at_device` normalizado a UTC solo para clientes legados sin versión), protege metadatos sensibles, captura `StaleDataError`, registra `SyncConflict` de forma idempotente, aísla por `finca_id` (incluyendo referencias `animal_id`) y soporta `animals`, `control`, `treatments`, `milk_production` y `vaccinations`.
- **Infraestructura asíncrona, almacenamiento y base RLS (`infra-db`):**
  - `docker-compose.yaml` incorpora el perfil `async` con `villaluz-celery-worker` y `villaluz-celery-beat` (sin secretos ni fallbacks `${VAR:-secreto}`, `entrypoint: []`, red `coolify`, `TZ: America/Bogota`), además de passthroughs opcionales `STORAGE_BACKEND`, `LOCAL_STORAGE_DIR` y `S3_*`.
  - `backend/app/services/storage_provider.py` provee `LocalStorageProvider` y `S3StorageProvider` con factory `get_storage_provider(config)`.
  - `backend/app/utils/db_rls.py` y `backend/migrations/versions/rls_core_tables_001.py` definen la base idempotente de PostgreSQL Row-Level Security (no-op seguro fuera de PostgreSQL; único *head* Alembic encadenado sobre `regulatory001_sinigan_ica_pack`).
- **Dependencias frontend y trinquete incremental (`fe-deps`):**
  - Se eliminaron `chart.js`, `react-chartjs-2` y `react-icons` de `frontend/package.json` y `frontend/src/`.
  - Se agregó `npm run lint:architecture:changed` (`frontend/scripts/lint-architecture-changed.mjs`) para aplicar `eslint.architecture.config.js` solo sobre archivos `.ts`/`.tsx` nuevos o modificados.

#### Ola 2

- **Limpieza final de librerías duplicadas en frontend (`fe-deps`):** se eliminó `@tabler/icons-react` (preservando `228/228` exportaciones en `frontend/src/shared/ui/icons.ts` sobre `lucide-react`) y se retiraron `jest*` tras migrar las `3` pruebas restantes a `vitest` (reduciendo el build de `11.428` a `5.277` módulos transformados y el chunk `icons` de `68,16 kB` a `34,55 kB`).
- **Despiece de `AnimalHistoryModal.tsx` (`fe-hotspots`):** reducido de `1.792` a `221` líneas con `15` submódulos cohesivos bajo `frontend/src/widgets/dashboard/animal-history/`, preservando props, los `4` estados, accesibilidad y pruebas.
- **Hook RLS opt-in (`tenant-sec`):** `backend/app/utils/request_hooks.py` invoca `apply_rls_session_context` detrás de `DB_RLS_ENABLED` (valor por defecto `False`; ante error con la bandera activa responde *fail-closed* HTTP `503` `RLS_CONTEXT_ERROR`).
- **Despiece de `alert_engine.py` (`offline-sync`):** reducido de `1.204` a `163` líneas como fachada compatible de `AlertEngine`, con `7` submódulos funcionales (más `__init__.py`) en `backend/app/services/alert_engine_parts/`.
- **Despacho asíncrono e integración de almacenamiento (`infra-db`):** incorporados `backend/app/services/async_dispatch.py` (`213` L, `96 %` de cobertura; bandera `CELERY_ASYNC_DISPATCH`) y `backend/app/services/storage_integration.py` (`250` L, `98 %` de cobertura; claves aisladas por `finca_{id}/`).

#### Ola 3

- **Despiece de `utils/namespace_helpers/legacy.py` (`offline-sync`):** reducido de `2.355` a `58` líneas como fachada compatible con `9` módulos en `backend/app/utils/namespace_helpers/parts/`.
- **Despiece de `GanaderiaOperativaPage.tsx` (`fe-hotspots`):** reducido de `1.634` a `225` líneas con `13` submódulos bajo `frontend/src/pages/dashboard/campesino/ganaderia-operativa/`.
- **Despiece de `CustomReports.tsx` (`fe-deps`):** reducido de `1.485` a `108` líneas con `12` submódulos bajo `frontend/src/pages/dashboard/admin/analytics/custom-reports/`.
- **Despiece de `models/animals.py` (`tenant-sec`):** reducido de `1.321` a `304` líneas con `7` submódulos en `backend/app/models/animals_parts/`, preservando el esquema ORM idéntico (`cols`, `idxs`, `cons`, `rels` y `version_id_col`).
- **Despiece de `services/export_pdf_helpers.py` (`infra-db`):** reducido de `1.233` a `32` líneas como fachada compatible con `8` submódulos en `backend/app/services/export_pdf_parts/`. `backend/app/namespaces/core/alerts_namespace.py` (`392` L) se conservó intacto para preservar HTTP `202` y la aserción `delay.assert_called_once_with(1)`.

#### Ola 4

- **Despiece de `fields/index.tsx` (`fe-hotspots`):** reducido de `1.152` a `64` líneas con `9` módulos en `frontend/src/pages/dashboard/admin/fields/fields-page/`.
- **Despiece de `ImageManager.tsx` (`fe-deps`):** reducido de `1.127` a `172` líneas con `6` módulos en `frontend/src/shared/ui/common/image-manager/`.
- **Despiece de `auth_namespace.py` (`tenant-sec`):** reducido de `1.043` a `187` líneas con `6` módulos en `backend/app/namespaces/users/auth_parts/`, preservando `set_limiter` y controles de seguridad.
- **Despiece de `base_model.py` y `crud_resources.py` (`offline-sync`):** `backend/app/models/base_model.py` reducido de `936` a `260` líneas (`5` módulos en `base_model_parts/`, sin cambios de esquema ni `version_id`); `backend/app/utils/namespace_helpers/parts/crud_resources.py` reducido de `628` a `118` líneas delegando en `list_handlers.py` (`263` L) y `detail_handlers.py` (`294` L).
- **Despiece de `activity_namespace.py` y auditoría de índices (`infra-db`):** `backend/app/namespaces/core/activity_namespace.py` reducido de `813` a `79` líneas con `7` módulos en `activity_parts/`, y creada la auditoría estática `docs/architecture/tenant-indexes-audit.md` (`65` modelos de `TENANT_MODELS`).

#### Ola 5

- **Migración `perf005_tenant_delta_indexes.py` (`infra-db`):** *head* único Alembic (`regulatory001_sinigan_ica_pack` → `rls_core_tables_001` → `perf005_tenant_delta_indexes`); crea índices compuestos `(finca_id, is_deleted, updated_at)` en las `7` tablas de prioridad Alta (`animals`, `milk_production`, `treatments`, `vaccinations`, `control`, `transactions`, `sync_operations`). *Aplicada y verificada en PostgreSQL `127.0.0.1:5434/finca_db`.*
- **Despiece de `AnimalModalContent.tsx` (`fe-hotspots`):** reducido de `1.088` a `255` líneas con `7` módulos en `frontend/src/widgets/dashboard/animals/animal-modal-content/`.
- **Despiece de `membership_namespace.py` (`tenant-sec`):** reducido de `902` a `178` líneas con `6` módulos en `backend/app/namespaces/users/membership_parts/`.
- **Despiece de `ChatWidget.tsx` (`fe-deps`):** reducido de `1.051` a `106` líneas con `9` módulos en `frontend/src/widgets/chat/chat-widget/`.
- **Despiece de `analytics/legacy.py` (`offline-sync`):** reducido de `746` a `74` líneas con `7` módulos en `backend/app/namespaces/analytics/legacy_parts/`.

#### Ola 6 (cierre de migraciones y compuerta DevBrain)

- **Actualización de prueba de migraciones (`infra-db`):** `backend/tests/test_database_migration_process.py` verifica ahora la cadena lineal vigente (`perf005_tenant_delta_indexes` → `rls_core_tables_001` → `regulatory001_sinigan_ica_pack` → `perf004_core_finca_indexes`) con *head* único y todas las invariantes intactas (`28` pruebas verdes).
- **Compuerta DevBrain (`verifier`):** `Invoke-DevBrainGitGate.ps1 -Mode WorkingTree` superada con `EXIT 0` y **0 hallazgos** en archivos del swarm (los `2` avisos de modularidad corresponden a archivos previos de SINIGAN/ICA/regulatory).

#### Ola 7 (verificada; compuerta DevBrain `EXIT 0`)

- **Despiece de `ProximitySyncService.ts` (`offline-sync`):** reducido de `1.000` a `269` líneas con `7` módulos en `frontend/src/shared/api/offline/proximity-sync/` (singleton `proximitySync`, protocolos VLMSP LAN/Bluetooth/WebRTC y aislamiento `fincaId` preservados).
- **Despiece de `FloatingQuickActions.tsx` (`fe-hotspots`):** reducido de `1.014` a `229` líneas con `7` módulos en `frontend/src/widgets/dashboard/floating-quick-actions/` (RBAC, `localStorage`, badges y accesibilidad preservados).
- **Despiece de `multi_finca_namespace.py` (`tenant-sec`):** reducido de `731` a `166` líneas con `5` módulos en `backend/app/namespaces/finanzas/multi_finca_parts/` (`7` rutas HTTP, RBAC y aislamiento multi-tenant preservados).
- **Despiece de `growth_namespace.py` (`infra-db`):** reducido de `733` a `58` líneas con `5` módulos en `backend/app/namespaces/animals/growth_parts/` (`8` rutas y fórmulas ADG deterministas preservadas; corregida Regla 7.3 `es-CO` en `resources_bcs.py` usando «ganado»).
- **Despiece de `dependencyCheck.service.ts` (`fe-deps`):** reducido de `1.095` a `124` líneas con `6` módulos en `frontend/src/features/diagnostics/api/dependency-check/` (contratos y mensajes de diagnóstico preservados).
- **Compuerta DevBrain (`verifier`):** `Invoke-DevBrainGitGate.ps1 -Mode WorkingTree` superada con `EXIT 0` y **0 hallazgos** en archivos del swarm.

#### Ola 8 (verificada; compuerta DevBrain `EXIT 0`)

- **Despiece de `AssistedCalvingForm.tsx` (`fe-hotspots`):** reducido de `893` a `114` líneas con `6` módulos en `frontend/src/widgets/reproduction/assisted-calving/` (contratos, CSS, flujo de crías y accesibilidad preservados).
- **Despiece de `DiseaseDetailModalContent.tsx` (`fe-deps`):** reducido de `892` a `72` líneas con `7` módulos en `frontend/src/pages/dashboard/admin/diseases/components/disease-detail-modal/` (solo `recharts` y `lucide-react`, `4` estados y accesibilidad preservados).
- **Despiece de `animal_transfer_service.py` (`tenant-sec`):** reducido de `722` a `180` líneas con `6` módulos en `backend/app/services/animal_transfer_parts/` (clases, firmas, transacciones y aislamiento multi-finca preservados).
- **Despiece de `UserDetailPanel.tsx` (`offline-sync`):** reducido de `840` a `143` líneas con `6` módulos en `frontend/src/pages/dashboard/admin/users/components/user-detail-panel/` (accesibilidad y uniones estrictas de tipos preservadas).
- **Despiece de `api_docs_namespace.py` (`infra-db`):** reducido de `780` a `45` líneas con `6` módulos en `backend/app/namespaces/core/api_docs_parts/` (`4` rutas, modelos Swagger y colecciones Postman preservados; corregido `GET /api/v1/docs/postman` que devolvía HTTP `500` → `200`).
- **Compuerta DevBrain (`verifier`):** `Invoke-DevBrainGitGate.ps1 -Mode WorkingTree` superada con `EXIT 0`, `HATO_HITS: []` y **0 hallazgos** en archivos del swarm.

### Implementado en disco — Ola 9 (pendiente de verificación final de `verifier`)

- **Despiece de `UserHistoryModal.tsx` (`fe-deps`):** reducido de `839` a `104` líneas con `8` módulos en `frontend/src/widgets/dashboard/user-history-modal/` (solo `lucide-react`, lógica pura en `buildActivities.ts`, accesibilidad y `4` pestañas preservadas).
- **Despiece de `AnimalActionModalInstance.tsx` (`fe-hotspots`):** reducido de `842` a `168` líneas con `7` módulos en `frontend/src/widgets/dashboard/animal-action-modal/` (`10` `ModalType`s, `4` estados, dependencias de borrado y accesibilidad preservados).
- **Despiece de `seed_knowledge_base.py` (`infra-db`):** reducido de `755` a `49` líneas con `5` módulos en `backend/app/utils/seed_kb_parts/` (`12` eventos y `29` recomendaciones intactos; corregido bug de idempotencia `None == "None"` en reglas `IS_NULL`/`NOT_NULL`).
- **Despiece de `catalog_initializer.py` (`tenant-sec`):** ya aterrizado en disco (`57` líneas desde ~`638` líneas + `5` módulos en `backend/app/services/catalog_init_parts/`), pendiente de reporte final de `tenant-sec` y verificación de `verifier`.

### Pendientes futuros

- Versionar en conjunto `regulatory001_sinigan_ica_pack.py`, `rls_core_tables_001.py` y `perf005_tenant_delta_indexes.py` (cadena lineal única en Alembic; ya aplicadas en PostgreSQL `127.0.0.1:5434/finca_db`) y habilitar `DB_RLS_ENABLED=true` de forma gradual tras pruebas E2E con sesión real multi-finca.
