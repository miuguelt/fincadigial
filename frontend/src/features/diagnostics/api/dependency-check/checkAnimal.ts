import { animalsService } from '@/entities/animal/api/animal.service';
import { treatmentsService } from '@/entities/treatment/api/treatments.service';
import { vaccinationsService } from '@/entities/vaccination/api/vaccinations.service';
import { animalDiseasesService } from '@/entities/animal-disease/api/animalDiseases.service';
import { animalFieldsService } from '@/entities/animal-field/api/animalFields.service';
import { geneticImprovementsService } from '@/entities/genetic-improvement/api/geneticImprovements.service';
import { dependencyCache } from './cache';
import {
  filterActiveItems,
  formatDatedIdSample,
  formatMoreText,
  type DependencyCheckResult,
} from './formatters';

/**
 * Verifica dependencias de un Animal antes de eliminarlo.
 */
export async function checkAnimalDependencies(
  animalId: number
): Promise<DependencyCheckResult> {
  console.log(`[checkAnimalDependencies] Verificando dependencias para animal ID: ${animalId}`);

  // Caché de lectura deshabilitada para evitar falsos positivos con registros recién eliminados.
  dependencyCache.clearEntity('animal', animalId);

  try {
    const animal = await animalsService.getAnimalById(animalId);
    if (animal?.created_at) {
      const diffMinutes = (Date.now() - new Date(animal.created_at).getTime()) / (1000 * 60);
      if (diffMinutes < 5) {
        console.log(
          `[checkAnimalDependencies] Animal recién creado detectado (ID: ${animalId}), omitiendo verificación de dependencias`
        );
        const result: DependencyCheckResult = { hasDependencies: false };
        dependencyCache.set('animal', animalId, result);
        return result;
      }
    }
  } catch (error) {
    console.error('[checkAnimalDependencies] Error verificando si es recién creado:', error);
  }

  try {
    const dependencies: NonNullable<DependencyCheckResult['dependencies']> = [];
    let totalDeps = 0;
    const detailParts: string[] = [];
    const ts = Date.now();

    const [
      childrenResp,
      offspringResp,
      treatmentsResp,
      vaccinationsResp,
      diseasesResp,
      fieldsResp,
      improvementsResp,
    ] = await Promise.all([
      animalsService.getAnimalsPaginated({ father_id: animalId, limit: 3, page: 1, fields: 'id,record', cache_bust: ts }),
      animalsService.getAnimalsPaginated({ mother_id: animalId, limit: 3, page: 1, fields: 'id,record', cache_bust: ts }),
      treatmentsService.getPaginated({ animal_id: animalId, limit: 3, page: 1, fields: 'id,treatment_date', cache_bust: ts }),
      vaccinationsService.getPaginated({ animal_id: animalId, limit: 3, page: 1, fields: 'id,vaccination_date', cache_bust: ts }),
      animalDiseasesService.getPaginated({ animal_id: animalId, limit: 3, page: 1, fields: 'id,diagnosis_date', cache_bust: ts }),
      animalFieldsService.getPaginated({ animal_id: animalId, limit: 3, page: 1, fields: 'id,assignment_date', cache_bust: ts }),
      geneticImprovementsService.getPaginated({ animal_id: animalId, limit: 3, page: 1, fields: 'id,improvement_date', cache_bust: ts }),
    ]);

    const recordSections: Array<{
      raw: unknown;
      filterLabel: string;
      entity: string;
      emoji: string;
      formatSample: (item: any) => string;
    }> = [
      {
        raw: childrenResp?.data,
        filterLabel: 'Hijos (Padre)',
        entity: 'Hijos (como padre)',
        emoji: '👨‍👦',
        formatSample: (a) => a.record || `ID ${a.id}`,
      },
      {
        raw: offspringResp?.data,
        filterLabel: 'Hijos (Madre)',
        entity: 'Hijos (como madre)',
        emoji: '👩‍👦',
        formatSample: (a) => a.record || `ID ${a.id}`,
      },
      {
        raw: treatmentsResp?.data,
        filterLabel: 'Tratamientos',
        entity: 'Tratamientos',
        emoji: '💉',
        formatSample: (t) => formatDatedIdSample(t, 'treatment_date'),
      },
      {
        raw: vaccinationsResp?.data,
        filterLabel: 'Vacunaciones',
        entity: 'Vacunaciones',
        emoji: '💊',
        formatSample: (v) => formatDatedIdSample(v, 'vaccination_date'),
      },
      {
        raw: diseasesResp?.data,
        filterLabel: 'Enfermedades',
        entity: 'Enfermedades',
        emoji: '🏥',
        formatSample: (d) => formatDatedIdSample(d, 'diagnosis_date'),
      },
      {
        raw: fieldsResp?.data,
        filterLabel: 'Campos',
        entity: 'Asignaciones a Potreros',
        emoji: '🌾',
        formatSample: (f) => formatDatedIdSample(f, 'assignment_date'),
      },
      {
        raw: improvementsResp?.data,
        filterLabel: 'Mejoras G.',
        entity: 'Mejoras Genéticas',
        emoji: '🧬',
        formatSample: (i) => formatDatedIdSample(i, 'improvement_date'),
      },
    ];

    for (const section of recordSections) {
      const active = filterActiveItems(
        Array.isArray(section.raw) ? section.raw : [],
        section.filterLabel
      );
      if (active.length === 0) continue;
      const samples = active.slice(0, 3).map(section.formatSample);
      const moreText = formatMoreText(active.length, 3);
      dependencies.push({ entity: section.entity, count: active.length, samples });
      detailParts.push(`${section.emoji} **${section.entity} (${active.length})**: ${samples.join(', ')}${moreText}`);
      totalDeps += active.length;
    }

    const result: DependencyCheckResult = {
      hasDependencies: totalDeps > 0,
      ...(totalDeps > 0 && {
        message: `⚠️ No se puede eliminar este animal porque tiene ${totalDeps} dependencia(s).`,
        detailedMessage:
          `Este animal tiene las siguientes dependencias que deben ser eliminadas primero:\n\n` +
          detailParts.join('\n\n') +
          `\n\n**Acciones sugeridas:**\n` +
          `1. Eliminar o reasignar todas las dependencias listadas\n` +
          `2. Luego podrá eliminar este animal`,
        dependencies,
      }),
    };

    dependencyCache.set('animal', animalId, result);
    console.log(`[checkAnimalDependencies] Verificación completada para animal ID: ${animalId}`, {
      hasDependencies: result.hasDependencies,
      totalDependencies: totalDeps,
      cached: true,
    });
    return result;
  } catch (error) {
    console.error('[checkAnimalDependencies] ❌ Error en verificación optimizada:', error);
    return { hasDependencies: false };
  }
}
