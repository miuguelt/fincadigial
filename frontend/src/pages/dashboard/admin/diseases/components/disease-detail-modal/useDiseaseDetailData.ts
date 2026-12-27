import { useCallback, useEffect, useState } from 'react';
import { animalDiseasesService } from '@/entities/animal-disease/api/animalDiseases.service';
import { vaccinesService } from '@/entities/vaccine/api/vaccines.service';
import type { AnimalDiseaseResponse, VaccineResponse } from '@/shared/api/generated/swaggerTypes';

export function useDiseaseDetailData(diseaseId?: number) {
  const [records, setRecords] = useState<AnimalDiseaseResponse[]>([]);
  const [vaccines, setVaccines] = useState<VaccineResponse[]>([]);
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    if (!diseaseId) return;
    setLoading(true);
    try {
      const [animalDiseasesResp, vaccinesResp] = await Promise.all([
        animalDiseasesService
          .getAnimalDiseases({ disease_id: diseaseId, limit: 1000, page: 1 })
          .catch(() => ({ data: [] })),
        vaccinesService
          .getPaginated({ target_disease_id: diseaseId, limit: 100, page: 1 })
          .catch(() => ({ data: [] })),
      ]);

      const animalData = (animalDiseasesResp as any)?.data || (animalDiseasesResp as any)?.items || [];
      const vaccineData = (vaccinesResp as any)?.data || (vaccinesResp as any)?.items || [];

      setRecords(Array.isArray(animalData) ? animalData : []);
      setVaccines(Array.isArray(vaccineData) ? vaccineData : []);
    } catch (err) {
      console.error('[DiseaseDetailModalContent] Error cargando datos de enfermedad:', err);
    } finally {
      setLoading(false);
    }
  }, [diseaseId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  return { records, vaccines, loading };
}
