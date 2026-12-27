import { AlertTriangle, Calendar, CheckCircle2, HeartPulse, Leaf } from "lucide-react";
import type { AnimalHistorySubject, ControlHistoryRow, FieldHistoryRow } from "./types";

interface AnimalSummaryBannerProps {
  animal: AnimalHistorySubject;
  activeDiseaseCount: number;
  animalAge: string | null;
  lastControl?: ControlHistoryRow;
  currentField?: FieldHistoryRow;
}

export function AnimalSummaryBanner({
  animal,
  activeDiseaseCount,
  animalAge,
  lastControl,
  currentField,
}: AnimalSummaryBannerProps) {
  return (
    <div className="shrink-0 rounded-xl px-4 py-3 bg-gradient-to-r from-primary/5 via-primary/3 to-transparent border border-border/50">
      <div className="flex flex-wrap items-center gap-3 md:gap-5">
        <div
          className="w-10 h-10 rounded-full bg-primary/10 border-2 border-primary/20 flex items-center justify-center shrink-0"
          aria-hidden="true"
        >
          <span className="text-xl">🐄</span>
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-bold text-foreground">
              {animal.record || `#${animal.idAnimal}`}
            </span>
            {animal.breed?.name && (
              <span className="text-xs text-muted-foreground bg-muted px-2 py-0.5 rounded-full">
                {animal.breed.name}
              </span>
            )}
            {activeDiseaseCount > 0 ? (
              <span className="inline-flex items-center gap-1 text-xs font-medium bg-destructive/10 text-destructive px-2 py-0.5 rounded-full">
                <AlertTriangle className="w-3 h-3" aria-hidden="true" />
                {activeDiseaseCount} enfermedad
                {activeDiseaseCount > 1 ? "es" : ""} activa
                {activeDiseaseCount > 1 ? "s" : ""}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-xs font-medium bg-success/10 text-success px-2 py-0.5 rounded-full">
                <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                Sano
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
          {animalAge && (
            <div className="flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{animalAge}</span>
            </div>
          )}
          {lastControl?.weight && (
            <div className="flex items-center gap-1">
              <HeartPulse className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="font-semibold text-foreground">
                {lastControl.weight} kg
              </span>
            </div>
          )}
          {currentField ? (
            <div className="flex items-center gap-1">
              <Leaf className="w-3.5 h-3.5 text-emerald-500" aria-hidden="true" />
              <span className="text-emerald-600 dark:text-emerald-400 font-medium">
                {currentField.field}
              </span>
            </div>
          ) : (
            <div className="flex items-center gap-1 text-muted-foreground/60">
              <Leaf className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Sin potrero</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
