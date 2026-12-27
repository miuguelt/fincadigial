import { useCallback, useEffect, useMemo, useState } from 'react';
import { animalsService } from '@/entities/animal/api/animal.service';
import { animalDiseasesService } from '@/entities/animal-disease/api/animalDiseases.service';
import { animalFieldsService } from '@/entities/animal-field/api/animalFields.service';
import { diseaseService } from '@/entities/disease/api/disease.service';
import { fieldService } from '@/entities/field/api/field.service';
import { medicationsService } from '@/entities/medication/api/medications.service';
import { milkService } from '@/entities/milk/api/milk.service';
import { treatmentsService } from '@/entities/treatment/api/treatments.service';
import { getTodayColombia } from '@/shared/utils/dateUtils';
import { summarizeGanaderiaToday } from '../components/GanaderiaTodayPanel';
import {
  buildUnifiedRecords,
  computeGanaderiaStats,
  filterUnifiedRecords,
} from './helpers';
import type { RecordType, ShowToastFn, UnifiedRecord } from './types';

function unwrapList(response: unknown): any[] {
  if (Array.isArray(response)) return response;
  return (response as any)?.data || [];
}

export function useGanaderiaData(showToast: ShowToastFn) {
  const [animals, setAnimals] = useState<any[]>([]);
  const [fields, setFields] = useState<any[]>([]);
  const [diseases, setDiseases] = useState<any[]>([]);
  const [medications, setMedications] = useState<any[]>([]);
  const [loadingMaster, setLoadingMaster] = useState(true);

  const [records, setRecords] = useState<UnifiedRecord[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(true);

  const [searchTerm, setSearchTerm] = useState('');
  const [filterType, setFilterType] = useState<RecordType>('all');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const loadMasterData = useCallback(async () => {
    setLoadingMaster(true);
    try {
      const [animalsResp, fieldsResp, diseasesResp, medsResp] =
        await Promise.all([
          animalsService.getAnimals({ limit: 300, status: 'Vivo' }),
          fieldService.getFields({ limit: 100 }),
          diseaseService.getDiseases({ limit: 100 }),
          medicationsService.getMedications({ limit: 100 }),
        ]);

      setAnimals(unwrapList(animalsResp));
      setFields(unwrapList(fieldsResp));
      setDiseases(unwrapList(diseasesResp));
      setMedications(unwrapList(medsResp));
    } catch (err) {
      console.error('Error loading master data:', err);
      showToast('Error al cargar datos del ganado', 'error');
    } finally {
      setLoadingMaster(false);
    }
  }, [showToast]);

  const loadHistoryRecords = useCallback(async () => {
    setLoadingHistory(true);
    try {
      const [milkResp, fieldsAssResp, diseasesAssResp, treatmentsResp] =
        await Promise.all([
          milkService.getAll({ limit: 100, sort_by: 'date', order: 'desc' }),
          animalFieldsService.getAll({
            limit: 100,
            sort_by: 'assignment_date',
            order: 'desc',
          }),
          animalDiseasesService.getAll({
            limit: 100,
            sort_by: 'diagnosis_date',
            order: 'desc',
          }),
          treatmentsService.getAll({
            limit: 100,
            sort_by: 'treatment_date',
            order: 'desc',
          }),
        ]);

      setRecords(
        buildUnifiedRecords({
          milkResp,
          fieldsAssResp,
          diseasesAssResp,
          treatmentsResp,
          animals,
          fields,
          diseases,
          medications,
        }),
      );
    } catch (err) {
      console.error('Error loading history records:', err);
      showToast('Error al cargar historial operativo', 'error');
    } finally {
      setLoadingHistory(false);
    }
  }, [animals, fields, diseases, medications, showToast]);

  useEffect(() => {
    loadMasterData();
  }, [loadMasterData]);

  useEffect(() => {
    if (!loadingMaster) {
      loadHistoryRecords();
    }
  }, [loadingMaster, loadHistoryRecords]);

  const filteredRecords = useMemo(
    () =>
      filterUnifiedRecords(records, {
        filterType,
        searchTerm,
        startDate,
        endDate,
      }),
    [records, filterType, searchTerm, startDate, endDate],
  );

  const stats = useMemo(() => computeGanaderiaStats(records), [records]);
  const todaySummary = useMemo(
    () => summarizeGanaderiaToday(records, getTodayColombia()),
    [records],
  );
  const todayLabel = useMemo(
    () =>
      new Date().toLocaleDateString('es-CO', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
      }),
    [],
  );

  const clearFilters = () => {
    setSearchTerm('');
    setFilterType('all');
    setStartDate('');
    setEndDate('');
  };

  return {
    animals,
    fields,
    diseases,
    medications,
    loadingHistory,
    filteredRecords,
    stats,
    todaySummary,
    todayLabel,
    loadHistoryRecords,
    filters: {
      searchTerm,
      setSearchTerm,
      filterType,
      setFilterType,
      startDate,
      setStartDate,
      endDate,
      setEndDate,
      clearFilters,
      hasActiveFilters: Boolean(
        searchTerm || filterType !== 'all' || startDate || endDate,
      ),
    },
  };
}
