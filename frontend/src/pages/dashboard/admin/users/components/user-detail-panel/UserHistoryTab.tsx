import { ExternalLink, History, Loader2 } from "lucide-react";
import type React from "react";
import { Badge } from "@/shared/ui/badge";
import { Button } from "@/shared/ui/button";
import { cn } from "@/shared/ui/cn";
import {
  HISTORY_FILTER_PILLS,
  getActivityStyle,
  localFormatDateTime,
  type HistoryFilterId,
} from "./helpers";

interface TimelineActivity {
  id: number | string;
  title?: string;
  action?: string;
  description?: string;
  entity?: string;
  severity?: string;
  created_at?: string | null;
  animal_id?: number | string | null;
}

interface UserHistoryTabProps {
  activities: TimelineActivity[];
  totalActivities: number;
  loadingActivities: boolean;
  hasMore: boolean;
  historyFilter: HistoryFilterId;
  onFilterChange: (filter: HistoryFilterId) => void;
  onLoadMore: () => void;
  onOpenAnimal: (animalId: number | string) => void;
}

export const UserHistoryTab: React.FC<UserHistoryTabProps> = ({
  activities,
  totalActivities,
  loadingActivities,
  hasMore,
  historyFilter,
  onFilterChange,
  onLoadMore,
  onOpenAnimal,
}) => (
  <div className="bg-card border border-border/40 p-6 rounded-[2.5rem] shadow-sm space-y-6">
    <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-border/30 pb-3 gap-3">
      <div className="flex items-center gap-3">
        <h3 className="text-xs font-black uppercase tracking-widest text-muted-foreground flex items-center gap-2">
          <History size={16} className="text-primary" aria-hidden="true" />{" "}
          Historial Operativo en Predio
        </h3>
        <span className="text-[11px] font-black text-muted-foreground uppercase tracking-widest bg-muted/40 px-2.5 py-0.5 rounded-full">
          {activities.length} de {totalActivities} registros
        </span>
      </div>
      <div className="flex flex-wrap gap-1 bg-muted/40 p-1 rounded-xl border border-border/25">
        {HISTORY_FILTER_PILLS.map((pill) => (
          <button
            key={pill.id}
            type="button"
            onClick={() => onFilterChange(pill.id)}
            aria-pressed={historyFilter === pill.id}
            className={cn(
              "text-[11px] font-black uppercase px-2.5 py-1 rounded-lg transition-all",
              historyFilter === pill.id
                ? "bg-background text-foreground shadow-sm font-black"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            {pill.label}
          </button>
        ))}
      </div>
    </div>

    <div className="space-y-4">
      {activities.length > 0 ? (
        <div className="relative border-l-2 border-border/40 pl-6 ml-3 space-y-6 py-1">
          {activities.map((act) => {
            const { Icon, bgColor } = getActivityStyle(act);
            return (
              <div key={act.id} className="relative group/timeline">
                <div
                  className={cn(
                    "absolute -left-[35px] top-0.5 p-1.5 rounded-full border bg-card transition-all duration-300 group-hover/timeline:scale-110 z-10",
                    bgColor,
                  )}
                >
                  <Icon size={12} aria-hidden="true" />
                </div>
                <div className="space-y-1">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 sm:gap-4">
                    <h4 className="font-bold text-sm text-foreground group-hover/timeline:text-primary transition-colors duration-200">
                      {act.title || act.action || "Acción registrada"}
                    </h4>
                    <span className="text-[11px] font-semibold text-muted-foreground shrink-0">
                      {localFormatDateTime(act.created_at)}
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    {act.description}
                  </p>
                  <div className="flex flex-wrap items-center gap-2 mt-2">
                    {act.entity && (
                      <Badge
                        variant="outline"
                        className="text-[11px] font-bold uppercase tracking-wider px-2 py-0 bg-muted/10 border-border/30 text-muted-foreground"
                      >
                        {act.entity}
                      </Badge>
                    )}
                    {act.animal_id && (
                      <button
                        type="button"
                        onClick={() => onOpenAnimal(act.animal_id!)}
                        className="inline-flex items-center gap-1 text-[11px] font-bold uppercase text-primary hover:text-primary/80 bg-primary/5 hover:bg-primary/10 border border-primary/20 rounded-full px-2.5 py-0.5 transition-all duration-200"
                      >
                        <ExternalLink size={10} aria-hidden="true" /> Ver Animal #
                        {act.animal_id}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : loadingActivities ? (
        <div className="space-y-4 py-4 pl-3" aria-busy="true">
          {[1, 2, 3].map((n) => (
            <div key={n} className="flex gap-4 animate-pulse">
              <div className="w-8 h-8 rounded-full bg-muted shrink-0" />
              <div className="flex-1 space-y-2 pt-1">
                <div className="h-4 bg-muted rounded w-1/3" />
                <div className="h-3 bg-muted rounded w-2/3" />
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="text-center py-10">
          <History
            className="h-10 w-10 text-muted-foreground/30 mx-auto mb-2"
            aria-hidden="true"
          />
          <p className="text-sm font-semibold text-muted-foreground">
            Sin registros de actividad que coincidan con el filtro.
          </p>
        </div>
      )}

      {hasMore && (
        <div className="flex justify-center pt-4 border-t border-border/30">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onLoadMore}
            disabled={loadingActivities}
            className="rounded-xl font-bold border-border/60 hover:border-primary/40 hover:bg-primary/5 hover:text-primary transition-all duration-300"
          >
            {loadingActivities ? (
              <>
                <Loader2
                  className="mr-2 h-4 w-4 animate-spin"
                  aria-hidden="true"
                />{" "}
                Cargando...
              </>
            ) : (
              "Cargar más actividades"
            )}
          </Button>
        </div>
      )}
    </div>
  </div>
);
