import { Shield, Stethoscope } from "lucide-react";
import {
  formatHistoryDate,
  handleActivateKeyDown,
  isActiveStatus,
  isResolvedDiseaseStatus,
} from "../helpers";
import type { DiseaseHistoryRow } from "../types";

interface DiseasesTabProps {
  rows: DiseaseHistoryRow[];
  onOpenPreview: (row: DiseaseHistoryRow) => void;
}

function getSeverityPillClass(severity: string): string {
  const s = severity.toLowerCase();
  if (s.includes("grave") || s.includes("sever")) {
    return "bg-destructive/10 text-destructive dark:bg-red-900/30 dark:text-red-100";
  }
  if (s.includes("moderado")) {
    return "bg-warning/10 text-warning dark:bg-amber-900/30 dark:text-amber-100";
  }
  return "bg-muted text-foreground/80 dark:bg-card dark:text-foreground";
}

function getStatusPillClass(status: string): string {
  const s = status.toLowerCase();
  if (s.includes("curado") || s.includes("recovered")) {
    return "bg-success/10 text-success dark:bg-green-900/30 dark:text-green-100";
  }
  if (s.includes("activ")) {
    return "bg-destructive/10 text-destructive dark:bg-red-900/30 dark:text-red-100";
  }
  return "bg-muted text-foreground/80 dark:bg-card dark:text-foreground";
}

export function DiseasesTab({ rows, onOpenPreview }: DiseasesTabProps) {
  if (rows.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-16 gap-4 text-center">
        <div className="w-16 h-16 rounded-full bg-green-50 dark:bg-green-950/30 flex items-center justify-center">
          <Shield className="w-8 h-8 text-green-300" aria-hidden="true" />
        </div>
        <div>
          <p className="font-semibold text-foreground mb-1">
            ¡Sin enfermedades registradas!
          </p>
          <p className="text-sm text-muted-foreground">
            Este animal tiene un historial sanitario limpio.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {rows.map((row, idx) => {
        const isActive = isActiveStatus(row.status);
        const isResolved = isResolvedDiseaseStatus(row.status);
        const borderClass = isActive
          ? "border-l-destructive"
          : isResolved
            ? "border-l-success"
            : "border-l-muted-foreground/30";
        const iconClass = isActive
          ? "text-destructive"
          : isResolved
            ? "text-success"
            : "text-muted-foreground";

        return (
          <div
            key={`di-${idx}`}
            role="button"
            tabIndex={0}
            className={`p-4 rounded-lg border-l-4 bg-card hover:shadow-md transition-shadow cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${borderClass}`}
            onClick={() => onOpenPreview(row)}
            onKeyDown={(event) =>
              handleActivateKeyDown(event, () => onOpenPreview(row))
            }
          >
            <div className="flex items-start justify-between mb-3">
              <div className="flex items-center gap-2">
                <Stethoscope className={`h-5 w-5 ${iconClass}`} aria-hidden="true" />
                <h3 className="font-semibold text-foreground">{row.disease}</h3>
                {isActive && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider bg-destructive/10 text-destructive px-1.5 py-0.5 rounded-full">
                    <span className="w-1.5 h-1.5 rounded-full bg-destructive animate-pulse" />
                    Activo
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2">
                {row.severity && (
                  <span
                    className={`inline-flex px-2 py-0.5 rounded-md text-xs font-medium ${getSeverityPillClass(row.severity)}`}
                  >
                    {row.severity}
                  </span>
                )}
                {row.status && (
                  <span
                    className={`inline-flex px-2.5 py-1 rounded-md text-xs font-medium ${getStatusPillClass(row.status)}`}
                  >
                    {row.status}
                  </span>
                )}
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
              <div>
                <span className="text-xs uppercase font-bold text-muted-foreground">
                  Fecha de Inicio
                </span>
                <p className="font-medium text-foreground mt-0.5">
                  {row.start ? formatHistoryDate(row.start) : "—"}
                </p>
              </div>
              {row.treatment && (
                <div className="md:col-span-2">
                  <span className="text-xs uppercase font-bold text-muted-foreground">
                    Tratamiento
                  </span>
                  <p className="font-medium text-foreground mt-0.5">
                    {row.treatment}
                  </p>
                </div>
              )}
            </div>
            {row.notes && (
              <div className="mt-3 pt-3 border-t">
                <span className="text-xs uppercase font-bold text-muted-foreground">
                  Notas
                </span>
                <p className="text-sm text-muted-foreground mt-1">{row.notes}</p>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
