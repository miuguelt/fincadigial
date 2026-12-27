import { animalDiseasesService } from '@/entities/animal-disease/api/animalDiseases.service';
import { animalFieldsService } from '@/entities/animal-field/api/animalFields.service';
import { controlService } from '@/entities/control/api/control.service';
import { geneticImprovementsService } from '@/entities/genetic-improvement/api/geneticImprovements.service';
import { treatmentsService } from '@/entities/treatment/api/treatments.service';
import { vaccinationsService } from '@/entities/vaccination/api/vaccinations.service';
import {
  checkTreatmentDependencies,
  clearAnimalDependencyCache,
} from '@/features/diagnostics/api/dependencyCheck.service';
import { resolveRecordId } from '@/shared/utils/recordIdUtils';
import type { AnimalActionModalType, ShowToastFn } from './types';

interface DeleteAnimalRecordParams {
  animalId: number;
  type: AnimalActionModalType;
  recordId: string | number;
  showToast: ShowToastFn;
  removeFromState: (type: AnimalActionModalType, keepOther: (list: any[]) => any[]) => void;
}

/**
 * Ejecuta la eliminación remota (verificando dependencias en tratamientos)
 * y actualiza la colección local de la ficha.
 * Devuelve `false` si se canceló por dependencias.
 */
export async function executeDeleteAnimalRecord({
  animalId,
  type,
  recordId,
  showToast,
  removeFromState,
}: DeleteAnimalRecordParams): Promise<boolean> {
  const keepOther = (list: any[]) =>
    list.filter((item) => String(resolveRecordId(item)) !== String(recordId));

  if (type === 'vaccination') {
    removeFromState(type, keepOther);
    await vaccinationsService.deleteVaccination(recordId as any);
    await vaccinationsService.clearCache();
  } else if (type === 'treatment') {
    const depCheck = await checkTreatmentDependencies(recordId as number);
    if (depCheck.hasDependencies) {
      const depSummary =
        depCheck.dependencies?.map((d) => `${d.count} ${d.entity}`).join(', ') ||
        'registros asociados';
      showToast(
        `⚠️ No se puede eliminar este tratamiento porque tiene ${depSummary}. Elimina primero las dependencias.`,
        'error',
      );
      return false;
    }
    removeFromState(type, keepOther);
    await treatmentsService.deleteTreatment(recordId as any);
    await treatmentsService.clearCache();
  } else if (type === 'animal_disease') {
    removeFromState(type, keepOther);
    await animalDiseasesService.deleteAnimalDisease(recordId as any);
    await animalDiseasesService.clearCache();
  } else if (type === 'animal_field') {
    removeFromState(type, keepOther);
    await animalFieldsService.deleteAnimalField(recordId as any);
    await animalFieldsService.clearCache();
  } else if (type === 'control') {
    removeFromState(type, keepOther);
    await controlService.deleteControl(recordId as any);
    await controlService.clearCache();
  } else if (type === 'genetic_improvement') {
    removeFromState(type, keepOther);
    await geneticImprovementsService.deleteGeneticImprovement(recordId as any);
    await geneticImprovementsService.clearCache();
  }

  if (animalId) clearAnimalDependencyCache(animalId);
  showToast('Registro eliminado correctamente', 'success');
  return true;
}
