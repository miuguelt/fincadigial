export interface GrowthCurvePoint {
  label: string;
  date: string;
  actualWeight: number | null;
  expectedTarget: number;
  expectedMin: number;
  expectedMax: number;
}

export interface HealthCriterion {
  key: string;
  label: string;
  shortLabel: string;
  score: number;
  maxScore: number;
  pct: number;
  ok: boolean;
}

export interface HealthScoreBreakdown {
  totalScore: number;
  statusLabel: 'Óptimo' | 'Atención' | 'Crítico';
  statusLevel: 'optimal' | 'warning' | 'critical';
  criteria: HealthCriterion[];
}

type BreedProfile = 'lechera' | 'cebuina' | 'doble_proposito';

function resolveBreedProfile(breedLabel?: string): BreedProfile {
  const normalized = String(breedLabel || '').toLowerCase();
  if (/(holstein|jersey|ayrshire|pardo|guernsey)/.test(normalized)) {
    return 'lechera';
  }
  if (/(brahman|gyr|nelore|guzer|cebu|cebú)/.test(normalized)) {
    return 'cebuina';
  }
  return 'doble_proposito';
}

/**
 * Calcula el peso esperado (kg) y su banda de referencia según edad en meses y perfil racial.
 * Motor determinista basado en curvas estándar bovinas en Colombia.
 */
export function getExpectedWeightForAge(
  ageMonths: number,
  breedLabel?: string
): { target: number; min: number; max: number } {
  const profile = resolveBreedProfile(breedLabel);
  const clampedMonths = Math.max(0, Math.min(60, ageMonths));

  const birthWeight = profile === 'lechera' ? 34 : profile === 'cebuina' ? 32 : 36;
  const adultWeight = profile === 'lechera' ? 480 : profile === 'cebuina' ? 520 : 500;

  // Curva logística/asintótica simple hacia peso adulto a los ~36 meses
  const progress = 1 - Math.exp(-0.085 * clampedMonths);
  const target = Math.round(birthWeight + (adultWeight - birthWeight) * progress);
  const tolerance = Math.max(8, Math.round(target * 0.12));

  return {
    target,
    min: Math.max(20, target - tolerance),
    max: target + tolerance,
  };
}

function estimateMonthsAtDate(
  dateStr: string,
  birthDateStr?: string,
  fallbackAgeMonths?: number
): number {
  if (birthDateStr) {
    const birth = new Date(birthDateStr).getTime();
    const current = new Date(dateStr).getTime();
    if (!Number.isNaN(birth) && !Number.isNaN(current) && current >= birth) {
      return Math.max(0, (current - birth) / (1000 * 60 * 60 * 24 * 30.4375));
    }
  }
  if (typeof fallbackAgeMonths === 'number' && !Number.isNaN(fallbackAgeMonths)) {
    return Math.max(0, fallbackAgeMonths);
  }
  return 12;
}

/**
 * Construye la serie de crecimiento con banda de referencia esperada.
 * Garantiza al menos un punto o referencia visible incluso con 0 o 1 registro.
 */
export function computeGrowthCurveData(
  controls: any[],
  animal: any,
  breedLabel?: string
): GrowthCurvePoint[] {
  const currentAgeMonths = Number(animal?.age_in_months);
  const fallbackAge = !Number.isNaN(currentAgeMonths) ? currentAgeMonths : 6;
  const birthDateStr = animal?.birth_date;

  const validControls = [...(controls || [])]
    .filter((c) => c?.checkup_date && Number(c?.weight) > 0)
    .sort((a, b) => new Date(a.checkup_date).getTime() - new Date(b.checkup_date).getTime());

  if (validControls.length === 0) {
    const ref = getExpectedWeightForAge(fallbackAge, breedLabel);
    const currentWeight = Number(animal?.weight) > 0 ? Number(animal.weight) : null;
    const prevRef = getExpectedWeightForAge(Math.max(0, fallbackAge - 3), breedLabel);
    const nextRef = getExpectedWeightForAge(fallbackAge + 3, breedLabel);

    return [
      {
        label: 'Ref. previa',
        date: '',
        actualWeight: null,
        expectedTarget: prevRef.target,
        expectedMin: prevRef.min,
        expectedMax: prevRef.max,
      },
      {
        label: 'Actual',
        date: '',
        actualWeight: currentWeight,
        expectedTarget: ref.target,
        expectedMin: ref.min,
        expectedMax: ref.max,
      },
      {
        label: '+3 meses',
        date: '',
        actualWeight: null,
        expectedTarget: nextRef.target,
        expectedMin: nextRef.min,
        expectedMax: nextRef.max,
      },
    ];
  }

  const points: GrowthCurvePoint[] = validControls.map((c) => {
    const months = estimateMonthsAtDate(c.checkup_date, birthDateStr, fallbackAge);
    const ref = getExpectedWeightForAge(months, breedLabel);
    const d = new Date(c.checkup_date);
    const label = Number.isNaN(d.getTime())
      ? String(c.checkup_date)
      : d.toLocaleDateString('es-CO', { day: '2-digit', month: 'short' });

    return {
      label,
      date: String(c.checkup_date),
      actualWeight: Number(c.weight),
      expectedTarget: ref.target,
      expectedMin: ref.min,
      expectedMax: ref.max,
    };
  });

  // Si hay un solo pesaje (ej. ternero recién pesado), añadir proyección +3m para trazar la banda de referencia
  if (points.length === 1) {
    const onlyDate = validControls[0].checkup_date;
    const monthsAtOnly = estimateMonthsAtDate(onlyDate, birthDateStr, fallbackAge);
    const futureRef = getExpectedWeightForAge(monthsAtOnly + 3, breedLabel);
    points.push({
      label: 'Meta +3m',
      date: '',
      actualWeight: null,
      expectedTarget: futureRef.target,
      expectedMin: futureRef.min,
      expectedMax: futureRef.max,
    });
  }

  return points;
}

/**
 * Calcula el Score de Salud y Bienestar desglosado por 4 criterios sobre 100 puntos.
 */
export function computeHealthScoreBreakdown(
  diseases: any[],
  controls: any[],
  animal: any
): HealthScoreBreakdown {
  const activeDiseases = (diseases || []).filter((d: any) => d.status === 'Activo').length;
  const diseaseScore = activeDiseases === 0 ? 40 : activeDiseases === 1 ? 20 : 0;

  const hasWeight =
    Number(animal?.weight) > 0 || (controls || []).some((c: any) => Number(c?.weight) > 0);
  const weightScore = hasWeight ? 20 : 0;

  let controlScore = 0;
  const datedControls = (controls || [])
    .filter((c: any) => c?.checkup_date)
    .sort((a: any, b: any) => new Date(b.checkup_date).getTime() - new Date(a.checkup_date).getTime());

  if (datedControls.length > 0) {
    const lastDate = new Date(datedControls[0].checkup_date);
    const diffDays = (Date.now() - lastDate.getTime()) / (1000 * 60 * 60 * 24);
    if (diffDays <= 30) controlScore = 20;
    else if (diffDays <= 60) controlScore = 10;
  }

  const pendingAlerts = Number(animal?.pending_alerts_count ?? 0);
  const alertScore = pendingAlerts === 0 ? 20 : pendingAlerts <= 2 ? 10 : 0;

  const totalScore = diseaseScore + weightScore + controlScore + alertScore;
  const statusLevel =
    totalScore >= 70 ? 'optimal' : totalScore >= 40 ? 'warning' : 'critical';
  const statusLabel =
    statusLevel === 'optimal' ? 'Óptimo' : statusLevel === 'warning' ? 'Atención' : 'Crítico';

  const criteria: HealthCriterion[] = [
    {
      key: 'diseases',
      label: 'Sin Enfermedades Activas',
      shortLabel: 'Sanidad',
      score: diseaseScore,
      maxScore: 40,
      pct: Math.round((diseaseScore / 40) * 100),
      ok: diseaseScore === 40,
    },
    {
      key: 'weight',
      label: 'Peso Registrado',
      shortLabel: 'Peso',
      score: weightScore,
      maxScore: 20,
      pct: Math.round((weightScore / 20) * 100),
      ok: weightScore === 20,
    },
    {
      key: 'control',
      label: 'Control al Día (≤30d)',
      shortLabel: 'Control',
      score: controlScore,
      maxScore: 20,
      pct: Math.round((controlScore / 20) * 100),
      ok: controlScore === 20,
    },
    {
      key: 'alerts',
      label: 'Sin Alertas Críticas',
      shortLabel: 'Alertas',
      score: alertScore,
      maxScore: 20,
      pct: Math.round((alertScore / 20) * 100),
      ok: alertScore === 20,
    },
  ];

  return {
    totalScore,
    statusLabel,
    statusLevel,
    criteria,
  };
}
