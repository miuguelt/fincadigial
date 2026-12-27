import { getAnimalLabel } from '@/entities/animal/lib/animalHelpers';
import type { UserActivity, UserHistoryStats } from './types';

interface RawSources {
  animals: any[];
  animalDiseases: any[];
  animalFields: any[];
  treatments: any[];
  controls: any[];
  geneticImprovements: any[];
}

export interface FilteredUserRecords {
  userAnimals: any[];
  userDiseases: any[];
  userFields: any[];
  userTreatments: any[];
  userControls: any[];
  userGenetics: any[];
}

export function filterUserRecords(
  sources: RawSources,
  identification: string | number
): FilteredUserRecords {
  return {
    userAnimals: sources.animals.filter(
      (animal) => animal?.user?.identification === identification
    ),
    userDiseases: sources.animalDiseases.filter(
      (disease) => disease?.instructor?.identification === identification
    ),
    userFields: sources.animalFields.filter(
      (field) => field?.animal?.user?.identification === identification
    ),
    userTreatments: sources.treatments.filter(
      (treatment) => treatment?.animals?.user?.identification === identification
    ),
    userControls: sources.controls.filter(
      (control) => control?.animals?.user?.identification === identification
    ),
    userGenetics: sources.geneticImprovements.filter(
      (genetic) => genetic?.user?.identification === identification
    ),
  };
}

export function buildUserTimelineActivities(records: FilteredUserRecords): UserActivity[] {
  const activities: UserActivity[] = [];

  records.userAnimals.forEach((animal) => {
    activities.push({
      id: `animal-${animal.idAnimal}`,
      date: animal.birth_date,
      type: 'animal_created',
      title: `Animal Registrado: ${getAnimalLabel(animal)}`,
      description: `${animal.breed?.name || 'Sin raza'} - ${animal.gender} - Estado: ${animal.status}`,
      animalRecord: getAnimalLabel(animal),
      status: animal.status,
    });
  });

  records.userDiseases.forEach((disease) => {
    activities.push({
      id: `disease-${disease.id}`,
      date: disease.diagnosis_date,
      type: 'disease_treated',
      title: 'Diagnóstico de Enfermedad',
      description: `${disease.disease?.name} en animal ${getAnimalLabel(disease.animal)}`,
      animalRecord: getAnimalLabel(disease.animal),
      status: disease.status ? 'Activo' : 'Inactivo',
    });
  });

  records.userControls.forEach((control) => {
    activities.push({
      id: `control-${control.id}`,
      date: control.checkup_date,
      type: 'control_performed',
      title: 'Control de Salud Realizado',
      description: `Estado: ${control.healt_status} - ${control.description}`,
      animalRecord: getAnimalLabel(control.animals),
      status: control.healt_status,
    });
  });

  records.userTreatments.forEach((treatment) => {
    activities.push({
      id: `treatment-${treatment.id}`,
      date: treatment.treatment_date,
      type: 'treatment_applied',
      title: 'Tratamiento Aplicado',
      description: `${treatment.description} - Animal: ${getAnimalLabel(treatment.animals)}`,
      animalRecord: getAnimalLabel(treatment.animals),
      status: 'Aplicado',
    });
  });

  records.userGenetics.forEach((genetic) => {
    activities.push({
      id: `genetic-${genetic.id}`,
      date: genetic.date,
      type: 'genetic_improvement',
      title: 'Mejora Genética',
      description: `${genetic.genetic_event_techique} - Animal: ${getAnimalLabel(genetic.animal)}`,
      animalRecord: getAnimalLabel(genetic.animal),
      status: 'Completado',
    });
  });

  records.userFields.forEach((field) => {
    activities.push({
      id: `field-${field.id}`,
      date: field.treatment_date,
      type: 'field_management',
      title: 'Gestión de Campo',
      description: `Animal ${getAnimalLabel(field.animal)} en ${field.field?.name}`,
      animalRecord: getAnimalLabel(field.animal),
      status: field.end_date ? 'Completado' : 'Activo',
    });
  });

  return activities.sort(
    (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
  );
}

export function filterTimelineActivities(
  activities: UserActivity[],
  searchTerm: string,
  selectedActivityType: string,
  selectedDateRange: string
): UserActivity[] {
  const normalizedSearch = searchTerm.toLowerCase();
  const nowMs = Date.now();

  return activities.filter((activity) => {
    const matchesSearch =
      normalizedSearch === '' ||
      activity.title.toLowerCase().includes(normalizedSearch) ||
      activity.description.toLowerCase().includes(normalizedSearch) ||
      Boolean(
        activity.animalRecord &&
          activity.animalRecord.toLowerCase().includes(normalizedSearch)
      );

    const matchesType =
      selectedActivityType === 'all' || activity.type === selectedActivityType;

    let matchesDateRange = selectedDateRange === 'all';
    if (!matchesDateRange) {
      const daysDiff = Math.floor(
        (nowMs - new Date(activity.date).getTime()) / (1000 * 60 * 60 * 24)
      );
      if (selectedDateRange === 'week') matchesDateRange = daysDiff <= 7;
      else if (selectedDateRange === 'month') matchesDateRange = daysDiff <= 30;
      else if (selectedDateRange === 'year') matchesDateRange = daysDiff <= 365;
      else matchesDateRange = true;
    }

    return matchesSearch && matchesType && matchesDateRange;
  });
}

export function computeUserHistoryStats(
  activities: UserActivity[],
  records: FilteredUserRecords
): UserHistoryStats {
  const thirtyDaysAgo = new Date();
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

  return {
    totalActivities: activities.length,
    animalsManaged: records.userAnimals.length,
    diseasesHandled: records.userDiseases.length,
    controlsPerformed: records.userControls.length,
    treatmentsApplied: records.userTreatments.length,
    geneticImprovements: records.userGenetics.length,
    recentActivities: activities.filter(
      (activity) => new Date(activity.date) >= thirtyDaysAgo
    ).length,
  };
}
