import { AlertTriangle, CheckCircle2, MapPinOff, RotateCcw, Scale } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { cn } from '@/shared/ui/cn';
import type { QuickFilterId } from '../utils/animalSummary';

interface AnimalsQuickFiltersProps {
  activeFilter: QuickFilterId;
  counts: Record<QuickFilterId, number>;
  onSelectFilter: (filterId: QuickFilterId) => void;
}

interface QuickFilterOption {
  id: QuickFilterId;
  label: string;
  icon: typeof CheckCircle2;
  activeClass: string;
}

const QUICK_FILTER_OPTIONS: QuickFilterOption[] = [
  {
    id: 'all',
    label: 'Todos',
    icon: CheckCircle2,
    activeClass: 'bg-primary text-primary-foreground border-primary shadow-sm',
  },
  {
    id: 'sick',
    label: 'Enfermos',
    icon: AlertTriangle,
    activeClass:
      'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/50 shadow-sm',
  },
  {
    id: 'no_paddock',
    label: 'Sin potrero',
    icon: MapPinOff,
    activeClass:
      'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/50 shadow-sm',
  },
  {
    id: 'stale_weight',
    label: 'Sin pesaje reciente',
    icon: Scale,
    activeClass:
      'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/50 shadow-sm',
  },
];

export function AnimalsQuickFilters({
  activeFilter,
  counts,
  onSelectFilter,
}: AnimalsQuickFiltersProps) {
  return (
    <div
      className="flex flex-wrap items-center gap-2"
      role="group"
      aria-label="Filtros rápidos del inventario"
    >
      {QUICK_FILTER_OPTIONS.map((option) => {
        const Icon = option.icon;
        const isActive = activeFilter === option.id;
        const count = counts[option.id] ?? 0;

        return (
          <Button
            key={option.id}
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onSelectFilter(option.id)}
            aria-pressed={isActive}
            className={cn(
              'h-11 min-h-[44px] rounded-full px-3.5 text-xs font-semibold gap-2 transition-all active:scale-95',
              isActive
                ? option.activeClass
                : 'border-border/60 bg-card/60 text-muted-foreground hover:bg-accent/50 hover:text-foreground'
            )}
          >
            <Icon className="h-3.5 w-3.5 shrink-0" />
            <span>{option.label}</span>
            <span
              className={cn(
                'inline-flex min-w-[1.35rem] items-center justify-center rounded-full px-1.5 py-0.5 text-[11px] font-bold tabular-nums leading-none',
                isActive
                  ? 'bg-background/25 text-current'
                  : 'bg-muted text-muted-foreground'
              )}
            >
              {count}
            </span>
          </Button>
        );
      })}

      {activeFilter !== 'all' && (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => onSelectFilter('all')}
          className="h-11 min-h-[44px] rounded-full px-3 text-xs font-medium text-muted-foreground hover:text-foreground gap-1.5"
          aria-label="Reiniciar filtro rápido"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          <span>Reiniciar</span>
        </Button>
      )}
    </div>
  );
}
