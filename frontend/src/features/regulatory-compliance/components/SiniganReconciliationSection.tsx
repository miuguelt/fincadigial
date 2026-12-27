import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, Loader2, Upload } from 'lucide-react';
import { regulatoryService } from '@/entities/regulatory';
import type {
  ApplyReconciliationBatchResult,
  ReconciliationResolution,
  SiniganReconciliationBatch,
  SiniganReconciliationBatchDetail,
} from '@/entities/regulatory';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { Label } from '@/shared/ui/label';
import {
  BATCH_STATUS_LABELS,
  extractRegulatoryError,
} from '../lib/complianceHelpers';
import { ReconciliationBatchDetail } from './ReconciliationBatchDetail';

export const SiniganReconciliationSection: React.FC = () => {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [batches, setBatches] = useState<SiniganReconciliationBatch[]>([]);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [activeBatch, setActiveBatch] =
    useState<SiniganReconciliationBatchDetail | null>(null);
  const [applyResult, setApplyResult] =
    useState<ApplyReconciliationBatchResult | null>(null);
  const [loadingList, setLoadingList] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [resolvingItemId, setResolvingItemId] = useState<number | null>(null);
  const [applying, setApplying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const loadBatches = useCallback(async () => {
    setLoadingList(true);
    setError(null);
    try {
      setBatches(await regulatoryService.listReconciliationBatches());
    } catch (err) {
      setError(extractRegulatoryError(err));
    } finally {
      setLoadingList(false);
    }
  }, []);

  useEffect(() => {
    void loadBatches();
  }, [loadBatches]);

  const handleUpload = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!selectedFile) {
      setError('Selecciona un archivo CSV o XLSX de SINIGAN V6 (máximo 5 MB).');
      return;
    }
    setUploading(true);
    setError(null);
    setSuccess(null);
    setApplyResult(null);
    try {
      const detail =
        await regulatoryService.uploadReconciliationBatch(selectedFile);
      setActiveBatch(detail);
      setSelectedFile(null);
      if (fileRef.current) fileRef.current.value = '';
      setSuccess(
        `Lote #${detail.id} cargado en staging. No se modificó ningún animal.`,
      );
      await loadBatches();
    } catch (err) {
      setError(extractRegulatoryError(err));
    } finally {
      setUploading(false);
    }
  };

  const openBatch = async (batchId: number) => {
    setError(null);
    setApplyResult(null);
    try {
      setActiveBatch(
        await regulatoryService.getReconciliationBatchDetail(batchId),
      );
    } catch (err) {
      setError(extractRegulatoryError(err));
    }
  };

  const handleResolveItem = async (
    itemId: number,
    resolution: ReconciliationResolution,
  ) => {
    if (!activeBatch) return;
    setResolvingItemId(itemId);
    setError(null);
    try {
      const updated = await regulatoryService.resolveReconciliationItem(
        activeBatch.id,
        itemId,
        { resolution },
      );
      setActiveBatch((prev) =>
        prev
          ? {
              ...prev,
              items: prev.items.map((it) => (it.id === itemId ? updated : it)),
            }
          : prev,
      );
    } catch (err) {
      setError(extractRegulatoryError(err));
    } finally {
      setResolvingItemId(null);
    }
  };

  const handleApplyBatch = async () => {
    if (!activeBatch) return;
    setApplying(true);
    setError(null);
    setSuccess(null);
    try {
      const result = await regulatoryService.applyReconciliationBatch(
        activeBatch.id,
      );
      setApplyResult(result);
      setActiveBatch(result);
      await loadBatches();
    } catch (err) {
      setError(extractRegulatoryError(err));
    } finally {
      setApplying(false);
    }
  };

  return (
    <div className="space-y-4">
      <form
        onSubmit={handleUpload}
        className="p-4 sm:p-5 rounded-2xl border border-border/80 bg-card space-y-3"
      >
        <div className="space-y-0.5">
          <h4 className="text-sm font-bold text-foreground">
            Conciliación asistida SINIGAN V6
          </h4>
          <p className="text-xs text-muted-foreground">
            Carga el censo CSV o XLSX (máximo 5 MB) para comparar diferencias en
            staging sin alterar tu inventario hasta confirmar las resoluciones.
          </p>
        </div>
        {error && (
          <div role="alert" className="p-3 rounded-xl border border-rose-300 bg-rose-50 dark:bg-rose-950/30 text-xs text-rose-800 dark:text-rose-200 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}
        {success && (
          <div role="status" className="p-3 rounded-xl border border-emerald-300 bg-emerald-50 dark:bg-emerald-950/30 text-xs text-emerald-900 dark:text-emerald-200 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{success}</span>
          </div>
        )}
        <div className="flex flex-col sm:flex-row sm:items-end gap-3">
          <div className="flex-1">
            <Label htmlFor="reconciliation-file" className="text-xs font-bold">
              Archivo CSV / XLSX
            </Label>
            <Input
              id="reconciliation-file"
              ref={fileRef}
              type="file"
              accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
              onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
              className="min-h-[44px] text-xs pt-2"
            />
          </div>
          <Button type="submit" disabled={uploading} className="min-h-[44px] gap-1.5 text-xs font-bold rounded-xl shrink-0">
            {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
            Analizar archivo
          </Button>
        </div>
      </form>

      {loadingList ? (
        <div className="p-8 text-center text-xs text-muted-foreground flex items-center justify-center gap-2 rounded-2xl border border-border bg-card">
          <Loader2 className="w-4 h-4 animate-spin" />
          Cargando lotes de conciliación...
        </div>
      ) : batches.length === 0 ? (
        <div className="p-8 text-center text-xs text-muted-foreground rounded-2xl border border-dashed border-border">
          No hay lotes de conciliación registrados aún.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {batches.map((batch) => (
            <button
              key={batch.id}
              type="button"
              onClick={() => void openBatch(batch.id)}
              className={`p-4 min-h-[44px] rounded-2xl border text-left transition-colors ${activeBatch?.id === batch.id ? 'border-primary bg-primary/5' : 'border-border bg-card hover:bg-muted/40'}`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-bold text-foreground">
                  Lote #{batch.id} ({batch.source_format})
                </span>
                <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-muted text-muted-foreground">
                  {BATCH_STATUS_LABELS[batch.status] || batch.status}
                </span>
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                {batch.total_rows} filas · {batch.mismatch_count} diferencias ·{' '}
                {batch.missing_local_count} solo en SINIGAN
              </p>
            </button>
          ))}
        </div>
      )}

      {activeBatch && (
        <ReconciliationBatchDetail
          batch={activeBatch}
          resolvingItemId={resolvingItemId}
          applying={applying}
          applyResult={applyResult}
          onResolveItem={(itemId, res) => void handleResolveItem(itemId, res)}
          onApplyBatch={() => void handleApplyBatch()}
        />
      )}
    </div>
  );
};
