# Auditoría estática de índices compuestos multi-tenant (`TENANT_MODELS`)

> **Alcance:** inspección estática del código en `backend/app/models/` respecto al registro `TENANT_MODELS` (65 modelos) y `TENANT_PARENT_MODELS` (2 modelos) en [tenant_context.py](file:///c:/Users/Miguel/Documents/Aplicaciones/_projects/villaluz/backend/app/utils/tenant_context.py). No se ejecutaron migraciones ni consultas contra PostgreSQL `5434`.

## Resumen cuantitativo

| Categoría | Cantidad | Participación |
| --- | ---: | ---: |
| Modelos en `TENANT_MODELS` | 65 | 100,0 % |
| Con índice compuesto con `finca_id` líder (`COMPOSITE_FINCA`) | 22 | 33,8 % |
| Con índice `(finca_id, is_deleted, updated_at)` para delta sync | 0 | 0,0 % |
| Solo con índice simple `(finca_id)` (`SINGLE_FINCA`) | 24 | 36,9 % |
| Sin índice explícito con `finca_id` líder en `__table_args__` (`NO_FINCA_INDEX`) | 17 | 26,2 % |
| Modelos puente heredados por padre (`TENANT_PARENT_MODELS`) | 2 | 3,1 % |

> **Nota metodológica:** la inspección se realizó mediante análisis AST sobre `__table_args__` (`Index` y `UniqueConstraint`). Algunos modelos en `NO_FINCA_INDEX` podrían declarar `index=True` a nivel de columna individual en un `db.Column(...)`, pero ninguno declara en `__table_args__` un índice compuesto `(finca_id, is_deleted, updated_at)` apto para delta sync o paginación filtrada por tenant.

## 1. Modelos con índice compuesto `finca_id` líder (22)

Ninguno incluye todavía `(finca_id, is_deleted, updated_at)`. Los índices existentes priorizan estado o fecha de negocio:

| Modelo | Tabla | Archivo | Índices compuestos actuales |
| --- | --- | --- | --- |
| `AnimalAlert` | `animal_alerts` | `app/models/alerts.py` | `(finca_id, triggered_at)`, `(finca_id, priority, triggered_at)` |
| `AnimalCarePlan` | `animal_care_plans` | `app/models/animal_care_plans.py` | `(finca_id, status)` |
| `Animals` | `animals` | `app/models/animals.py` | `(finca_id, status)` |
| `BodyConditionScore` | `body_condition_scores` | `app/models/body_condition_scores.py` | `(finca_id, score_date)` |
| `ClimateRiskAlert` | `climate_risk_alerts` | `app/models/campesino.py` | `(finca_id, severity)` |
| `Control` | `control` | `app/models/control.py` | `(finca_id, checkup_date)` |
| `CropActivity` | `crop_activities` | `app/models/campesino.py` | `(finca_id, activity_type)` |
| `CropPlot` | `crop_plots` | `app/models/campesino.py` | `(finca_id, status)` |
| `Device` | `devices` | `app/models/sync.py` | `uq(finca_id, device_id)`, `(finca_id, status)` |
| `ManagementPlan` | `management_plans` | `app/models/management_plans.py` | `(finca_id, status)` |
| `MarketOffer` | `market_offers` | `app/models/market_offer.py` | `(finca_id, status)` |
| `MilkProduction` | `milk_production` | `app/models/milk_production.py` | `(finca_id, date)` |
| `NodeMessage` | `node_messages` | `app/models/node_message.py` | `(finca_id, recipient_user_id)`, `(finca_id, recipient_node_id)` |
| `PastureAforo` | `pasture_aforos` | `app/models/operational.py` | `(finca_id, field_id, created_at)` |
| `SeasonalAdjustment` | `seasonal_adjustments` | `app/models/seasonal_adjustments.py` | `uq(finca_id, month)` |
| `SyncOperation` | `sync_operations` | `app/models/sync.py` | `(finca_id, status)`, `(finca_id, id)` |
| `Tasks` | `tasks` | `app/models/tasks.py` | `(finca_id, status)` |
| `TechnicalAssistanceRequest` | `technical_assistance_requests` | `app/models/campesino.py` | `(finca_id, status)` |
| `TreatmentProtocol` | `treatment_protocols` | `app/models/treatment_protocols.py` | `(finca_id, disease_id)` |
| `Treatments` | `treatments` | `app/models/treatments.py` | `(finca_id, treatment_date)` |
| `Vaccinations` | `vaccinations` | `app/models/vaccinations.py` | `(finca_id, vaccination_date)` |
| `WaterSource` | `water_sources` | `app/models/campesino.py` | `(finca_id, source_type)` |

## 2. Modelos solo con índice simple `(finca_id)` (24)

Candidatos directos a migración aditiva cuando crezca el volumen por finca:

- `ActivityDailyAgg` (`activity_daily_agg`) — priorizar `(finca_id, date, actor_id)` para `/activity/me/summary` y `/activity/filters`.
- `ActivityLog` (`activity_log`) — priorizar `(finca_id, created_at, id)` para paginación keyset.
- `AnimalAlertConfig` (`animal_alert_configs`)
- `AnimalCarePlanStage` (`animal_care_plan_stages`)
- `AnimalDiseaseProgress` (`animal_disease_progress`)
- `AnimalDiseases` (`animal_diseases`)
- `AnimalFields` (`animal_fields`)
- `AnimalHealthHistory` (`animal_health_history`)
- `AnimalImages` (`animal_images`)
- `AnimalProductionMetrics` (`animal_production_metrics`)
- `AttachmentBlob` (`attachment_blobs`)
- `Fields` (`fields`)
- `InventoryLot` (`inventory_lots`)
- `InventoryMovement` (`inventory_movements`)
- `LactationCycle` (`lactation_cycles`)
- `Offspring` (`offspring`)
- `ProductionTarget` (`production_targets`)
- `ReproductiveEvent` (`reproductive_events`)
- `SiniganRegistrations` (`sinigan_registrations`)
- `SyncConflict` (`sync_conflicts`)
- `SyncOperationReceipt` (`sync_operation_receipts`)
- `SyncSession` (`sync_sessions`)
- `TaskCompletionRecord` (`task_completion_records`)
- `Transaction` (`transactions`) — priorizar `(finca_id, is_deleted, date)`.

## 3. Modelos sin índice `finca_id` explícito en `__table_args__` (17)

`AnimalGroup`, `ChatMessage`, `Diseases`, `FarmExpenses`, `FoodTypes`, `GeneticImprovements`, `Infrastructure`, `JoinRequest`, `LivestockSummary`, `Medications`, `MilkSummary`, `OperationalCost`, `RouteAdministration`, `TreatmentProtocolInsumo`, `UserLocation`, `Vaccines`, `WaterMeasurement`.

## 4. Priorización recomendada para próxima migración Alembic (no aplicada aún)

1. **Prioridad Alta (delta sync offline + RLS):**
   - `animals`: `(finca_id, is_deleted, updated_at)`
   - `milk_production`: `(finca_id, is_deleted, updated_at)`
   - `treatments`: `(finca_id, is_deleted, updated_at)`
   - `vaccinations`: `(finca_id, is_deleted, updated_at)`
   - `control`: `(finca_id, is_deleted, updated_at)`
   - `transactions`: `(finca_id, is_deleted, updated_at)`
   - `sync_operations`: `(finca_id, is_deleted, updated_at)`
2. **Prioridad Media (feed de actividad y paginación keyset):**
   - `activity_log`: `(finca_id, created_at, id)`
   - `activity_daily_agg`: `(finca_id, date, actor_id)`
   - `chat_messages`: `(finca_id, created_at, id)`
3. **Prioridad Baja (catálogos por finca y resúmenes):**
   - `fields`, `diseases`, `medications`, `vaccines`, `food_types`, `route_administrations`, `livestock_summary`, `milk_summary`.
