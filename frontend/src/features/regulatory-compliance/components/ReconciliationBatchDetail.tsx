import React from 'react';
import { CheckCircle2, Loader2, ShieldAlert } from 'lucide-react';
import type {
  ApplyReconciliationBatchResult,
  ReconciliationResolution,
  SiniganReconciliationBatchDetail,
} from '@/entities/regulatory';
import { Button } from '@/shared/ui/button';
import {
  BATCH_STATUS_LABELS,
  MATCH_STATUS_LABELS,
  RESOLUTION_LABELS,
} from '../lib/complianceHelpers';

interface ReconciliationBatchDetailProps {
  batch: SiniganReconciliationBatchDetail;
  resolvingItemId: number | null;
  applying: boolean;
  applyResult: ApplyReconciliationBatchResult | null;
  onResolveItem: (itemId: number, resolution: ReconciliationResolution) => void;
  onApplyBatch: () => void;
}

const MATCH_BADGE_CLASSES: Record<string, string> = {
  MATCH: 'bg-emerald-50 text-emerald-800 border-emerald-300 dark:bg-emerald-950/40 dark:text-emerald-200',
  MISMATCH: 'bg-amber-50 text-amber-900 border-amber-300 dark:bg-amber-950/40 dark:text-amber-200',
  ONLY_IN_SINIGAN: 'bg-sky-50 text-sky-900 border-sky-300 dark:bg-sky-950/40 dark:text-sky-200',
  ONLY_IN_VILLALUZ: 'bg-indigo-50 text-indigo-900 border-indigo-300 dark:bg-indigo-950/40 dark:text-indigo-200',
  INVALID_ROW: 'bg-rose-50 text-rose-800 border-rose-300 dark:bg-rose-950/40 dark:text-rose-200',
};

export const ReconciliationBatchDetail: React.FC<ReconciliationBatchDetailProps> = ({
  batch,
  resolvingItemId,
  applying,
  applyResult,
  onResolveItem,
  onApplyBatch,
}) => {
  const isApplied = batch.status === 'APPLIED' || batch.status === 'CANCELLED';

  return (
    <div className="p-4 sm:p-5 rounded-2xl border border-border/80 bg-card space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h5 className="text-sm font-bold text-foreground">
            Lote #{batch.id} ({batch.source_format}) · {BATCH_STATUS_LABELS[batch.status] || batch.status}
          </h5>
          <p className="text-xs text-muted-foreground">
            {batch.total_rows} fila(s) · {batch.matched_count} coinciden ·{' '}
            {batch.mismatch_count} diferencias · {batch.missing_local_count} solo en SINIGAN ·{' '}
            {batch.missing_official_count} solo en VillaLuz
          </p>
        </div>
        <Button
          type="button"
          onClick={onApplyBatch}
          disabled={applying || isApplied}
          className="min-h-[44px] gap-1.5 text-xs font-bold rounded-xl shrink-0"
        >
          {applying && <Loader2 className="w-4 h-4 animate-spin" />}
          {isApplied ? 'Lote cerrado' : 'Aplicar resoluciones'}
        </Button>
      </div>

      <div className="p-3 rounded-xl border border-amber-300/80 bg-amber-50 dark:bg-amber-950/30 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2">
        <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
        <span>
          Aplicar el lote requiere rol <strong>Propietario</strong> o{' '}
          <strong>Administrador</strong>. Ningún animal importado o actualizado
          por archivo queda marcado como <strong>VERIFIED</strong> ante el ICA.
        </span>
      </div>

      {applyResult && (
        <div
          role="status"
          className="p-3 rounded-xl border border-emerald-300 bg-emerald-50 dark:bg-emerald-950/30 text-xs text-emerald-900 dark:text-emerald-200 flex items-center gap-2"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>
            Lote aplicado: <strong>{applyResult.applied_updates}</strong>{' '}
            actualización(es) y <strong>{applyResult.created_drafts}</strong>{' '}
            borrador(es) de animal creados (sin verificar por el ICA).
          </span>
        </div>
      )}

      {batch.items.length === 0 ? (
        <p className="text-xs text-muted-foreground text-center py-6">
          Este lote no contiene filas detalladas.
        </p>
      ) : (
        <div className="space-y-2">
          {batch.items.map((item) => (
            <div
              key={item.id}
              className="p-3 rounded-xl border border-border bg-background/60 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2"
            >
              <div className="space-y-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-bold text-foreground">
                    Fila {item.row_number}
                  </span>
                  <span className="text-xs font-mono text-foreground">
                    {item.official_code || 'Sin código DIN'}
                  </span>
                  <span
                    className={`text-[11px] font-bold px-2 py-0.5 rounded-full border ${MATCH_BADGE_CLASSES[item.match_status] || ''}`}
                  >
                    {MATCH_STATUS_LABELS[item.match_status] || item.match_status}
                  </span>
                </div>
                {item.diff_payload && Object.keys(item.diff_payload).length > 0 && (
                  <p className="text-[11px] text-muted-foreground break-words">
                    Diferencias: {Object.keys(item.diff_payload).join(', ')}
                  </p>
                )}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <label htmlFor={`resolution-${item.id}`} className="sr-only">
                  Resolución para fila {item.row_number}
                </label>
                <select
                  id={`resolution-${item.id}`}
                  value={item.resolution}
                  disabled={isApplied || resolvingItemId === item.id}
                  onChange={(e) =>
                    onResolveItem(
                      item.id,
                      e.target.value as ReconciliationResolution,
                    )
                  }
                  className="min-h-[44px] rounded-lg border border-input bg-background px-2.5 text-xs font-semibold"
                >
                  {Object.entries(RESOLUTION_LABELS).map(([key, label]) => (
                    <option key={key} value={key}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
