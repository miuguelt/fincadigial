import { useCallback, useEffect, useState } from 'react';
import { animalImageService } from '@/entities/animal/api/animalImage.service';
import { animalDiseasesService } from '@/entities/animal-disease/api/animalDiseases.service';
import { animalFieldsService } from '@/entities/animal-field/api/animalFields.service';
import { controlService } from '@/entities/control/api/control.service';
import { diseaseService } from '@/entities/disease/api/disease.service';
import { fieldService } from '@/entities/field/api/field.service';
import { geneticImprovementsService } from '@/entities/genetic-improvement/api/geneticImprovements.service';
import { milkService } from '@/entities/milk/api/milk.service';
import { reproductionService } from '@/entities/reproduction/api/reproduction.service';
import { treatmentsService } from '@/entities/treatment/api/treatments.service';
import { usersService } from '@/entities/user/api/user.service';
import { vaccinationsService } from '@/entities/vaccination/api/vaccinations.service';
import { vaccinesService } from '@/entities/vaccine/api/vaccines.service';
import { resolveRecordId } from '@/shared/utils/recordIdUtils';
import { executeDeleteAnimalRecord } from './deleteAnimalRecord';
import { hasRecentClinicalActivity } from './helpers';
import type {
  AnimalActionModalType,
  AnimalCatalogOptions,
  AnimalRefreshTriggers,
  ShowToastFn,
} from './types';

const INITIAL_TRIGGERS: AnimalRefreshTriggers = {
  genetic: 0,
  diseases: 0,
  fields: 0,
  vaccinations: 0,
  treatments: 0,
  controls: 0,
  images: 0,
  reproduction: 0,
  milk: 0,
  general: 0,
};

const TRIGGER_KEY_BY_TYPE: Record<string, keyof AnimalRefreshTriggers> = {
  genetic_improvement: 'genetic',
  animal_disease: 'diseases',
  animal_field: 'fields',
  vaccination: 'vaccinations',
  treatment: 'treatments',
  control: 'controls',
};

function filterByAnimal(res: unknown, animalId: number | string): any[] {
  const allData = (res as any)?.data || res || [];
  return Array.isArray(allData)
    ? allData.filter((item: any) => String(item.animal_id) === String(animalId))
    : [];
}

function buildOptionMap(res: unknown, getLabel: (item: any) => string): Record<number, string> {
  const map: Record<number, string> = {};
  ((res as any)?.data || res || []).forEach((item: any) => {
    map[item.id] = getLabel(item);
  });
  return map;
}

function buildParams(animalId: number, trigger: number) {
  return {
    animal_id: animalId,
    page: 1,
    limit: 1000,
    cache_bust: trigger > 0 ? Date.now() : undefined,
  };
}

export function useAnimalModalData(animalId: number, showToast: ShowToastFn) {
  const [geneticImprovements, setGeneticImprovements] = useState<any[]>([]);
  const [diseases, setDiseases] = useState<any[]>([]);
  const [fields, setFields] = useState<any[]>([]);
  const [vaccinations, setVaccinations] = useState<any[]>([]);
  const [treatments, setTreatments] = useState<any[]>([]);
  const [controls, setControls] = useState<any[]>([]);
  const [animalImages, setAnimalImages] = useState<any[]>([]);
  const [reproductionHistory, setReproductionHistory] = useState<any | null>(null);
  const [milkRecords, setMilkRecords] = useState<any[]>([]);

  const [loading, setLoading] = useState(true);
  const [imagesLoading, setImagesLoading] = useState(true);
  const [isManualRefreshing, setIsManualRefreshing] = useState(false);
  const [hasRecentTreatments, setHasRecentTreatments] = useState<boolean | null>(null);
  const [triggers, setTriggers] = useState<AnimalRefreshTriggers>(INITIAL_TRIGGERS);
  const [deletingItemId, setDeletingItemId] = useState<string | number | null>(null);
  const [confirmingDeleteId, setConfirmingDeleteId] = useState<string | number | null>(null);

  const [catalogOptions, setCatalogOptions] = useState<AnimalCatalogOptions>({
    diseaseOptions: {},
    fieldOptions: {},
    vaccineOptions: {},
    userOptions: {},
  });

  useEffect(() => {
    Promise.all([
      diseaseService.getDiseases({ page: 1, limit: 1000 }).catch(() => ({ data: [] })),
      fieldService.getFields({ page: 1, limit: 1000 }).catch(() => ({ data: [] })),
      vaccinesService.getVaccines?.({ page: 1, limit: 1000 }).catch(() => ({ data: [] })),
      usersService.getUsers({ page: 1, limit: 1000 }).catch(() => ({ data: [] })),
    ])
      .then(([diseasesRes, fieldsRes, vaccinesRes, usersRes]) => {
        setCatalogOptions({
          diseaseOptions: buildOptionMap(diseasesRes, (d) => d.disease || d.name),
          fieldOptions: buildOptionMap(fieldsRes, (f) => f.name),
          vaccineOptions: buildOptionMap(vaccinesRes, (v) => v.name),
          userOptions: buildOptionMap(usersRes, (u) => u.fullname || u.name),
        });
      })
      .catch((err) => console.error('Error loading options in AnimalModalContent:', err));
  }, []);

  const handleRefresh = useCallback((type?: string) => {
    if (!type) {
      setTriggers((prev) => ({
        genetic: prev.genetic + 1,
        diseases: prev.diseases + 1,
        fields: prev.fields + 1,
        vaccinations: prev.vaccinations + 1,
        treatments: prev.treatments + 1,
        controls: prev.controls + 1,
        images: prev.images + 1,
        reproduction: prev.reproduction + 1,
        milk: prev.milk + 1,
        general: prev.general + 1,
      }));
      return;
    }
    const key = TRIGGER_KEY_BY_TYPE[type];
    setTriggers((prev) =>
      key ? { ...prev, [key]: prev[key] + 1 } : { ...prev, general: prev.general + 1 },
    );
  }, []);

  useEffect(() => {
    geneticImprovementsService
      .getGeneticImprovements(buildParams(animalId, triggers.genetic))
      .then((res) => setGeneticImprovements(filterByAnimal(res, animalId)))
      .catch((e) => console.error('Error fetching genetic stats', e));
  }, [animalId, triggers.genetic]);

  useEffect(() => {
    animalDiseasesService
      .getAnimalDiseases(buildParams(animalId, triggers.diseases))
      .then((res) => setDiseases(filterByAnimal(res, animalId)))
      .catch((e) => console.error('Error fetching diseases', e));
  }, [animalId, triggers.diseases]);

  useEffect(() => {
    animalFieldsService
      .getAnimalFields(buildParams(animalId, triggers.fields))
      .then((res) => setFields(filterByAnimal(res, animalId)))
      .catch((e) => console.error('Error fetching fields', e));
  }, [animalId, triggers.fields]);

  useEffect(() => {
    vaccinationsService
      .getVaccinations(buildParams(animalId, triggers.vaccinations))
      .then((res) => setVaccinations(filterByAnimal(res, animalId)))
      .catch((e) => console.error('Error fetching vaccinations', e));
  }, [animalId, triggers.vaccinations]);

  useEffect(() => {
    treatmentsService
      .getTreatments(buildParams(animalId, triggers.treatments))
      .then((res) => setTreatments(filterByAnimal(res, animalId)))
      .catch((e) => console.error('Error fetching treatments', e));
  }, [animalId, triggers.treatments]);

  useEffect(() => {
    controlService
      .getControls(buildParams(animalId, triggers.controls))
      .then((res) => setControls(filterByAnimal(res, animalId)))
      .catch((e) => console.error('Error fetching controls', e));
  }, [animalId, triggers.controls]);

  useEffect(() => {
    setImagesLoading(true);
    animalImageService
      .getAnimalImages(animalId)
      .then((res) => setAnimalImages(res?.data?.images || []))
      .catch((e) => console.error('Error fetching images', e))
      .finally(() => setImagesLoading(false));
  }, [animalId, triggers.images]);

  useEffect(() => {
    reproductionService
      .getAnimalHistory(animalId)
      .then((data) => { if (data) setReproductionHistory(data); })
      .catch(() => undefined);
  }, [animalId, triggers.reproduction]);

  useEffect(() => {
    milkService
      .getByAnimal(animalId)
      .then((res) => {
        const data = (res as any)?.data || res || [];
        setMilkRecords(Array.isArray(data) ? data : []);
      })
      .catch(() => undefined);
  }, [animalId, triggers.milk]);

  useEffect(() => {
    setHasRecentTreatments(hasRecentClinicalActivity(treatments, vaccinations));
    setLoading(false);
    setIsManualRefreshing(false);
  }, [treatments, vaccinations]);

  const removeFromState = (
    type: AnimalActionModalType,
    keepOther: (list: any[]) => any[],
  ) => {
    const setters: Record<AnimalActionModalType, React.Dispatch<React.SetStateAction<any[]>>> = {
      vaccination: setVaccinations,
      treatment: setTreatments,
      animal_disease: setDiseases,
      animal_field: setFields,
      control: setControls,
      genetic_improvement: setGeneticImprovements,
    };
    setters[type](keepOther);
  };

  const handleDeleteRecord = async (type: AnimalActionModalType, item: any) => {
    const recordId = resolveRecordId(item);
    if (!recordId) {
      showToast('No se pudo determinar el ID del registro', 'error');
      return;
    }

    if (confirmingDeleteId !== recordId) {
      setConfirmingDeleteId(recordId);
      showToast('Haz clic de nuevo para confirmar la eliminación', 'warning');
      setTimeout(
        () => setConfirmingDeleteId((prev) => (prev === recordId ? null : prev)),
        3000,
      );
      return;
    }

    setConfirmingDeleteId(null);
    setDeletingItemId(recordId);
    try {
      await executeDeleteAnimalRecord({
        animalId,
        type,
        recordId,
        showToast,
        removeFromState,
      });
    } catch (error: any) {
      showToast(`Error al eliminar: ${error.message || 'Error desconocido'}`, 'error');
      handleRefresh(type);
    } finally {
      setDeletingItemId(null);
    }
  };

  return {
    geneticImprovements,
    diseases,
    fields,
    vaccinations,
    treatments,
    controls,
    animalImages,
    reproductionHistory,
    milkRecords,
    loading,
    imagesLoading,
    isManualRefreshing,
    setIsManualRefreshing,
    hasRecentTreatments,
    catalogOptions,
    deletingItemId,
    confirmingDeleteId,
    handleRefresh,
    handleDeleteRecord,
  };
}
