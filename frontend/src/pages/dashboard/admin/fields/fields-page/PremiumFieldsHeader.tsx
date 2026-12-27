import React, { useMemo } from 'react';
import { Map as MapIcon } from 'lucide-react';
import { cn } from '@/shared/ui/cn';
import KPICard from '@/widgets/analytics/KPICard';
import { computeFieldsHeaderMetrics } from './helpers';
import type { FieldItem } from './types';

export const FieldsStatusHeading: React.FC = () => (
  <div className="flex min-w-0 items-center gap-3">
    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-success-500 to-success-600 shadow-lg shadow-success-500/20">
      <MapIcon className="h-5 w-5 text-white" aria-hidden="true" />
    </div>
    <div className="min-w-0">
      <h1 className="fit-clamp text-lg font-black tracking-tight text-foreground">
        Estado de <span className="text-success-500">los potreros</span>
      </h1>
      <p className="fit-clamp text-xs font-medium text-muted-foreground">
        Revisa capacidad, ocupación y disponibilidad actuales
      </p>
    </div>
  </div>
);

const FieldsCapacityNotes: React.FC<{
  overCapacityCount: number;
  hasEstimatedCapacity: boolean;
  compact?: boolean;
}> = ({ overCapacityCount, hasEstimatedCapacity, compact = false }) => {
  if (overCapacityCount === 0 && !hasEstimatedCapacity) return null;

  return (
    <div
      className={cn(
        'flex flex-wrap gap-2 font-semibold text-muted-foreground',
        compact ? 'border-t border-border/30 pt-2.5 text-[11px]' : 'text-xs',
      )}
    >
      {overCapacityCount > 0 && (
        <span
          className={cn(
            'rounded-full border border-rose-300/70 bg-rose-50 text-rose-800 dark:border-rose-800/70 dark:bg-rose-950/30 dark:text-rose-200',
            compact ? 'px-2.5 py-1' : 'px-3 py-1.5',
          )}
        >
          {overCapacityCount}{' '}
          {overCapacityCount === 1 ? 'potrero requiere' : 'potreros requieren'}{' '}
          atención por sobrecarga
        </span>
      )}
      {hasEstimatedCapacity && (
        <span
          className={cn(
            'rounded-full border border-border/60 bg-background/50',
            compact ? 'px-2.5 py-1' : 'px-3 py-1.5',
          )}
        >
          Capacidad estimada cuando falta el dato del potrero
        </span>
      )}
    </div>
  );
};

const FieldsMetrics: React.FC<{
  totalFields: number;
  totalAnimals: number;
  averageOccupation: number;
  availableSpots: number;
  compact?: boolean;
}> = ({
  totalFields,
  totalAnimals,
  averageOccupation,
  availableSpots,
  compact = false,
}) => {
  if (compact) {
    const compactKpis = [
      { label: 'Potreros visibles', value: totalFields },
      { label: 'Animales ubicados', value: totalAnimals },
      { label: 'Ocupación promedio', value: `${averageOccupation}%` },
      { label: 'Espacios disponibles', value: availableSpots },
    ];

    return (
      <div className="grid w-full grid-cols-1 gap-x-5 gap-y-2 min-[460px]:grid-cols-2 sm:flex sm:w-auto sm:flex-wrap sm:items-baseline sm:gap-x-5 sm:gap-y-2">
        {compactKpis.map((kpi) => (
          <div
            key={kpi.label}
            className="flex min-w-0 items-baseline gap-1.5 whitespace-nowrap"
          >
            <span className="fit-clamp text-[11px] font-black uppercase tracking-wider text-muted-foreground/70">
              {kpi.label}
            </span>
            <span className="text-sm font-black tabular-nums text-foreground">
              {kpi.value}
            </span>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-4">
      <KPICard compact title="Potreros Visibles" value={totalFields} icon="🌿" />
      <KPICard compact title="Animales Ubicados" value={totalAnimals} icon="🐄" />
      <KPICard
        compact
        title="Ocupación Promedio"
        value={`${averageOccupation}%`}
        icon="📈"
      />
      <KPICard
        compact
        title="Espacios Disponibles"
        value={availableSpots}
        icon="✅"
      />
    </div>
  );
};

export const PremiumFieldsHeader: React.FC<{
  items: FieldItem[];
  compact?: boolean;
}> = ({ items, compact = false }) => {
  const metrics = useMemo(() => computeFieldsHeaderMetrics(items), [items]);

  if (compact) {
    return (
      <section
        aria-label="Indicadores de la vista"
        className="mb-2 rounded-2xl border border-border/50 bg-card/40 px-4 py-3 backdrop-blur-xl"
      >
        <FieldsMetrics
          totalFields={metrics.totalFields}
          totalAnimals={metrics.totalAnimals}
          averageOccupation={metrics.averageOccupation}
          availableSpots={metrics.availableSpots}
          compact
        />
        <div className="mt-3">
          <FieldsCapacityNotes
            overCapacityCount={metrics.overCapacityCount}
            hasEstimatedCapacity={metrics.hasEstimatedCapacity}
            compact
          />
        </div>
      </section>
    );
  }

  return (
    <section aria-label="Indicadores de la vista" className="mb-3 space-y-2.5">
      <FieldsMetrics
        totalFields={metrics.totalFields}
        totalAnimals={metrics.totalAnimals}
        averageOccupation={metrics.averageOccupation}
        availableSpots={metrics.availableSpots}
      />
      <FieldsCapacityNotes
        overCapacityCount={metrics.overCapacityCount}
        hasEstimatedCapacity={metrics.hasEstimatedCapacity}
      />
    </section>
  );
};
