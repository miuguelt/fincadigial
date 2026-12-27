import { Activity } from "lucide-react";
import { formatHistoryDate, handleActivateKeyDown } from "../helpers";
import type { ControlHistoryRow } from "../types";

interface ControlsTabProps {
  rows: ControlHistoryRow[];
  onOpenPreview: (row: ControlHistoryRow) => void;
}

function getControlStatusPillClass(status: string): string {
  const s = status.toLowerCase();
  if (s.includes("excelente") || s.includes("bueno")) {
    return "bg-success/10 text-success dark:bg-green-900/30 dark:text-green-100";
  }
  if (s.includes("regular")) {
    return "bg-warning/10 text-warning dark:bg-amber-900/30 dark:text-amber-100";
  }
  if (s.includes("malo") || s.includes("grave")) {
    return "bg-destructive/10 text-destructive dark:bg-red-900/30 dark:text-red-100";
  }
  return "bg-muted text-foreground/80 dark:bg-card dark:text-foreground";
}

export function ControlsTab({ rows, onOpenPreview }: ControlsTabProps) {
  if (rows.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-16 gap-4 text-center">
        <div className="w-16 h-16 rounded-full bg-teal-50 dark:bg-teal-950/30 flex items-center justify-center">
          <Activity className="w-8 h-8 text-teal-300" aria-hidden="true" />
        </div>
        <div>
          <p className="font-semibold text-foreground mb-1">
            Sin controles registrados
          </p>
          <p className="text-sm text-muted-foreground">
            No hay controles de peso ni salud registrados para este animal.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {rows.map((row, idx) => (
        <div
          key={`co-${idx}`}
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
              <Activity className="h-5 w-5 text-emerald-600" aria-hidden="true" />
              <span className="text-xs text-muted-foreground">
                {formatHistoryDate(row.date)}
              </span>
            </div>
            {row.status && (
              <span
                className={`inline-flex px-2.5 py-1 rounded-md text-xs font-medium ${getControlStatusPillClass(row.status)}`}
              >
                {row.status}
              </span>
            )}
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-sm">
            {row.weight !== "" && (
              <div>
                <span className="text-xs uppercase font-bold text-muted-foreground">
                  Peso
                </span>
                <p className="font-medium text-foreground mt-0.5">
                  {row.weight} kg
                </p>
              </div>
            )}
            {row.temperature !== "" && (
              <div>
                <span className="text-xs uppercase font-bold text-muted-foreground">
                  Temp.
                </span>
                <p className="font-medium text-foreground mt-0.5">
                  {row.temperature} °C
                </p>
              </div>
            )}
            {row.heart_rate !== "" && (
              <div>
                <span className="text-xs uppercase font-bold text-muted-foreground">
                  FC
                </span>
                <p className="font-medium text-foreground mt-0.5">
                  {row.heart_rate} lpm
                </p>
              </div>
            )}
            {row.respiratory_rate !== "" && (
              <div>
                <span className="text-xs uppercase font-bold text-muted-foreground">
                  FR
                </span>
                <p className="font-medium text-foreground mt-0.5">
                  {row.respiratory_rate} rpm
                </p>
              </div>
            )}
          </div>
          {(row.veterinarian || row.next_control_date) && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm mt-3">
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
              {row.next_control_date && (
                <div>
                  <span className="text-xs uppercase font-bold text-muted-foreground">
                    Próximo Control
                  </span>
                  <p className="font-medium text-foreground mt-0.5">
                    {formatHistoryDate(row.next_control_date)}
                  </p>
                </div>
              )}
            </div>
          )}
          {row.notes && (
            <div className="mt-3 pt-3 border-t">
              <span className="text-xs uppercase font-bold text-muted-foreground">
                Notas
              </span>
              <p className="text-sm text-muted-foreground mt-1">{row.notes}</p>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
