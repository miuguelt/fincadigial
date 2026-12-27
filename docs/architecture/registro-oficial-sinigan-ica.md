# Registro oficial colombiano (ICA / SINIGAN V6) e integración futura

**Estado:** Propuesto (pendiente de aprobación) · **Fecha:** 2026-12-26  
**Alcance:** `backend/app/models/`, `backend/app/services/`, `backend/app/namespaces/`, `frontend/src/widgets/regulatory/`, `frontend/src/features/regulatory-reports/`

## 1. Contexto normativo y de interoperabilidad (Colombia, 2026)

El registro y la trazabilidad oficial del ganado bovino y bufalino en Colombia se apoyan en cuatro trámites encadenados:

| Trámite / Instrumento | Autoridad | Función |
|---|---|---|
| **Hierro o marca quemada** | Alcaldía Municipal (Secretaría de Gobierno, Agricultura o UMATA) | Acredita legalmente la propiedad ante Policía y Fiscalía; evita duplicidad de marcas en el municipio. |
| **RSPP** (Registro Sanitario de Predio Pecuario, 12 dígitos) | ICA (oficina local) | Identifica epidemiológicamente el predio. Requisito previo para movilización y trámites SINIGAN. |
| **RUV** (Registro Único de Vacunación) | Fedegán / ICA (ciclos oficiales) | Certifica vacunación oficial (fiebre aftosa y brucelosis; o APNV cuando aplica). Alimenta el inventario oficial del predio. |
| **SINIGAN V6** (`sinigan.co`) | MinAgricultura / ICA / Fedegán | Plataforma oficial obligatoria en Colombia desde el primer semestre de 2026 (reemplazó V5 e integró flujos de SIGMA). Gestiona **DIN** (chapeta visual + chip `ISO 11784/11785` 134,2 kHz FDX-B/HDX), **Bono de Venta** y **GSMI** (Guía Sanitaria de Movilización Interna digital, con inicio y cierre por transportador en la app oficial). |

### Realidad técnica de conexión a API

- **No existe API pública ni web service abierto** de autoservicio para software ganadero privado.
- SINIGAN V6 contempla interoperabilidad institucional, pero únicamente bajo **convenio formal con el ICA / MinAgricultura**, roles autorizados y auditorías de seguridad.
- Queda **prohibido** usar *scraping*, ingeniería inversa o endpoints no oficiales, porque expone a los usuarios y predios a bloqueos o sanciones.
- Por lo tanto, la integración inmediata viable es **operación asistida de doble vía** (exportación/importación estructurada + captura real de DIN por lector LF) sobre un **puerto desacoplado** listo para conectar un proveedor oficial cuando exista convenio.

## 2. Estado actual en VillaLuz y brechas detectadas

VillaLuz ya cuenta con piezas relevantes:

- `Finca.ica_registration` en `backend/app/models/finca.py`.
- `SiniganRegistrations` en `backend/app/models/sinigan_registrations.py` (`arete_sinigan`, `fecha_registro`, `predio_origen`, `guia_movilizacion`).
- `AnimalMovement` en `backend/app/models/animal_movements.py` (`rpp_destino_externo` de 12 dígitos, `arete_sinigan`, `guia_movilizacion`, `ruv_vacunacion`, placa, conductor, cédula y precinto).
- `AnimalIdentity` en `backend/app/models/animal_transfers.py` (`PROVISIONAL`, `UNVERIFIED`, `VERIFIED`, `REJECTED`, `REVOKED`), alineado con `docs/architecture/animal-transfer-and-identity.md`.
- Identificación electrónica NFC + LF 134,2 kHz (`lf_tag_code`, `nfc_uid`) documentada en `docs/architecture/identificacion-electronica-nfc.md`.
- `RegulatoryReportsService` (`backend/app/services/regulatory_reports_service.py`) y `regulatory_reports_namespace.py` (`/api/v1/regulatory-reports/{inventory,movements,health}` en CSV/PDF/JSON).

### Brechas y defectos críticos encontrados

1. **Verificación falsa en `SiniganService`:** en `backend/app/services/sinigan_service.py` (líneas 149-152), cuando el usuario digita un `guia_movilizacion`, el servicio asigna `AnimalIdentityStatus.VERIFIED`. Esto contradice `docs/architecture/animal-transfer-and-identity.md`: ningún dato ingresado manualmente puede mostrarse como verificado sin respuesta oficial de la autoridad.
2. **Datos de ejemplo fijos en `GSMIAssistantModal.tsx`:** `frontend/src/widgets/regulatory/GSMIAssistantModal.tsx` inicializa predio, código DANE/RSPP, destino, receptor, placa y conductor con valores hardcodeados, usa `animal.record` en vez de `arete_sinigan` y no persiste borradores en `animal_movements`.
3. **Duplicación de identidad oficial:** el código DIN/SINIGAN coexiste en `animal_identities.official_code`, `sinigan_registrations.arete_sinigan`, `animal_movements.arete_sinigan` y `animals.lf_tag_code` sin una jerarquía SSoT formal.
4. **Faltan entidades prediales y documentales:** no existe modelado del **RSPP con vigencia**, **Hierro/Marca municipal**, **ciclos RUV por predio**, **Bono de Venta**, ni **adjuntos privados con hash SHA-256**.
5. **Sin flujo de conciliación:** solo hay exportación básica CSV/PDF; no existe importador con vista previa de diferencias (*diff*) para conciliar contra el censo descargado de SINIGAN V6.

## 3. Decisiones acordadas

Resultado de la sesión de alineación del 2026-12-26:

1. **Objetivo:** operación asistida inmediata + arquitectura desacoplada lista para una futura API oficial (sin esperar convenio para entregar valor).
2. **SSoT de identidad y verificación estricta:** `animal_identities` es la única fuente de verdad (`official_code`, `official_system`, `status`, `verification_reference`, `evidence_hash`, `verified_at`). `sinigan_registrations` se conserva sincronizado por compatibilidad con reportes y trámites existentes. Ningún dato digitado manualmente se marca como `VERIFIED`.
3. **Alcance documental del predio (pack completo):** RSPP validado (12 dígitos + vigencia), Hierro/Marca municipal, RUV por ciclo oficial y Bono de Venta en transferencias y movimientos.
4. **Intercambio de doble vía con SINIGAN V6:** exportación `CSV`/`XLSX` con columnas oficiales + importación de censo/respuesta con tabla de *staging*, cálculo de discrepancias y confirmación humana antes de aplicar cambios.
5. **Asistente GSMI:** eliminar valores fijos, cargar datos reales de la finca y de cada animal (`DIN`, retiros sanitarios), permitir guardar un **borrador** en `animal_movements` (pendiente de radicar número GSMI/Bono de Venta) y generar la hoja de preparación en PDF.
6. **Evidencia documental y alertas:** adjuntos privados por finca (PDF/imagen) con acceso autenticado por membresía, `evidence_hash` SHA-256 e indicación de integridad, más alertas preventivas **no bloqueantes** por vencimiento próximo de RSPP, ciclo RUV o plazo de identificación de crías.
7. **Forma de entrega:** aprobar este documento de arquitectura antes de modificar código o aplicar migraciones.

## 4. Diseño de datos (PostgreSQL)

Se adopta un modelo aditivo para no romper flujos ni reportes actuales. Las tablas nuevas siguen aislamiento multi-tenant por `finca_id` y el presupuesto modular de `docs/architecture/README.md`.

### 4.1. Regla SSoT sobre identidad del animal

- `animal_identities` es la fuente autoritativa del DIN/código oficial:
  - `official_system`: `"SINIGAN"` (extensible a otros sistemas oficiales).
  - `status`:
    - `PROVISIONAL`: cría nacida en finca (`BORN_ON_FARM`) dentro del plazo operativo (`ANIMAL_PROVISIONAL_DAYS`).
    - `UNVERIFIED`: código DIN/visual registrado localmente o con soporte cargado manualmente por el usuario (sin respuesta de la autoridad).
    - `VERIFIED`: **solo** alcanzable mediante un `OfficialRegistryProvider` autenticado con respuesta oficial firmada/referenciada.
    - `REJECTED` / `REVOKED`: rechazo o revocación oficial.
  - `evidence_hash`: SHA-256 del documento soporte cuando se adjunte.
- `sinigan_registrations`: se mantiene sincronizado en la misma transacción desde `SiniganService` para no romper consultas históricas, `regulatory_reports_service.py` ni contratos previos.
- `animals.lf_tag_code`: sigue almacenando el serial físico LF `ISO 11784/11785` (15 dígitos). Cuando un DIN `DIN_ISO_11784` se asigna en `SiniganService`, se hidrata `lf_tag_code` si está vacío, validando que no colisione con otro animal.

### 4.2. Tablas nuevas propuestas

#### `farm_regulatory_profiles` (1:1 con `finca`)
Complementa `finca.ica_registration` sin sobrecargar el modelo `Finca`:
- `id`, `finca_id` (unique FK `finca.id`), `rspp_code` (`VARCHAR(12)`, validado `^\d{12}$`), `rspp_status` (`ACTIVO` | `EN_TRAMITE` | `VENCIDO` | `SUSPENDIDO`), `rspp_issued_at`, `rspp_expires_at`, `ica_office` (`VARCHAR(120)`), `municipality_dane_code` (`VARCHAR(5)`), `holder_name`, `holder_document_type`, `holder_document_number`, `rspp_document_id` (FK `regulatory_documents.id`, nullable), timestamps.
- Sincronización: al actualizar `rspp_code`, se refleja en `finca.ica_registration` por compatibilidad.

#### `farm_brands` (Hierro / Marca municipal, 1:N con `finca`)
- `id`, `finca_id` (FK `finca.id`), `brand_name` / descripción visual, `registration_number`, `municipality`, `department`, `authority_office` (ej. Secretaría de Gobierno / UMATA), `registered_at`, `expires_at` (nullable), `is_active` (bool), `document_id` (FK `regulatory_documents.id`, nullable), timestamps.

#### `ruv_cycles` (Ciclos de vacunación oficial RUV, 1:N con `finca`)
- `id`, `finca_id` (FK `finca.id`), `ruv_number` (`VARCHAR(50)`), `cycle_code` (ej. `2026-C1`, `2026-C2`), `record_type` (`RUV` | `APNV`), `vaccinated_at`, `next_cycle_due_at`, `executing_entity` (ej. Fedegán / organización autorizada), `bovine_count`, `buffalo_count` (nullable), `declared_inventory_total`, `document_id` (FK `regulatory_documents.id`, nullable), `notes`, timestamps.
- Unicidad: `(finca_id, ruv_number)`.

#### `regulatory_documents` (Bóveda de adjuntos privados)
- `id`, `finca_id` (FK `finca.id`), `doc_type` (`RSPP` | `HIERRO` | `RUV` | `APNV` | `GSMI` | `BONO_VENTA` | `DIN_SOPORTE` | `CONCILIACION_SINIGAN` | `OTRO`), `original_filename`, `storage_key` (ruta interna fuera de `static/`), `mime_type` (allowlist: `application/pdf`, `image/jpeg`, `image/png`, `image/webp`), `size_bytes`, `sha256_hash` (`VARCHAR(64)`), `uploaded_by` (FK `user.id`), `uploaded_at`, `expires_at` (nullable).
- Regla de acceso: jamás se sirve por URL pública; se descarga únicamente vía endpoint autenticado que valide membresía activa en `finca_id`.

#### `sinigan_reconciliation_batches` y `sinigan_reconciliation_items` (Staging de conciliación)
- **Batch:** `id`, `finca_id`, `source_document_id` (FK `regulatory_documents.id`), `source_format` (`CSV` | `XLSX`), `status` (`PARSED` | `REVIEWING` | `APPLIED` | `CANCELLED`), `total_rows`, `matched_count`, `mismatch_count`, `missing_local_count`, `missing_official_count`, `uploaded_by`, `applied_by`, `applied_at`, timestamps.
- **Item:** `id`, `batch_id` (FK CASCADE), `row_number`, `official_code` (DIN/visual), `animal_id` (nullable FK `animals.id`), `match_status` (`MATCH` | `MISMATCH` | `ONLY_IN_SINIGAN` | `ONLY_IN_VILLALUZ` | `INVALID_ROW`), `raw_payload` (`JSONB`), `diff_payload` (`JSONB`), `resolution` (`PENDING` | `ACCEPT_OFFICIAL` | `KEEP_LOCAL` | `CREATE_DRAFT_ANIMAL` | `IGNORE`), `resolved_by`, `resolved_at`.

### 4.3. Ajustes incrementales a tablas existentes

- `animal_movements`:
  - `movement_status`: `BORRADOR` | `RADICADO` | `EN_TRANSITO` | `CERRADO` | `ANULADO` (default `RADICADO` para filas históricas y `BORRADOR` cuando nace del asistente GSMI sin número de guía).
  - `bono_venta_numero` (`VARCHAR(60)`, nullable).
  - `bono_venta_fecha` (`DATE`, nullable).
  - `ruv_cycle_id` (FK `ruv_cycles.id`, nullable).
  - `gsmi_document_id` (FK `regulatory_documents.id`, nullable).
  - `bono_document_id` (FK `regulatory_documents.id`, nullable).
- `animal_transfers`:
  - `bono_venta_numero` (`VARCHAR(60)`, nullable).
  - `bono_venta_fecha` (`DATE`, nullable).
  - `bono_document_id` (FK `regulatory_documents.id`, nullable).

## 5. Arquitectura del adaptador oficial desacoplado

Se define un puerto en `backend/app/services/official_registry/ports.py` para aislar cualquier integración futura:

```python
class OfficialRegistryProvider(Protocol):
    provider_code: str  # "manual_exchange" | "sinigan_v6_api"

    def supports_live_verification(self) -> bool: ...
    def verify_animal_identity(self, *, official_code: str, rspp_code: str) -> VerificationResult: ...
    def fetch_farm_inventory(self, *, rspp_code: str) -> InventorySnapshotResult: ...
    def submit_movement_draft(self, *, movement_payload: dict) -> SubmissionResult: ...
```

- **Implementación inicial (`ManualExchangeProvider`):**
  - `supports_live_verification()` devuelve `False`.
  - Nunca emite llamadas HTTP ni cambia `AnimalIdentity.status` a `VERIFIED`.
  - Canaliza la operación hacia exportación `CSV`/`XLSX` y lotes de conciliación.
- **Implementación futura (`SiniganV6ApiProvider`):**
  - Se activará únicamente por configuración cuando exista convenio formal con ICA/MinAgricultura y credenciales gestionadas fuera del repositorio.
  - Es el único componente autorizado para asignar `AnimalIdentityStatus.VERIFIED` con `verification_reference` y `verified_at`.

## 6. Formato de intercambio de doble vía (`CSV` / `XLSX`)

Se amplían los reportes existentes en `RegulatoryReportsService` sin romper las columnas actuales (se agregan nuevas al final o mediante `?schema=sinigan_v6`):

### 6.1. Inventario (`GET /api/v1/regulatory-reports/inventory?format=csv|xlsx|pdf|json&schema=sinigan_v6`)
Columnas mínimas: `rspp_predio`, `marca_hierro_registro`, `ruv_vigente`, `id_animal_local`, `numero_arete_interno`, `arete_sinigan_din`, `tipo_codigo` (`DIN_ISO_11784` | `VISUAL_COL` | `PROVISIONAL`), `estado_verificacion_local`, `codigo_rfid_lf`, `especie`, `raza`, `sexo`, `fecha_nacimiento`, `edad_meses`, `peso_kg`, `estado_animal`, `potrero_ubicacion`, `fecha_ingreso`, `alerta_retiro_sanitario`.

### 6.2. Movimientos (`GET /api/v1/regulatory-reports/movements?...&schema=sinigan_v6`)
Columnas mínimas: `rspp_origen`, `rspp_destino`, `predio_destino`, `fecha_movimiento`, `tipo_movimiento`, `estado_movimiento`, `arete_sinigan_din`, `numero_arete_interno`, `numero_gsmi`, `numero_bono_venta`, `fecha_bono_venta`, `ruv_vigente`, `comprador_nombre`, `comprador_documento`, `placa_vehiculo`, `conductor_nombre`, `conductor_documento`, `precinto_seguridad`, `observaciones`.

### 6.3. Importación de conciliación
- Acepta `CSV` (UTF-8, `;` o `,`) y `XLSX` con mapeo flexible de encabezados (validado en backend con límite de tamaño y filas).
- No modifica `animals`, `animal_identities` ni `sinigan_registrations` al subir el archivo.
- Solo aplica las resoluciones que el usuario confirme explícitamente por fila o por lote, dejando trazabilidad en `audit`/bitácora e invalidando cachés (`emitDataRefresh('animals')`).

## 7. Contratos API REST propuestos

Todos bajo `/api/v1/` con JWT, aislamiento por `finca_id` y verificación de rol:

- **Perfil regulatorio de finca** (`/api/v1/regulatory/profile`): `GET`, `PUT` (RSPP 12 dígitos, vigencia, oficina ICA, DANE municipio).
- **Hierros municipales** (`/api/v1/regulatory/brands`): `GET`, `POST`, `PATCH /{id}`.
- **Ciclos RUV** (`/api/v1/regulatory/ruv-cycles`): `GET`, `POST`, `PATCH /{id}`.
- **Documentos privados** (`/api/v1/regulatory/documents`): `POST` (multipart, allowlist MIME + SHA-256), `GET`, `GET /{id}/download` (streaming autenticado por membresía), `DELETE /{id}` (soft delete).
- **Alertas preventivas** (`/api/v1/regulatory/alerts`): `GET` (RSPP próximo a vencer/vencido, RUV próximo a vencer, crías próximas a `identification_due_at`, borradores GSMI pendientes de radicar). No bloqueantes.
- **Conciliación SINIGAN** (`/api/v1/regulatory/reconciliation/batches`): `POST` (cargar CSV/XLSX), `GET`, `GET /{id}`, `PATCH /{id}/items/{item_id}`, `POST /{id}/apply`.
- **Borrador GSMI desde el asistente**: reutiliza `POST /api/v1/animals/movements/` con `movement_status="BORRADOR"` (sin exigir `guia_movilizacion` ni `bono_venta_numero` aún) y `PATCH /api/v1/animals/movements/{id}` al radicar los números oficiales.

## 8. Seguridad, privacidad y cumplimiento legal

- **Sin credenciales ni secretos en código:** futuras llaves del convenio ICA irán en el gestor de secretos del entorno de producción.
- **Aislamiento multi-tenant estricto:** cada tabla y descarga verifica membresía activa en `finca_id` (alineado con `tenant_isolation_tested` y `private_file_access_enforced` de `scripts/Test-ColombiaLegalCompliance.ps1`).
- **Privacidad de terceros (Ley 1581 de 2012):** cédulas/NIT de conductores y compradores solo se muestran a roles autorizados (`Propietario`, `Administrador`, `Capataz`) y no viajan en el historial sanitario portátil entre fincas (`animal-transfer-and-identity.md`).
- **Integridad probatoria:** todo archivo guardado registra `sha256_hash`; en la UI se distingue claramente entre *«Registrado por el usuario (sin verificar por el ICA)»* y *«Verificado oficialmente»*.
- **Alertas no bloqueantes:** la app informa riesgos (retiro sanitario activo, RSPP/RUV vencido, cría sin DIN), pero no impide registrar hechos reales de campo.

## 9. Plan de implementación por fases

| Fase | Alcance | Validación mínima |
|---|---|---|
| **Fase 1 — Corrección SSoT y puerto** | Corregir `SiniganService` (dejar de marcar `VERIFIED` por `guia_movilizacion` manual), crear `official_registry/ports.py` + `ManualExchangeProvider`, limpiar datos fijos de `GSMIAssistantModal.tsx`. | Pruebas unitarias de `SiniganService` y del proveedor; verificar en UI que `GSMIAssistantModal` carga datos reales y respeta estados. |
| **Fase 2 — Modelo predial y adjuntos** | Migración Alembic (`farm_regulatory_profiles`, `farm_brands`, `ruv_cycles`, `regulatory_documents`, columnas aditivas en `animal_movements` y `animal_transfers`), endpoints CRUD y descarga privada con SHA-256. | Pruebas de aislamiento multi-tenant, validación de RSPP 12 dígitos, MIME/tamaño, hash SHA-256 y migración reversible. |
| **Fase 3 — Doble vía SINIGAN V6 y borradores GSMI** | Ampliar `RegulatoryReportsService` con `schema=sinigan_v6` (`CSV`/`XLSX`), implementar lotes de conciliación (`sinigan_reconciliation_*`) y persistencia de borradores desde `GSMIAssistantModal`. | Pruebas de generación CSV/XLSX, parseo/diff/aplicación controlada de conciliación y guardado/radicación de borrador GSMI. |
| **Fase 4 — Alertas preventivas y UI operativa** | Panel de cumplimiento predial (RSPP, Hierros, RUV, documentos, conciliación) y alertas preventivas no bloqueantes en el flujo de animales y movilización. | QA visual responsivo y E2E del flujo completo (cargar RSPP/RUV → crear borrador GSMI → exportar CSV → importar conciliación). |

## 10. Preguntas abiertas antes de iniciar Fase 1

1. **Almacenamiento privado en producción:** confirmar la ruta/volumen privado fuera de `static/` (o bucket compatible S3 cuando aplique en VPS/Coolify) para `regulatory_documents`.
2. **Días de anticipación de alertas:** definir el umbral por defecto para avisar vencimiento próximo de RSPP, ciclo RUV y `identification_due_at` (propuesta inicial: 30 días).
3. **Permisos de conciliación:** confirmar si `Capataz` puede crear y preparar lotes de conciliación mientras solo `Propietario`/`Administrador` pueden ejecutar `apply`.
