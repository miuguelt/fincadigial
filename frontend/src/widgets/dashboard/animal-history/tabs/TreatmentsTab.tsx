import { Syringe } from "lucide-react";
import { HistoryTypeBadge } from "../HistoryBadges";
import { formatHistoryDate, handleActivateKeyDown } from "../helpers";
import type { TreatmentHistoryRow } from "../types";

interface TreatmentsTabProps {
  rows: TreatmentHistoryRow[];
  onOpenPreview: (row: TreatmentHistoryRow) => void;
}

function getTreatmentPillClass(status: string): string {
  const normalized = status.toLowerCase();
  if (normalized.includes("complet")) {
    return "bg-success/10 text-success dark:bg-green-900/30 dark:text-green-100";
  }
  if (normalized.includes("activ") || normalized.includes("progress")) {
    return "bg-info/10 text-info dark:bg-blue-900/30 dark:text-blue-100";
  }
  return "bg-muted text-foreground/80 dark:bg-card dark:text-foreground";
}

export function TreatmentsTab({ rows, onOpenPreview }: TreatmentsTabProps) {
  if (rows.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-16 gap-4 text-center">
        <div className="w-16 h-16 rounded-full bg-blue-50 dark:bg-blue-950/30 flex items-center justify-center">
          <Syringe className="w-8 h-8 text-blue-300" aria-hidden="true" />
        </div>
        <div>
          <p className="font-semibold text-foreground mb-1">
            Sin tratamientos registrados
          </p>
          <p className="text-sm text-muted-foreground">
            No se han registrado tratamientos ni vacunaciones para este animal.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {rows.map((row, idx) => (
        <div
          key={`tr-${idx}`}
          role="button"
          tabIndex={0}
          className="p-4 rounded-lg border bg-card hover:shadow-md transition-shadow cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          onClick={() => onOpenPreview(row)}
          onKeyDown={(event) =>
            handleActivateKeyDown(event, () => onOpenPreview(row))
          }
        >
          <div className="flex items-start justify-between mb-3">
            <div className="flex items-center gap-2">
              <HistoryTypeBadge type={row.type} />
              {row.status && (
                <span
                  className={`inline-flex px-2 py-0.5 rounded-md text-xs font-medium ${getTreatmentPillClass(row.status)}`}
                >
                  {row.status}
                </span>
              )}
            </div>
            <span className="text-xs text-muted-foreground whitespace-nowrap">
              {formatHistoryDate(row.date)}
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
            <div>
              <span className="text-xs uppercase font-bold text-muted-foreground">
                Descripción
              </span>
              <p className="font-medium text-foreground mt-0.5">
                {row.description}
              </p>
            </div>
            <div>
              <span className="text-xs uppercase font-bold text-muted-foreground">
                Dosis
              </span>
              <p className="font-medium text-foreground mt-0.5">
                {row.dose || "—"}
              </p>
            </div>
            <div>
              <span className="text-xs uppercase font-bold text-muted-foreground">
                Frecuencia
              </span>
              <p className="font-medium text-foreground mt-0.5">
                {row.frequency || "—"}
              </p>
            </div>
            {row.veterinarian && (
              <div>
                <span className="text-xs uppercase font-bold text-muted-foreground">
                  Veterinario
                </span>
                <p className="font-medium text-foreground mt-0.5">
                  {row.veterinarian}
                </p>
              </div>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
