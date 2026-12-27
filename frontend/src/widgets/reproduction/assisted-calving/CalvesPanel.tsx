import { Baby } from 'lucide-react';
import { CalfCard } from './CalfCard';
import type { CalfItem } from './types';

interface CalvesPanelProps {
  isTwins: boolean;
  calves: CalfItem[];
  onToggleTwins: (twins: boolean) => void;
  onUpdateCalf: (calfId: number, field: keyof CalfItem, value: any) => void;
  onSuggestRecord: (calfId: number) => void;
}

export function CalvesPanel({
  isTwins,
  calves,
  onToggleTwins,
  onUpdateCalf,
  onSuggestRecord,
}: CalvesPanelProps) {
  return (
    <section className="assisted-calving__panel bg-card border border-border/70 rounded-2xl shadow-sm space-y-5">
      <div className="assisted-calving__panel-header border-b border-border/50 pb-3">
        <div className="assisted-calving__panel-heading flex items-center gap-2.5">
          <div className="h-9 w-9 shrink-0 rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center font-bold">
            <Baby className="h-4 w-4" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h3 className="text-base font-bold text-foreground">
              Datos de la Cría
            </h3>
            <p className="text-[11px] text-muted-foreground">
              Neonatología, arete e ingreso al inventario
            </p>
          </div>
        </div>

        <div className="assisted-calving__birth-count bg-muted/50 p-1 rounded-xl border border-border/60">
          <button
            type="button"
            aria-pressed={!isTwins}
            onClick={() => onToggleTwins(false)}
            className={`text-[11px] px-3 py-1 rounded-lg font-bold transition-all ${
              !isTwins
                ? 'bg-background shadow-xs text-foreground'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            1 Cría
          </button>
          <button
            type="button"
            aria-pressed={isTwins}
            onClick={() => onToggleTwins(true)}
            className={`text-[11px] px-3 py-1 rounded-lg font-bold transition-all ${
              isTwins
                ? 'bg-primary text-primary-foreground shadow-xs'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            Mellizos (2)
          </button>
        </div>
      </div>

      {calves.map((calf, idx) => (
        <CalfCard
          key={calf.id}
          calf={calf}
          index={idx}
          isTwins={isTwins}
          onUpdate={onUpdateCalf}
          onSuggestRecord={onSuggestRecord}
        />
      ))}
    </section>
  );
}
