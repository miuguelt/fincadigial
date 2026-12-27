import { Calendar, Clock, Leaf, MapPin, TreePine } from "lucide-react";
import { formatHistoryDate, handleActivateKeyDown } from "../helpers";
import type { FieldHistoryRow } from "../types";

interface FieldsTabProps {
  rows: FieldHistoryRow[];
  onOpenPreview: (row: FieldHistoryRow) => void;
}

export function FieldsTab({ rows, onOpenPreview }: FieldsTabProps) {
  if (rows.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-16 gap-4 text-center">
        <div className="w-16 h-16 rounded-full bg-amber-50 dark:bg-amber-950/30 flex items-center justify-center">
          <TreePine className="w-8 h-8 text-amber-300" aria-hidden="true" />
        </div>
        <div>
          <p className="font-semibold text-foreground mb-1">
            Sin movimientos de campo
          </p>
          <p className="text-sm text-muted-foreground">
            Este animal no ha sido asignado a ningún potrero. Usa el menú de
            acciones para asignarlo.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="relative">
      <div className="absolute left-[1.85rem] top-2 bottom-2 w-0.5 bg-border/60 z-0" />
      <div className="space-y-2">
        {rows.map((row, idx) => {
          const isActive = !row.removal;
          return (
            <div
              key={`fi-${idx}`}
              role="button"
              tabIndex={0}
              className="relative flex items-start gap-3 cursor-pointer group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-xl"
              onClick={() => onOpenPreview(row)}
              onKeyDown={(event) =>
                handleActivateKeyDown(event, () => onOpenPreview(row))
              }
            >
              <div className="z-10 shrink-0 w-[3.7rem] flex justify-center pt-3">
                <div
                  className={`w-7 h-7 rounded-full border-2 flex items-center justify-center transition-transform group-hover:scale-110 ${
                    isActive
                      ? "bg-emerald-500 border-emerald-400 shadow-[0_0_8px_rgba(16,185,129,0.4)]"
                      : "bg-muted border-border"
                  }`}
                >
                  <Leaf
                    className={`w-3.5 h-3.5 ${isActive ? "text-white" : "text-muted-foreground"}`}
                    aria-hidden="true"
                  />
                </div>
              </div>
              <div
                className={`flex-1 mb-2 rounded-xl border transition-shadow group-hover:shadow-md ${
                  isActive
                    ? "border-emerald-200 dark:border-emerald-800 bg-emerald-50/50 dark:bg-emerald-950/20"
                    : "border-border bg-card"
                }`}
              >
                <div className="p-3">
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <div className="flex items-center gap-2">
                      <MapPin
                        className={`h-4 w-4 shrink-0 ${isActive ? "text-emerald-500" : "text-muted-foreground"}`}
                        aria-hidden="true"
                      />
                      <h3 className="font-semibold text-foreground leading-tight">
                        {row.field}
                      </h3>
                    </div>
                    <span
                      className={`inline-flex shrink-0 items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold ${
                        isActive
                          ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300"
                          : "bg-muted text-muted-foreground"
                      }`}
                    >
                      {isActive && (
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                      )}
                      {row.status || (row.removal ? "Retirado" : "Asignado")}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
                    <div className="flex items-center gap-1">
                      <Calendar className="w-3 h-3" aria-hidden="true" />
                      <span>
                        Ingreso:{" "}
                        <span className="text-foreground font-medium">
                          {row.assignment ? formatHistoryDate(row.assignment) : "—"}
                        </span>
                      </span>
                    </div>
                    {row.removal && (
                      <div className="flex items-center gap-1">
                        <Calendar className="w-3 h-3" aria-hidden="true" />
                        <span>
                          Retiro:{" "}
                          <span className="text-foreground font-medium">
                            {formatHistoryDate(row.removal)}
                          </span>
                        </span>
                      </div>
                    )}
                    {row.duration_days !== "" && (
                      <div className="flex items-center gap-1">
                        <Clock className="w-3 h-3" aria-hidden="true" />
                        <span>
                          <span className="text-foreground font-medium">
                            {row.duration_days}
                          </span>{" "}
                          días
                        </span>
                      </div>
                    )}
                  </div>
                  {row.notes && row.notes !== "—" && (
                    <p className="mt-2 text-xs text-muted-foreground border-t pt-2">
                      {row.notes}
                    </p>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
