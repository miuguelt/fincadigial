import type { AnimalDiseaseResponse } from '@/shared/api/generated/swaggerTypes';
import { MONTH_NAMES, STATUS_COLORS, type DiseaseAnalytics } from './types';

export function computeDiseaseAnalytics(records: AnimalDiseaseResponse[]): DiseaseAnalytics {
  const total = records.length;
  const uniqueAnimals = new Set(records.map((r) => r.animal_id)).size;

  let active = 0;
  let inTreatment = 0;
  let recovered = 0;
  let critical = 0;
  let observation = 0;

  const statusCounts: Record<string, number> = {};
  const monthlyGroups: Record<string, number> = {};

  records.forEach((r) => {
    const status = r.status || 'Activo';
    statusCounts[status] = (statusCounts[status] || 0) + 1;

    if (status === 'Activo') {
      active++;
    } else if (status === 'En tratamiento' || status === 'En Tratamiento') {
      inTreatment++;
    } else if (status === 'Observación') {
      observation++;
    } else if (status === 'Recuperado' || status === 'Tratado') {
      recovered++;
    } else if (status === 'Crónico') {
      critical++;
    }

    if (r.diagnosis_date) {
      try {
        const date = new Date(r.diagnosis_date);
        if (!isNaN(date.getTime())) {
          const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
          monthlyGroups[key] = (monthlyGroups[key] || 0) + 1;
        }
      } catch {
        // Ignorar error de parseo
      }
    }
  });

  const activeTotal = active + inTreatment + observation;
  const recoveryRate = total > 0 ? Math.round((recovered / total) * 100) : 0;
  const activeRate = total > 0 ? Math.round((activeTotal / total) * 100) : 0;

  let severityLevel: 'controlado' | 'vigilancia' | 'alerta' = 'controlado';
  if (activeTotal >= 3 || (total > 5 && activeRate > 35)) {
    severityLevel = 'alerta';
  } else if (activeTotal > 0) {
    severityLevel = 'vigilancia';
  }

  const timelineData = Object.entries(monthlyGroups)
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-12)
    .map(([key, count]) => {
      const [yearStr, monthStr] = key.split('-');
      const mIdx = parseInt(monthStr, 10) - 1;
      return {
        period: key,
        label: `${MONTH_NAMES[mIdx] || monthStr} ${yearStr?.slice(2) || ''}`,
        casos: count,
      };
    });

  const pieData = Object.entries(statusCounts).map(([name, value]) => ({
    name,
    value,
    color: STATUS_COLORS[name] || STATUS_COLORS.Default,
  }));

  return {
    total,
    uniqueAnimals,
    activeTotal,
    active,
    inTreatment,
    observation,
    recovered,
    critical,
    recoveryRate,
    activeRate,
    severityLevel,
    timelineData,
    pieData,
  };
}

export function filterDiseaseRecords(
  records: AnimalDiseaseResponse[],
  statusFilter: string,
  searchTerm: string
): AnimalDiseaseResponse[] {
  return records.filter((r) => {
    if (statusFilter !== 'todos') {
      if (statusFilter === 'activos') {
        const isAct =
          r.status === 'Activo' ||
          r.status === 'En tratamiento' ||
          r.status === 'En Tratamiento' ||
          r.status === 'Observación';
        if (!isAct) return false;
      } else if (statusFilter === 'recuperados') {
        if (r.status !== 'Recuperado' && r.status !== 'Tratado') return false;
      } else if (statusFilter === 'criticos') {
        if (r.status !== 'Crónico') return false;
      }
    }

    if (searchTerm.trim()) {
      const term = searchTerm.toLowerCase();
      const animalRecord = String((r as any)?.animal?.record || r.animal_id || '').toLowerCase();
      const instructor = String((r as any)?.instructor?.fullname || '').toLowerCase();
      const notes = String(r.notes || '').toLowerCase();
      return animalRecord.includes(term) || instructor.includes(term) || notes.includes(term);
    }

    return true;
  });
}
