import { useMemo } from 'react';
import { useAnimals } from '@/entities/animal/model/useAnimals';
import { useAnimalDiseases } from '@/entities/animal-disease/model/useAnimalDiseases';
import { useAnimalFields } from '@/entities/animal-field/model/useAnimalFields';
import { useControls } from '@/entities/control/model/useControl';
import { useGeneticImprovements } from '@/entities/genetic-improvement/model/useGeneticImprovement';
import { useTreatment } from '@/entities/treatment/model/useTreatment';
import { safeArray } from '@/shared/utils/apiHelpers';
import {
  buildUserTimelineActivities,
  computeUserHistoryStats,
  filterTimelineActivities,
  filterUserRecords,
} from './buildActivities';

export function useUserHistoryData(
  identification: string | number,
  searchTerm: string,
  selectedActivityType: string,
  selectedDateRange: string
) {
  const { animals } = useAnimals();
  const { animalDiseases } = useAnimalDiseases();
  const { animalFields } = useAnimalFields();
  const { treatments } = useTreatment();
  const { controls } = useControls();
  const { geneticImprovements } = useGeneticImprovements();

  const records = useMemo(
    () =>
      filterUserRecords(
        {
          animals: safeArray(animals),
          animalDiseases: safeArray(animalDiseases),
          animalFields: safeArray(animalFields),
          treatments: safeArray(treatments),
          controls: safeArray(controls),
          geneticImprovements: safeArray(geneticImprovements),
        },
        identification
      ),
    [animals, animalDiseases, animalFields, treatments, controls, geneticImprovements, identification]
  );

  const timelineActivities = useMemo(() => buildUserTimelineActivities(records), [records]);

  const filteredTimelineActivities = useMemo(
    () =>
      filterTimelineActivities(
        timelineActivities,
        searchTerm,
        selectedActivityType,
        selectedDateRange
      ),
    [timelineActivities, searchTerm, selectedActivityType, selectedDateRange]
  );

  const stats = useMemo(
    () => computeUserHistoryStats(timelineActivities, records),
    [timelineActivities, records]
  );

  return { records, filteredTimelineActivities, stats };
}
