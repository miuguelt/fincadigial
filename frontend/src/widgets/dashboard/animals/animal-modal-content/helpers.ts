import { apiClient } from '@/shared/api/client';
import { analyzeGrowthTrends } from '@/shared/utils/animalMetrics';
import type { AnimalRecordItem, GdpStats } from './types';

const MS_PER_DAY = 1000 * 60 * 60 * 24;
const THIRTY_DAYS_MS = 30 * MS_PER_DAY;

export function formatShortDate(dateStr: string): string {
  if (!dateStr) return '-';
  try {
    const [year, month, day] = dateStr.split('T')[0].split('-');
    return `${day}/${month}/${year}`;
  } catch {
    return dateStr;
  }
}

export async function downloadAnimalExport(
  endpoint: string,
  filename: string,
): Promise<void> {
  const response = await apiClient.get(endpoint, {
    responseType: 'blob',
  } as any);
  const blob = (response as any).data;
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
}

export function hasRecentClinicalActivity(
  treatments: any[],
  vaccinations: any[],
): boolean {
  const now = Date.now();
  const hasRecentTreatment = treatments.some((t: any) => {
    const d = new Date(t.treatment_date || t.date || t.created_at);
    return !Number.isNaN(d.getTime()) && now - d.getTime() <= THIRTY_DAYS_MS;
  });
  const hasRecentVaccination = vaccinations.some((v: any) => {
    const d = new Date(v.vaccination_date || v.date || v.created_at);
    return !Number.isNaN(d.getTime()) && now - d.getTime() <= THIRTY_DAYS_MS;
  });
  return hasRecentTreatment || hasRecentVaccination;
}

export function computeHealthLabel(diseases: any[], status: string): 'Atención' | 'Estable' {
  const active = diseases.filter((d: any) => d.status === 'Activo').length;
  if (active > 0 || String(status).toLowerCase() === 'enfermo') {
    return 'Atención';
  }
  return 'Estable';
}

export function getHealthTone(healthLabel: 'Atención' | 'Estable'): string {
  return healthLabel === 'Atención'
    ? 'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-300 animate-pulse'
    : 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-300';
}

export function getSexTone(gender?: string): string {
  if (gender === 'Macho') {
    return 'border-blue-200/60 bg-blue-50/80 text-blue-700 dark:border-blue-900/60 dark:bg-blue-950/40 dark:text-blue-300';
  }
  if (gender === 'Hembra') {
    return 'border-pink-200/60 bg-pink-50/80 text-pink-700 dark:border-pink-900/60 dark:bg-pink-950/40 dark:text-pink-300';
  }
  return 'border-slate-200/60 bg-slate-50/80 text-slate-700 dark:border-slate-800/60 dark:bg-slate-900/40 dark:text-slate-300';
}

export function getAsideGradient(healthLabel: 'Atención' | 'Estable'): string {
  return healthLabel === 'Atención'
    ? 'bg-gradient-to-b from-amber-50/60 via-card to-card dark:from-amber-950/20 dark:via-card dark:to-card'
    : 'bg-gradient-to-b from-emerald-50/50 via-card to-card dark:from-emerald-950/15 dark:via-card dark:to-card';
}

export function computeGrowthAlerts(controls: any[]) {
  if (controls.length < 2) return [];
  return analyzeGrowthTrends(
    controls.map((c) => ({
      date: c.checkup_date,
      weight: c.weight,
      height: c.height,
    })),
  );
}

export function computeCurrentPotreroName(
  fields: any[],
  fieldOptions: Record<number, string>,
  animal: AnimalRecordItem,
): string {
  const activeFieldAssignment = fields.find((f: any) => !f.removal_date);
  if (activeFieldAssignment) {
    return (
      fieldOptions[activeFieldAssignment.field_id] ||
      activeFieldAssignment.field?.name ||
      activeFieldAssignment.field_name ||
      `Potrero #${activeFieldAssignment.field_id}`
    );
  }
  return animal.current_field_name || animal.current_pasture || 'Sin potrero asignado';
}

export function computeBentoDaysInField(fields: any[]): number | null {
  if (fields.length === 0) return null;
  const sorted = [...fields].sort(
    (a, b) =>
      new Date(b.assignment_date || b.created_at).getTime() -
      new Date(a.assignment_date || a.created_at).getTime(),
  );
  const latest = sorted[0];
  if (!latest?.assignment_date) return null;
  const diff = Math.floor(
    (Date.now() - new Date(latest.assignment_date).getTime()) / MS_PER_DAY,
  );
  return diff >= 0 ? diff : 0;
}

export function computeBentoGdpStats(controls: any[]): GdpStats | null {
  if (controls.length < 2) return null;
  const sorted = [...controls]
    .filter((c) => c.weight && c.checkup_date)
    .sort(
      (a, b) =>
        new Date(a.checkup_date).getTime() - new Date(b.checkup_date).getTime(),
    );
  if (sorted.length < 2) return null;
  const first = sorted[0];
  const last = sorted[sorted.length - 1];
  const daysDiff = Math.round(
    (new Date(last.checkup_date).getTime() -
      new Date(first.checkup_date).getTime()) /
      MS_PER_DAY,
  );
  if (daysDiff <= 0) return null;
  const weightDiff = (Number(last.weight) - Number(first.weight)).toFixed(1);
  const gdp = (Number(weightDiff) / daysDiff).toFixed(2);
  return { gdp, weightDiff, daysDiff };
}

export function computeDiseaseCounts(diseases: any[]) {
  return {
    activeDiseasesCount: diseases.filter((d: any) => d.status === 'Activo').length,
    curedDiseasesCount: diseases.filter(
      (d: any) => d.status === 'Curado' || d.status === 'Inactivo',
    ).length,
  };
}
