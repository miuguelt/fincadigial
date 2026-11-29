import { useState } from 'react';
import { createPortal } from 'react-dom';
import { Trash2, X, CheckSquare } from 'lucide-react';
import { emitDataRefresh } from '@/shared/utils/dataRefresh';
import { controlService } from '@/entities/control/api/control.service';

export interface ControlBatchActionsBarProps {
  selectedIds: Array<string | number>;
  clearSelection: () => void;
  onDeleted?: () => void;
}

/**
 * Barra flotante de acciones masivas para revisiones de salud seleccionadas.
 * Permite confirmar la eliminación en dos pasos para evitar borrados accidentales.
 */
export function ControlBatchActionsBar({
  selectedIds,
  clearSelection,
  onDeleted,
}: ControlBatchActionsBarProps) {
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const count = selectedIds.length;
  if (count === 0) return null;

  const label = count === 1 ? '1 revisión seleccionada' : `${count} revisiones seleccionadas`;

  const handleConfirmDelete = async () => {
    setDeleting(true);
    try {
      const results = await Promise.allSettled(
        selectedIds.map((id) => controlService.delete(id)),
      );
      const succeeded = results.filter((r) => r.status === 'fulfilled').length;

      if (succeeded > 0) {
        emitDataRefresh('control');
        onDeleted?.();
      }
      clearSelection();
      setConfirming(false);
    } finally {
      setDeleting(false);
    }
  };

  const bar = (
    <div
      role="region"
      aria-label="Acciones para revisiones seleccionadas"
      className="fixed inset-x-3 bottom-4 z-50 mx-auto flex max-w-2xl flex-wrap items-center justify-between gap-3 rounded-2xl border border-border/80 bg-card/95 p-3.5 text-card-foreground shadow-2xl shadow-black/20 backdrop-blur-md sm:inset-x-6 sm:px-5"
    >
      <div className="flex items-center gap-2.5">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
          <CheckSquare className="h-4 w-4" aria-hidden="true" />
        </span>
        <span className="text-sm font-bold text-foreground">{label}</span>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {confirming ? (
          <>
            <span className="text-xs font-semibold text-destructive">
              ¿Eliminar {count}?
            </span>
            <button
              type="button"
              disabled={deleting}
              onClick={handleConfirmDelete}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-destructive px-3.5 py-2 text-xs font-bold text-destructive-foreground shadow-sm transition-colors hover:bg-destructive/90 disabled:opacity-60 cursor-pointer"
            >
              {deleting ? 'Eliminando...' : 'Sí, eliminar'}
            </button>
            <button
              type="button"
              disabled={deleting}
              onClick={() => setConfirming(false)}
              className="inline-flex min-h-10 items-center rounded-xl border border-border bg-background px-3 py-2 text-xs font-semibold text-foreground transition-colors hover:bg-muted cursor-pointer"
            >
              Cancelar
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              onClick={() => setConfirming(true)}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-destructive/10 px-3.5 py-2 text-xs font-bold text-destructive transition-colors hover:bg-destructive hover:text-destructive-foreground cursor-pointer"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
              <span>Eliminar seleccionadas</span>
            </button>
            <button
              type="button"
              onClick={clearSelection}
              aria-label="Deseleccionar revisiones"
              className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-border bg-background px-3 py-2 text-xs font-semibold text-muted-foreground transition-colors hover:bg-muted hover:text-foreground cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
              <span>Deseleccionar</span>
            </button>
          </>
        )}
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(bar, document.body) : bar;
}
