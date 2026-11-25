import type { AnimalResponse } from '@/shared/api/generated/swaggerTypes';

export type AnimalSummaryRecord = AnimalResponse & { [key: string]: any };

export type QuickFilterId = 'all' | 'sick' | 'no_paddock' | 'stale_weight';

export interface DistributionItem {
  key: string;
  label: string;
  count: number;
  color: string;
}

export interface AnimalInventorySummary {
  total: number;
  averageWeightKg: number | null;
  weighedCount: number;
  healthDistribution: DistributionItem[];
  stageDistribution: DistributionItem[];
  sexCounts: {
    female: number;
    male: number;
    other: number;
  };
  quickFilterCounts: Record<QuickFilterId, number>;
}

const MS_PER_DAY = 1000 * 60 * 60 * 24;
export const STALE_WEIGHT_DAYS = 30;

const parseValidDate = (value: unknown): Date | null => {
  if (!value) return null;
  const parsed = new Date(String(value));
  return Number.isNaN(parsed.getTime()) ? null : parsed;
};

const getPositiveWeight = (animal: AnimalSummaryRecord): number | null => {
  const raw: unknown = animal.weight ?? animal.peso;
  if (raw == null || raw === '') return null;
  const num = Number(raw);
  return Number.isFinite(num) && num > 0 ? num : null;
};

export type HealthCategory = 'healthy' | 'warning' | 'critical';

export function classifyHealthCategory(animal: AnimalSummaryRecord): HealthCategory {
  const rawIndicator = String(
    animal.health_indicator ?? animal.health_status ?? animal.estado_salud ?? ''
  )
    .trim()
    .toLowerCase();

  if (['critical', 'critico', 'crítico', 'enfermo', 'sick'].includes(rawIndicator)) {
    return 'critical';
  }

  if (
    ['warning', 'tratamiento', 'treatment', 'alerta', 'observacion', 'observación'].includes(
      rawIndicator
    )
  ) {
    return 'warning';
  }

  if (Number(animal.pending_alerts_count ?? 0) > 0) {
    return 'warning';
  }

  return 'healthy';
}

export function isAnimalSick(animal: AnimalSummaryRecord): boolean {
  return classifyHealthCategory(animal) !== 'healthy';
}

export function isAnimalWithoutPaddock(animal: AnimalSummaryRecord): boolean {
  const fieldId = animal.current_field_id ?? animal.field_id;
  if (fieldId != null && Number(fieldId) > 0) return false;

  const fieldName = String(animal.current_field_name ?? '').trim().toLowerCase();
  return !fieldName || fieldName === 'sin potrero' || fieldName === '-';
}

export function isAnimalWithoutRecentWeight(
  animal: AnimalSummaryRecord,
  now: Date = new Date(),
  thresholdDays: number = STALE_WEIGHT_DAYS
): boolean {
  if (getPositiveWeight(animal) == null) return true;

  const lastDate =
    parseValidDate(animal.last_weight_date) ??
    parseValidDate(animal.last_checkup_date) ??
    parseValidDate(animal.updated_at) ??
    parseValidDate(animal.created_at);

  if (!lastDate) return true;

  const diffDays = (now.getTime() - lastDate.getTime()) / MS_PER_DAY;
  return diffDays > thresholdDays;
}

export function matchesQuickFilter(
  animal: AnimalSummaryRecord,
  filterId: QuickFilterId,
  now: Date = new Date()
): boolean {
  switch (filterId) {
    case 'all':
      return true;
    case 'sick':
      return isAnimalSick(animal);
    case 'no_paddock':
      return isAnimalWithoutPaddock(animal);
    case 'stale_weight':
      return isAnimalWithoutRecentWeight(animal, now);
    default:
      return true;
  }
}

export function filterAnimalsByQuickFilter<T extends AnimalSummaryRecord>(
  animals: T[],
  filterId: QuickFilterId,
  now: Date = new Date()
): T[] {
  if (!Array.isArray(animals) || animals.length === 0) return [];
  if (filterId === 'all') return animals;
  return animals.filter((animal) => matchesQuickFilter(animal, filterId, now));
}

const resolveAgeMonths = (animal: AnimalSummaryRecord, now: Date): number | null => {
  if (animal.age_in_months != null && Number.isFinite(Number(animal.age_in_months))) {
    const months = Number(animal.age_in_months);
    return months >= 0 ? months : null;
  }
  const birth = parseValidDate(animal.birth_date);
  if (!birth) return null;
  const diffMonths = (now.getTime() - birth.getTime()) / (MS_PER_DAY * 30.4375);
  return diffMonths >= 0 ? diffMonths : null;
};

const normalizeSex = (sex: unknown): 'female' | 'male' | 'other' => {
  const value = String(sex ?? '').trim().toLowerCase();
  if (['hembra', 'female', 'f'].includes(value)) return 'female';
  if (['macho', 'male', 'm', 'castrado', 'castrated', 'c'].includes(value)) return 'male';
  return 'other';
};

export type AnimalStageKey = 'calf' | 'heifer' | 'adult_female' | 'adult_male';

export function classifyAnimalStage(
  animal: AnimalSummaryRecord,
  now: Date = new Date()
): AnimalStageKey {
  const ageMonths = resolveAgeMonths(animal, now);
  const sex = normalizeSex(animal.sex);

  if (ageMonths != null && ageMonths < 12) {
    return 'calf';
  }
  if (ageMonths == null && animal.is_adult === false && sex !== 'female') {
    return 'calf';
  }
  if (sex === 'female') {
    if (
      (ageMonths != null && ageMonths < 24) ||
      (ageMonths == null && animal.is_adult === false)
    ) {
      return 'heifer';
    }
    return 'adult_female';
  }
  return 'adult_male';
}

export function computeAnimalSummary(
  animals: AnimalSummaryRecord[],
  now: Date = new Date()
): AnimalInventorySummary {
  const list = Array.isArray(animals) ? animals : [];
  let weightSum = 0;
  let weighedCount = 0;

  const healthCounts: Record<HealthCategory, number> = {
    healthy: 0,
    warning: 0,
    critical: 0,
  };

  const stageCounts: Record<AnimalStageKey, number> = {
    calf: 0,
    heifer: 0,
    adult_female: 0,
    adult_male: 0,
  };

  const sexCounts = { female: 0, male: 0, other: 0 };

  let sickCount = 0;
  let noPaddockCount = 0;
  let staleWeightCount = 0;

  for (const animal of list) {
    const weight = getPositiveWeight(animal);
    if (weight != null) {
      weightSum += weight;
      weighedCount += 1;
    }

    const healthCat = classifyHealthCategory(animal);
    healthCounts[healthCat] += 1;
    if (healthCat !== 'healthy') sickCount += 1;

    if (isAnimalWithoutPaddock(animal)) noPaddockCount += 1;
    if (isAnimalWithoutRecentWeight(animal, now)) staleWeightCount += 1;

    const stage = classifyAnimalStage(animal, now);
    stageCounts[stage] += 1;

    const sex = normalizeSex(animal.sex);
    sexCounts[sex] += 1;
  }

  const averageWeightKg =
    weighedCount > 0 ? Math.round((weightSum / weighedCount) * 10) / 10 : null;

  return {
    total: list.length,
    averageWeightKg,
    weighedCount,
    healthDistribution: [
      { key: 'healthy', label: 'Sano / Estable', count: healthCounts.healthy, color: '#10b981' },
      { key: 'warning', label: 'Tratamiento / Alerta', count: healthCounts.warning, color: '#f59e0b' },
      { key: 'critical', label: 'Enfermo / Crítico', count: healthCounts.critical, color: '#ef4444' },
    ],
    stageDistribution: [
      { key: 'calf', label: 'Cría', count: stageCounts.calf, color: '#38bdf8' },
      { key: 'heifer', label: 'Novilla', count: stageCounts.heifer, color: '#a855f7' },
      { key: 'adult_female', label: 'Hembra adulta', count: stageCounts.adult_female, color: '#10b981' },
      { key: 'adult_male', label: 'Macho adulto', count: stageCounts.adult_male, color: '#3b82f6' },
    ],
    sexCounts,
    quickFilterCounts: {
      all: list.length,
      sick: sickCount,
      no_paddock: noPaddockCount,
      stale_weight: staleWeightCount,
    },
  };
}
