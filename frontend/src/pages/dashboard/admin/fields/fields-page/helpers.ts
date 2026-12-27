import type {
  FieldCapacityInfo,
  FieldItem,
  OccupancyPalette,
} from './types';

const MS_PER_DAY = 1000 * 60 * 60 * 24;

export function getOccupancyPalette(
  pct: number,
  hasCapacity = true,
  animalCount = 0,
): OccupancyPalette {
  if (!hasCapacity && animalCount > 0) {
    return {
      light: 'bg-indigo-400',
      bar: 'from-indigo-400 to-indigo-500',
      track: 'bg-indigo-100 dark:bg-indigo-950/60',
      text: 'text-indigo-600 dark:text-indigo-400',
      badge:
        'bg-indigo-100 text-indigo-800 dark:bg-indigo-900/60 dark:text-indigo-200 border border-indigo-300/60',
      glow: 'shadow-indigo-400/40',
      ring: 'ring-indigo-400/40',
      label: 'Ocupado (S/C)',
    };
  }
  if (pct >= 100) {
    return {
      light: 'bg-destructive',
      bar: 'from-rose-500 to-red-600',
      track: 'bg-destructive/10 dark:bg-rose-950/60',
      text: 'text-destructive dark:text-destructive/80',
      badge:
        'bg-destructive/10 text-rose-800 dark:bg-rose-900/60 dark:text-rose-200 border border-destructive/40/60',
      glow: 'shadow-rose-400/40',
      ring: 'ring-rose-400/40',
      label: 'Sobrecargado',
    };
  }
  if (pct >= 80) {
    return {
      light: 'bg-warning',
      bar: 'from-amber-400 to-orange-500',
      track: 'bg-warning/10 dark:bg-amber-950/60',
      text: 'text-warning dark:text-warning/80',
      badge:
        'bg-warning/10 text-warning dark:bg-amber-900/60 dark:text-amber-200 border border-amber-300/60',
      glow: 'shadow-amber-400/40',
      ring: 'ring-amber-400/40',
      label: 'Casi lleno',
    };
  }
  if (pct >= 50) {
    return {
      light: 'bg-yellow-400',
      bar: 'from-yellow-400 to-lime-500',
      track: 'bg-warning/10 dark:bg-yellow-950/60',
      text: 'text-warning dark:text-yellow-400',
      badge:
        'bg-warning/10 text-warning dark:bg-yellow-900/60 dark:text-yellow-200 border border-yellow-300/60',
      glow: 'shadow-yellow-400/40',
      ring: 'ring-yellow-400/40',
      label: 'Medio',
    };
  }
  if (pct > 0) {
    return {
      light: 'bg-info',
      bar: 'from-blue-400 to-cyan-500',
      track: 'bg-info/10 dark:bg-blue-950/60',
      text: 'text-info dark:text-info/80',
      badge:
        'bg-info/10 text-info dark:bg-blue-900/60 dark:text-blue-200 border border-info/40/60',
      glow: 'shadow-blue-400/40',
      ring: 'ring-blue-400/40',
      label: 'Bajo',
    };
  }
  return {
    light: 'bg-emerald-500',
    bar: 'from-emerald-400 to-teal-500',
    track: 'bg-emerald-100 dark:bg-emerald-950/60',
    text: 'text-emerald-600 dark:text-emerald-400',
    badge:
      'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/60 dark:text-emerald-200 border border-emerald-300/60',
    glow: 'shadow-emerald-400/40',
    ring: 'ring-emerald-400/40',
    label: 'Vacío',
  };
}

export function getStateSemaphore(state: string) {
  switch ((state || '').toLowerCase()) {
    case 'disponible':
      return {
        dot: 'bg-emerald-500 shadow-[0_0_8px_2px_rgba(16,185,129,0.6)]',
        text: 'text-emerald-700 dark:text-emerald-400',
      };
    case 'ocupado':
      return {
        dot: 'bg-warning shadow-[0_0_8px_2px_rgba(245,158,11,0.6)]',
        text: 'text-warning dark:text-warning/80',
      };
    case 'mantenimiento':
      return {
        dot: 'bg-info shadow-[0_0_8px_2px_rgba(59,130,246,0.6)]',
        text: 'text-info dark:text-info/80',
      };
    case 'restringido':
      return {
        dot: 'bg-destructive shadow-[0_0_8px_2px_rgba(239,68,68,0.6)]',
        text: 'text-destructive dark:text-destructive/80',
      };
    default:
      return {
        dot: 'bg-muted shadow-[0_0_6px_2px_rgba(148,163,184,0.4)]',
        text: 'text-muted-foreground dark:text-muted-foreground',
      };
  }
}

export function parseArea(
  raw?: string | null,
): { value: string; unit: string } | null {
  const text = String(raw ?? '').trim();
  if (!text) return null;
  const match = text.match(/^([\d.,]+)\s*(.*)$/);
  if (!match) return { value: text, unit: '' };
  const [, value, rest] = match;
  const unit = rest.trim()
    ? /^hect/i.test(rest.trim())
      ? 'ha'
      : rest.trim()
    : 'ha';
  return { value, unit };
}

export function getFieldCapacityInfo(
  animalCount: number,
  capacity?: string,
  area?: string,
): FieldCapacityInfo {
  const manualCapacity = parseInt(capacity || '0', 10) || 0;
  const areaNum = area ? parseFloat(String(area).replace(',', '.')) : 0;
  const estimatedCapacity = areaNum > 0 ? Math.max(1, Math.round(areaNum * 2)) : 0;
  const hasCapacity = manualCapacity > 0;
  const effectiveCapacity = hasCapacity
    ? manualCapacity
    : estimatedCapacity > 0
      ? estimatedCapacity
      : null;
  const isEstimated = !hasCapacity && estimatedCapacity > 0;
  const pct = effectiveCapacity
    ? Math.min(Math.round((animalCount / effectiveCapacity) * 100), 100)
    : 0;
  const barWidth = effectiveCapacity ? pct : animalCount > 0 ? 100 : 0;

  return {
    actual: animalCount,
    manualCapacity,
    estimatedCapacity,
    effectiveCapacity,
    hasCapacity,
    isEstimated,
    pct,
    barWidth,
  };
}

export function getElapsedDays(lastGrazingDate?: string | null): number {
  if (!lastGrazingDate) return 0;
  const lastDate = new Date(lastGrazingDate).getTime();
  return Math.max(0, Math.round((Date.now() - lastDate) / MS_PER_DAY));
}

export function computeFieldsHeaderMetrics(items: FieldItem[]) {
  let totalCapacity = 0;
  let totalAnimals = 0;
  const validFields = items.filter((f) => (f.state as string) !== 'Inactivo');

  const distribution = validFields
    .map((field) => {
      const cap = parseInt(field.capacity || '0', 10) || 0;
      const areaVal = field.area
        ? parseFloat(String(field.area).replace(',', '.'))
        : 0;
      const effectiveCap =
        cap > 0 ? cap : areaVal > 0 ? Math.round(areaVal * 2) : 0;
      const isEstimated = cap === 0 && areaVal > 0;
      const count =
        typeof field.animal_count === 'number' ? field.animal_count : 0;
      totalCapacity += effectiveCap;
      totalAnimals += count;
      const rate =
        effectiveCap > 0 ? (count / effectiveCap) * 100 : count > 0 ? 100 : 0;
      return {
        id: field.id,
        name: field.name,
        isEstimated,
        occupationRate: rate,
        overCapacity: effectiveCap > 0 && count > effectiveCap,
      };
    })
    .sort((a, b) => b.occupationRate - a.occupationRate);

  return {
    totalCapacity,
    totalAnimals,
    averageOccupation:
      totalCapacity > 0 ? Math.round((totalAnimals / totalCapacity) * 100) : 0,
    availableSpots: Math.max(0, totalCapacity - totalAnimals),
    totalFields: validFields.length,
    overCapacityCount: distribution.filter((d) => d.overCapacity).length,
    hasEstimatedCapacity: distribution.some((d) => d.isEstimated),
  };
}
