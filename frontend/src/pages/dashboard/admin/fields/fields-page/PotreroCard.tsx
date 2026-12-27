import React from 'react';
import { motion } from 'framer-motion';
import { Activity, Clock, Info, MapPin, PawPrint, Scale, Sprout } from 'lucide-react';
import { getStandardRestDays } from '@/features/potreros';
import { Badge } from '@/shared/ui/badge';
import { Card, CardContent, CardFooter } from '@/shared/ui/card';
import { cn } from '@/shared/ui/cn';
import {
  getElapsedDays,
  getFieldCapacityInfo,
  getOccupancyPalette,
  getStateSemaphore,
  parseArea,
} from './helpers';
import type { FieldItem } from './types';

interface PotreroCardProps {
  potrero: FieldItem;
  foodTypeLabel: string;
  onVerAnimales: (potrero: FieldItem) => void;
  onOpenDetail?: (potrero: FieldItem) => void;
  onOpenAforo?: (potrero: FieldItem) => void;
}

function getRestStatus(potrero: FieldItem, foodTypeLabel: string, actual: number) {
  const restDaysReq =
    potrero.rest_days || getStandardRestDays(foodTypeLabel || potrero.handlings);
  if (actual > 0) {
    return {
      label: 'En pastoreo',
      badge:
        'bg-blue-500/10 text-blue-700 dark:text-blue-300 border-blue-500/20',
      icon: PawPrint,
    };
  }
  if (potrero.last_grazing_date) {
    const elapsedDays = getElapsedDays(potrero.last_grazing_date);
    const remaining = Math.max(0, restDaysReq - elapsedDays);
    if (remaining > 0) {
      return {
        label: `En descanso (${remaining}d restantes)`,
        badge:
          'bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/20',
        icon: Clock,
      };
    }
  }
  return {
    label: 'Listo para pastoreo',
    badge:
      'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/20',
    icon: Sprout,
  };
}

function getRemainingText(effectiveCapacity: number | null, actual: number): string {
  if (effectiveCapacity === null || effectiveCapacity === 0) {
    return 'Capacidad ilimitada';
  }
  const freeSpots = effectiveCapacity - actual;
  if (actual === 0) return `Disponibles: ${freeSpots}`;
  if (freeSpots > 0) return `Libres: ${freeSpots}`;
  if (freeSpots === 0) return 'Capacidad completa';
  return `Excedido por ${Math.abs(freeSpots)}`;
}

function getBorderClass(state?: string): string {
  const statusBaseColor = (state || 'Disponible').toLowerCase();
  if (statusBaseColor === 'disponible') {
    return 'border-l-emerald-500 shadow-emerald-500/10';
  }
  if (statusBaseColor === 'ocupado') {
    return 'border-l-amber-500 shadow-amber-500/10';
  }
  if (statusBaseColor === 'mantenimiento') {
    return 'border-l-blue-500 shadow-blue-500/10';
  }
  return 'border-l-rose-500 shadow-rose-500/10';
}

export const PotreroCard: React.FC<PotreroCardProps> = ({
  potrero,
  foodTypeLabel,
  onVerAnimales,
  onOpenDetail,
  onOpenAforo,
}) => {
  const actual = potrero.animal_count ?? 0;
  const area = parseArea(potrero.area);
  const { effectiveCapacity, isEstimated, pct, barWidth } =
    getFieldCapacityInfo(actual, potrero.capacity, potrero.area);
  const palette = getOccupancyPalette(
    pct,
    effectiveCapacity !== null && effectiveCapacity > 0,
    actual,
  );
  const restStatus = getRestStatus(potrero, foodTypeLabel, actual);
  const remainingText = getRemainingText(effectiveCapacity, actual);

  return (
    <Card
      onClick={() => onOpenDetail?.(potrero)}
      premium={true}
      hoverable={true}
      className={cn(
        'flex h-fit min-h-0 w-full self-start flex-col border-l-[6px] transition-all duration-500',
        getBorderClass(potrero.state),
        'hover:shadow-[0_30px_60px_-12px_rgba(0,0,0,0.4),0_18px_36px_-18px_rgba(0,0,0,0.4)]',
        'group/potrero',
      )}
    >
      <CardContent className="!p-4 flex flex-col gap-3 relative overflow-hidden">
        <div className="absolute -inset-x-20 -top-20 h-40 bg-gradient-to-b from-white/5 to-transparent opacity-0 group-hover/potrero:opacity-100 transition-opacity duration-700 pointer-events-none" />

        <div className="flex items-start justify-between gap-2 relative z-10">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 min-w-0">
              <span
                className={cn(
                  'w-2.5 h-2.5 rounded-full shrink-0 animate-pulse',
                  getStateSemaphore(potrero.state).dot,
                )}
              />
              <h3
                className="font-black text-lg text-foreground tracking-tight fit-clamp group-hover/potrero:text-primary transition-colors"
                title={potrero.name || 'Sin nombre'}
              >
                {potrero.name || 'Sin nombre'}
              </h3>
            </div>
            <div className="flex items-center gap-1.5 mt-1.5 text-[11px] font-black text-muted-foreground uppercase tracking-wider opacity-60 min-w-0">
              <MapPin className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span className="fit-clamp">
                {potrero.ubication || potrero.location || 'Sin ubicación'}
              </span>
            </div>
          </div>
          <div className="flex flex-col items-end gap-1 shrink-0">
            <Badge
              variant="secondary"
              className="font-mono font-black text-[11px] px-2 bg-white/5 border-white/10 text-muted-foreground/60 whitespace-nowrap"
            >
              #{potrero.id}
            </Badge>
            <span
              className={cn(
                'text-[11px] font-bold px-1.5 py-0.5 rounded border whitespace-nowrap',
                restStatus.badge,
              )}
            >
              {restStatus.label}
            </span>
          </div>
        </div>

        <div className="bg-white/5 backdrop-blur-md rounded-2xl p-4 border border-white/5 group-hover/potrero:border-white/10 group-hover/potrero:bg-white/10 transition-all duration-500 relative z-10">
          <div className="flex justify-between items-end gap-3 mb-3">
            <div className="min-w-0">
              <span className="text-[11px] font-black text-muted-foreground uppercase tracking-wider block mb-1 opacity-70 whitespace-nowrap">
                Carga Biológica
              </span>
              <div className="flex items-baseline gap-1.5 whitespace-nowrap">
                <span
                  className={cn(
                    'text-4xl font-black tracking-tight drop-shadow-sm tabular-nums',
                    actual > 0 ? palette.text : 'text-foreground/30',
                  )}
                >
                  {actual}
                </span>
                <span className="text-sm font-bold text-muted-foreground/40 tabular-nums">
                  / {effectiveCapacity || '∞'}
                </span>
              </div>
            </div>
            <span
              className={cn(
                'text-[11px] font-black uppercase px-2.5 py-1 rounded-lg border transition-all duration-500 shrink-0 whitespace-nowrap mb-1',
                palette.badge,
                'shadow-lg group-hover/potrero:scale-105',
              )}
            >
              {palette.label}
            </span>
          </div>

          <div
            className={cn(
              'h-3 rounded-full overflow-hidden p-0.5 bg-black/30 ring-1 ring-white/5 shadow-inner',
              palette.track,
            )}
          >
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${barWidth}%` }}
              transition={{ duration: 1.5, ease: 'easeOut' }}
              className={cn(
                'h-full rounded-full shadow-[0_0_15px_rgba(0,0,0,0.5)] bg-gradient-to-r',
                palette.bar,
              )}
            />
          </div>

          <p className="mt-3 text-[11px] font-black text-muted-foreground/50 uppercase tracking-wider flex items-center gap-2 min-w-0 group-hover/potrero:text-muted-foreground transition-colors">
            <Info className={cn('h-3.5 w-3.5 shrink-0', palette.text)} aria-hidden="true" />
            <span className="fit-clamp">
              {remainingText}{' '}
              {isEstimated && (
                <span className="text-[11px] opacity-40 font-bold">
                  (Estimado por área)
                </span>
              )}
            </span>
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3 relative z-10">
          <div className="bg-white/5 rounded-lg p-3 border border-white/5 group-hover/potrero:bg-white/10 transition-colors min-w-0">
            <span className="text-[11px] font-black text-muted-foreground uppercase tracking-wider block mb-1.5 opacity-60 whitespace-nowrap">
              Extensión
            </span>
            <span className="text-sm font-black text-foreground flex items-baseline gap-1 whitespace-nowrap overflow-hidden">
              <span className="fit-clamp">{area ? area.value : '—'}</span>
              {area?.unit && (
                <span className="text-[11px] opacity-40 shrink-0">
                  {area.unit}
                </span>
              )}
            </span>
          </div>
          <div className="bg-white/5 rounded-lg p-3 border border-white/5 group-hover/potrero:bg-white/10 transition-colors min-w-0">
            <span className="text-[11px] font-black text-muted-foreground uppercase tracking-wider block mb-1.5 opacity-60 whitespace-nowrap">
              Suministro
            </span>
            <span
              className="text-sm font-black text-foreground fit-clamp block"
              title={foodTypeLabel}
            >
              {foodTypeLabel || '—'}
            </span>
          </div>
        </div>
      </CardContent>

      <CardFooter className="!p-0 border-t border-white/5 bg-white/5 overflow-hidden relative z-10">
        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            onOpenDetail?.(potrero);
          }}
          className="flex-1 flex items-center justify-center gap-1.5 h-12 text-[11px] font-black uppercase tracking-wider text-muted-foreground hover:text-primary hover:bg-white/5 transition-all active:scale-95"
          title="Ver ficha completa del potrero"
        >
          <Activity className="w-4 h-4 opacity-50" aria-hidden="true" /> Detalle
        </button>
        <div className="w-px h-8 my-auto bg-white/10" />
        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            if (actual > 0) onVerAnimales(potrero);
          }}
          disabled={actual === 0}
          className={cn(
            'flex-1 flex items-center justify-center gap-1.5 h-12 text-[11px] font-black uppercase tracking-wider transition-all active:scale-95',
            actual === 0
              ? 'opacity-20 grayscale cursor-not-allowed'
              : 'text-muted-foreground hover:text-emerald-400 hover:bg-white/5',
          )}
          title={
            actual > 0
              ? `Ver los ${actual} animales en este potrero`
              : 'Potrero sin animales'
          }
        >
          <PawPrint className="w-4 h-4 opacity-50" aria-hidden="true" />{' '}
          {actual > 0 ? `Ganado (${actual})` : 'Vacío'}
        </button>
        <div className="w-px h-8 my-auto bg-white/10" />
        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            onOpenAforo?.(potrero);
          }}
          className="flex-1 flex items-center justify-center gap-1.5 h-12 text-[11px] font-black uppercase tracking-wider text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/10 transition-all active:scale-95"
          title="Calcular aforo y capacidad de pastoreo"
        >
          <Scale className="w-4 h-4 text-emerald-500" aria-hidden="true" /> Aforar
        </button>
      </CardFooter>
    </Card>
  );
};
