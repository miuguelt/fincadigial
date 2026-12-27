import {
  formatMessageFromCode,
  readStandardErrorPayload,
} from '@/shared/api/error-parser';
import type {
  ActivityKind,
  GanaderiaStats,
  RecordType,
  UnifiedRecord,
} from './types';

export const ACTIVITY_LABELS: Record<ActivityKind, string> = {
  milking: 'Ordeño',
  transfer: 'Traslado',
  disease: 'Enfermedad',
  treatment: 'Tratamiento',
};

export const ACTIVITY_EMOJIS: Record<ActivityKind, string> = {
  milking: '🥛',
  transfer: '🛣️',
  disease: '🤒',
  treatment: '💉',
};

export const ACTIVITY_BADGE_STYLES: Record<ActivityKind, string> = {
  milking:
    'bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20',
  transfer:
    'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20',
  disease:
    'bg-rose-500/10 text-rose-700 dark:text-rose-400 border-rose-500/20',
  treatment:
    'bg-purple-500/10 text-purple-700 dark:text-purple-400 border-purple-500/20',
};

export const getServerErrorMessage = (
  err: unknown,
  fallback: string,
): string => {
  const formatted = formatMessageFromCode(readStandardErrorPayload(err));
  return formatted && formatted !== 'Error en la solicitud'
    ? formatted
    : fallback;
};

interface BuildRecordsSources {
  milkResp: unknown;
  fieldsAssResp: unknown;
  diseasesAssResp: unknown;
  treatmentsResp: unknown;
  animals: any[];
  fields: any[];
  diseases: any[];
  medications: any[];
}

export function buildUnifiedRecords({
  milkResp,
  fieldsAssResp,
  diseasesAssResp,
  treatmentsResp,
  animals,
  fields,
  diseases,
  medications,
}: BuildRecordsSources): UnifiedRecord[] {
  const unified: UnifiedRecord[] = [];
  const animalMap = new Map(animals.map((a) => [a.id, a]));
  const fieldMap = new Map(fields.map((f) => [f.id, f]));
  const diseaseMap = new Map(diseases.map((d) => [d.id, d]));
  const medMap = new Map(medications.map((m) => [m.id, m]));

  const getAnimalName = (id: number) => {
    const animal = animalMap.get(id);
    return animal
      ? `${animal.record} - ${animal.breed?.name || 'Sin Raza'}`
      : `Animal ${id}`;
  };

  if (Array.isArray(milkResp)) {
    milkResp.forEach((m: any) => {
      const shift =
        m.milking_session === 'AM'
          ? 'Mañana'
          : m.milking_session === 'PM'
            ? 'Tarde'
            : 'Total';
      unified.push({
        id: `milking-${m.id}`,
        type: 'milking',
        date: m.date,
        animalId: m.animal_id,
        animalLabel: getAnimalName(m.animal_id),
        details: `${m.liters} Litros (${shift})`,
        notes: m.notes,
        raw: m,
      });
    });
  }

  if (Array.isArray(fieldsAssResp)) {
    fieldsAssResp.forEach((tf: any) => {
      const field = fieldMap.get(tf.field_id);
      const fieldName = field ? field.name : `Campo ${tf.field_id}`;
      unified.push({
        id: `transfer-${tf.id}`,
        type: 'transfer',
        date: tf.assignment_date,
        animalId: tf.animal_id,
        animalLabel: getAnimalName(tf.animal_id),
        entityId: tf.field_id,
        entityLabel: fieldName,
        details: `Trasladado a Potrero: ${fieldName}`,
        notes: tf.notes,
        raw: tf,
      });
    });
  }

  if (Array.isArray(diseasesAssResp)) {
    diseasesAssResp.forEach((da: any) => {
      const disease = diseaseMap.get(da.disease_id);
      const diseaseName = disease ? disease.name : `Enfermedad ${da.disease_id}`;
      unified.push({
        id: `disease-${da.id}`,
        type: 'disease',
        date: da.diagnosis_date,
        animalId: da.animal_id,
        animalLabel: getAnimalName(da.animal_id),
        entityId: da.disease_id,
        entityLabel: diseaseName,
        details: `Enfermedad: ${diseaseName} (${da.status || 'Activo'})`,
        notes: da.notes,
        raw: da,
      });
    });
  }

  if (Array.isArray(treatmentsResp)) {
    treatmentsResp.forEach((t: any) => {
      const med = medMap.get(t.medication_id);
      const medName = med ? med.name : `Medicamento ${t.medication_id}`;
      unified.push({
        id: `treatment-${t.id}`,
        type: 'treatment',
        date: t.treatment_date,
        animalId: t.animal_id,
        animalLabel: getAnimalName(t.animal_id),
        entityId: t.medication_id,
        entityLabel: medName,
        details: `Tratamiento: ${medName} (${t.dosis || t.dose || 'Sin dosis'})`,
        notes: t.notes || t.description,
        raw: t,
      });
    });
  }

  return unified.sort(
    (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime(),
  );
}

interface RecordFilterCriteria {
  filterType: RecordType;
  searchTerm: string;
  startDate: string;
  endDate: string;
}

export function filterUnifiedRecords(
  records: UnifiedRecord[],
  { filterType, searchTerm, startDate, endDate }: RecordFilterCriteria,
): UnifiedRecord[] {
  const term = searchTerm.trim().toLowerCase();

  return records.filter((record) => {
    if (filterType !== 'all' && record.type !== filterType) return false;
    if (term) {
      const matchesAnimal = record.animalLabel.toLowerCase().includes(term);
      const matchesDetails = record.details.toLowerCase().includes(term);
      const matchesNotes = record.notes
        ? record.notes.toLowerCase().includes(term)
        : false;
      if (!matchesAnimal && !matchesDetails && !matchesNotes) return false;
    }
    if (startDate && new Date(record.date) < new Date(startDate)) return false;
    if (endDate && new Date(record.date) > new Date(endDate)) return false;
    return true;
  });
}

export function computeGanaderiaStats(
  records: UnifiedRecord[],
): GanaderiaStats {
  let milkTotal = 0;
  let activeDiseases = 0;
  let transfersCount = 0;
  let treatmentsCount = 0;

  records.forEach((record) => {
    if (record.type === 'milking') {
      milkTotal += record.raw.liters || 0;
    } else if (record.type === 'disease' && record.raw.status === 'Activo') {
      activeDiseases++;
    } else if (record.type === 'transfer') {
      transfersCount++;
    } else if (record.type === 'treatment') {
      treatmentsCount++;
    }
  });

  return {
    milkTotal: Math.round(milkTotal * 10) / 10,
    activeDiseases,
    transfersCount,
    treatmentsCount,
  };
}
