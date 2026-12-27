export type RsppStatus = 'ACTIVO' | 'EN_TRAMITE' | 'VENCIDO' | 'SUSPENDIDO';

export type RuvRecordType = 'RUV' | 'APNV';

export type RegulatoryDocType =
  | 'RSPP'
  | 'HIERRO'
  | 'RUV'
  | 'APNV'
  | 'GSMI'
  | 'BONO_VENTA'
  | 'DIN_SOPORTE'
  | 'CONCILIACION_SINIGAN'
  | 'OTRO';

export type ReconciliationSourceFormat = 'CSV' | 'XLSX';

export type ReconciliationBatchStatus =
  | 'PARSED'
  | 'REVIEWING'
  | 'APPLIED'
  | 'CANCELLED';

export type ReconciliationMatchStatus =
  | 'MATCH'
  | 'MISMATCH'
  | 'ONLY_IN_SINIGAN'
  | 'ONLY_IN_VILLALUZ'
  | 'INVALID_ROW';

export type ReconciliationResolution =
  | 'PENDING'
  | 'ACCEPT_OFFICIAL'
  | 'KEEP_LOCAL'
  | 'CREATE_DRAFT_ANIMAL'
  | 'IGNORE';

export type RegulatoryAlertSeverity = 'info' | 'warning' | 'critical';

export interface FarmRegulatoryProfile {
  id: number;
  finca_id: number;
  finca_name?: string | null;
  rspp_code?: string | null;
  rspp_status?: RsppStatus | null;
  rspp_issued_at?: string | null;
  rspp_expires_at?: string | null;
  ica_office?: string | null;
  municipality_dane_code?: string | null;
  holder_name?: string | null;
  holder_document_type?: string | null;
  holder_document_number?: string | null;
  rspp_document_id?: number | null;
  created_at?: string | null;
  updated_at?: string | null;
}

export interface FarmRegulatoryProfileInput {
  rspp_code: string;
  rspp_status?: RsppStatus;
  rspp_issued_at?: string | null;
  rspp_expires_at?: string | null;
  ica_office?: string | null;
  municipality_dane_code?: string | null;
  holder_name?: string | null;
  holder_document_type?: string | null;
  holder_document_number?: string | null;
  rspp_document_id?: number | null;
}

export interface FarmBrand {
  id: number;
  finca_id: number;
  brand_name: string;
  registration_number?: string | null;
  municipality?: string | null;
  department?: string | null;
  authority_office?: string | null;
  registered_at?: string | null;
  expires_at?: string | null;
  is_active: boolean;
  document_id?: number | null;
  created_at?: string | null;
  updated_at?: string | null;
}

export interface FarmBrandInput {
  brand_name: string;
  registration_number?: string | null;
  municipality?: string | null;
  department?: string | null;
  authority_office?: string | null;
  registered_at?: string | null;
  expires_at?: string | null;
  is_active?: boolean;
  document_id?: number | null;
}

export type FarmBrandUpdateInput = Partial<FarmBrandInput>;

export interface RuvCycle {
  id: number;
  finca_id: number;
  ruv_number: string;
  cycle_code?: string | null;
  record_type: RuvRecordType;
  vaccinated_at?: string | null;
  next_cycle_due_at?: string | null;
  executing_entity?: string | null;
  bovine_count?: number | null;
  buffalo_count?: number | null;
  declared_inventory_total?: number | null;
  document_id?: number | null;
  notes?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
}

export interface RuvCycleInput {
  ruv_number: string;
  cycle_code?: string | null;
  record_type?: RuvRecordType;
  vaccinated_at?: string | null;
  next_cycle_due_at?: string | null;
  executing_entity?: string | null;
  bovine_count?: number | null;
  buffalo_count?: number | null;
  declared_inventory_total?: number | null;
  document_id?: number | null;
  notes?: string | null;
}

export type RuvCycleUpdateInput = Partial<RuvCycleInput>;

export interface RegulatoryDocument {
  id: number;
  finca_id: number;
  doc_type: RegulatoryDocType;
  original_filename: string;
  mime_type: string;
  size_bytes: number;
  sha256_hash: string;
  uploaded_by?: number | null;
  uploaded_at?: string | null;
  expires_at?: string | null;
}

export interface RegulatoryDocumentListParams {
  doc_type?: RegulatoryDocType;
}

export interface RegulatoryAlertItem {
  code: string;
  category?: string;
  severity: RegulatoryAlertSeverity | string;
  title?: string;
  message: string;
  due_date?: string | null;
  days_remaining?: number | null;
  entity_type?: string | null;
  entity_id?: number | null;
  blocking?: boolean;
}

export interface RegulatoryAlertsResponse {
  reference_date?: string;
  warning_days?: number;
  generated_at?: string;
  total?: number;
  blocking?: boolean;
  alerts: RegulatoryAlertItem[];
}

export interface SiniganReconciliationItem {
  id: number;
  batch_id: number;
  row_number: number;
  official_code?: string | null;
  animal_id?: number | null;
  match_status: ReconciliationMatchStatus;
  raw_payload: Record<string, unknown>;
  diff_payload?: Record<string, unknown> | null;
  resolution: ReconciliationResolution;
  resolved_by?: number | null;
  resolved_at?: string | null;
}

export interface SiniganReconciliationBatch {
  id: number;
  finca_id: number;
  source_document_id?: number | null;
  source_format: ReconciliationSourceFormat;
  status: ReconciliationBatchStatus;
  total_rows: number;
  matched_count: number;
  mismatch_count: number;
  missing_local_count: number;
  missing_official_count: number;
  uploaded_by?: number | null;
  applied_by?: number | null;
  applied_at?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
}

export interface SiniganReconciliationBatchDetail
  extends SiniganReconciliationBatch {
  items: SiniganReconciliationItem[];
}

export interface ResolveReconciliationItemInput {
  resolution: ReconciliationResolution;
}

export interface ApplyReconciliationBatchResult
  extends SiniganReconciliationBatchDetail {
  applied_updates: number;
  created_drafts: number;
}
