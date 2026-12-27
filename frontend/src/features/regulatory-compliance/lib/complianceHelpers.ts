import type {
  ReconciliationBatchStatus,
  ReconciliationMatchStatus,
  ReconciliationResolution,
  RegulatoryDocType,
  RsppStatus,
} from '@/entities/regulatory';

export const RSPP_STATUS_LABELS: Record<RsppStatus, string> = {
  ACTIVO: 'Activo',
  EN_TRAMITE: 'En trámite',
  VENCIDO: 'Vencido',
  SUSPENDIDO: 'Suspendido',
};

export const DOC_TYPE_LABELS: Record<RegulatoryDocType, string> = {
  RSPP: 'RSPP',
  HIERRO: 'Hierro / Marca',
  RUV: 'RUV',
  APNV: 'APNV',
  GSMI: 'GSMI',
  BONO_VENTA: 'Bono de venta',
  DIN_SOPORTE: 'Soporte DIN',
  CONCILIACION_SINIGAN: 'Conciliación SINIGAN',
  OTRO: 'Otro',
};

export const BATCH_STATUS_LABELS: Record<ReconciliationBatchStatus, string> = {
  PARSED: 'Analizado',
  REVIEWING: 'En revisión',
  APPLIED: 'Aplicado',
  CANCELLED: 'Cancelado',
};

export const MATCH_STATUS_LABELS: Record<ReconciliationMatchStatus, string> = {
  MATCH: 'Coincide',
  MISMATCH: 'Diferencia',
  ONLY_IN_SINIGAN: 'Solo en SINIGAN',
  ONLY_IN_VILLALUZ: 'Solo en VillaLuz',
  INVALID_ROW: 'Fila inválida',
};

export const RESOLUTION_LABELS: Record<ReconciliationResolution, string> = {
  PENDING: 'Pendiente',
  ACCEPT_OFFICIAL: 'Aceptar dato oficial',
  KEEP_LOCAL: 'Conservar local',
  CREATE_DRAFT_ANIMAL: 'Crear borrador animal',
  IGNORE: 'Ignorar',
};

export function formatSha256Short(hash?: string | null): string {
  if (!hash || hash.length < 12) return hash || 'Sin hash';
  return `${hash.slice(0, 8)}…${hash.slice(-6)}`;
}

export function formatFileSize(bytes?: number | null): string {
  if (typeof bytes !== 'number' || Number.isNaN(bytes) || bytes < 0) {
    return '0 B';
  }
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function validateRsppCode(code: string): string | null {
  const cleaned = code.trim();
  if (!/^\d{12}$/.test(cleaned)) {
    return 'El código RSPP debe tener exactamente 12 dígitos numéricos.';
  }
  return null;
}

export function validateDaneCode(code: string): string | null {
  const cleaned = code.trim();
  if (!cleaned) return null;
  if (!/^\d{5}$/.test(cleaned)) {
    return 'El código DANE del municipio debe tener 5 dígitos numéricos o dejarse vacío.';
  }
  return null;
}

export function getAlertSeverityMeta(severity?: string): {
  label: string;
  className: string;
} {
  const normalized = (severity || '').toLowerCase();
  if (normalized === 'high' || normalized === 'critical') {
    return {
      label: 'Alta',
      className:
        'bg-rose-50 text-rose-800 border-rose-300 dark:bg-rose-950/40 dark:text-rose-200 dark:border-rose-800',
    };
  }
  if (normalized === 'medium' || normalized === 'warning') {
    return {
      label: 'Media',
      className:
        'bg-amber-50 text-amber-900 border-amber-300 dark:bg-amber-950/40 dark:text-amber-200 dark:border-amber-800',
    };
  }
  return {
    label: 'Informativa',
    className:
      'bg-sky-50 text-sky-900 border-sky-300 dark:bg-sky-950/40 dark:text-sky-200 dark:border-sky-800',
  };
}

export function extractRegulatoryError(error: unknown): string {
  const err = error as any;
  const backendMsg =
    err?.response?.data?.message ||
    err?.response?.data?.error ||
    err?.details?.message;
  if (typeof backendMsg === 'string' && backendMsg.trim()) {
    return backendMsg.trim();
  }
  if (err instanceof Error && err.message.trim()) {
    return err.message.trim();
  }
  return 'Ocurrió un error al comunicarse con el servidor.';
}
