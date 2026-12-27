import { animalsService } from '@/entities/animal/api/animal.service';
import { breedsService } from '@/entities/breed/api/breeds.service';
import { animalFieldsService } from '@/entities/animal-field/api/animalFields.service';
import { vaccinesService } from '@/entities/vaccine/api/vaccines.service';
import {
  formatDatedIdSample,
  formatMoreText,
  validateAndFilterDependencies,
  type DependencyCheckResult,
} from './formatters';

/**
 * Verifica dependencias de una Especie antes de eliminarla.
 */
export async function checkSpeciesDependencies(speciesId: number): Promise<DependencyCheckResult> {
  try {
    const breedsResp = await breedsService.getPaginated({
      species_id: speciesId,
      limit: 5,
      page: 1,
      fields: 'id,name',
      cache_bust: Date.now(),
    });
    const breeds = Array.isArray(breedsResp?.data) ? breedsResp.data : [];
    const breedsCount = (breedsResp as any)?.total_items || breeds.length;

    if (breedsCount > 0) {
      const breedNames = breeds.slice(0, 3).map((b: any) => b.name).filter(Boolean);
      const moreText = formatMoreText(breedsCount, 3);
      return {
        hasDependencies: true,
        message: `⚠️ No se puede eliminar esta especie porque tiene ${breedsCount} raza(s) asociada(s).`,
        detailedMessage:
          `Esta especie tiene las siguientes dependencias que deben ser eliminadas o reasignadas primero:\n\n` +
          `📋 **Razas (${breedsCount})**: ${breedNames.join(', ')}${moreText}\n\n` +
          `**Acciones sugeridas:**\n` +
          `1. Eliminar o reasignar todas las razas asociadas a otra especie\n` +
          `2. Luego podrá eliminar esta especie`,
        dependencies: [{ entity: 'Razas', count: breedsCount, samples: breedNames }],
      };
    }
    return { hasDependencies: false };
  } catch (error) {
    console.error('[checkSpeciesDependencies] Error:', error);
    return { hasDependencies: false };
  }
}

/**
 * Verifica dependencias de una Raza antes de eliminarla.
 */
export async function checkBreedDependencies(breedId: number): Promise<DependencyCheckResult> {
  try {
    console.log('[checkBreedDependencies] ========================================');
    console.log('[checkBreedDependencies] Verificando dependencias para breedId:', breedId);

    const animalsResp = await animalsService.getAnimalsPaginated({
      breed_id: breedId,
      limit: 1000,
      page: 1,
      fields: 'id,record,breed_id,breeds_id',
      cache_bust: Date.now(),
    });

    const allAnimals = Array.isArray(animalsResp?.data) ? animalsResp.data : [];

    console.log('[checkBreedDependencies] Respuesta del backend:', {
      breedId,
      totalAnimalsFromBackend: allAnimals.length,
      totalReportedByBackend: (animalsResp as any)?.total,
      firstFewAnimals: allAnimals.slice(0, 3).map((a) => ({
        id: a.id,
        breed_id: (a as any).breed_id,
        breeds_id: (a as any).breeds_id,
      })),
    });

    if (allAnimals.length > 0) {
      const allHaveWrongBreedId = allAnimals.every((a) => {
        const animalBreedId = (a as any).breed_id ?? (a as any).breeds_id;
        return animalBreedId != breedId;
      });
      if (allHaveWrongBreedId) {
        console.warn(
          '[checkBreedDependencies] ⚠️ Verificación de integridad: el backend no filtró por breed_id. Se valida en frontend y se permite eliminar solo si no existen dependencias reales.',
          {
            detalle: `El backend devolvió ${allAnimals.length} animales pero NINGUNO tiene breed_id=${breedId}`,
            motivo: 'La función verifica integridad referencial para evitar eliminar registros usados en otras tablas',
            accion: 'Corregir el filtro en /api/v1/animals para el parámetro breed_id en el backend',
          }
        );
      }
    }

    const animals = validateAndFilterDependencies(
      allAnimals,
      'breed_id',
      breedId,
      'checkBreedDependencies'
    );
    const actualCount = animals.length;

    if (actualCount > 0) {
      const animalRecords = animals
        .slice(0, 5)
        .map((a: any) => a.record || `ID ${a.id}`)
        .filter(Boolean);
      const moreText = formatMoreText(actualCount, 5);
      console.log('[checkBreedDependencies] ❌ Bloqueando eliminación:', {
        breedId,
        dependencyCount: actualCount,
        samples: animalRecords,
      });
      return {
        hasDependencies: true,
        message: `⚠️ No se puede eliminar esta raza porque tiene ${actualCount} animal(es) asociado(s).`,
        detailedMessage:
          `Esta raza tiene las siguientes dependencias que deben ser eliminadas o reasignadas primero:\n\n` +
          `🐄 **Animales (${actualCount})**: ${animalRecords.join(', ')}${moreText}\n\n` +
          `**Acciones sugeridas:**\n` +
          `1. Reasignar todos los animales a otra raza\n` +
          `2. O eliminar los animales si ya no son necesarios\n` +
          `3. Luego podrá eliminar esta raza`,
        dependencies: [{ entity: 'Animales', count: actualCount, samples: animalRecords }],
      };
    }

    console.log('[checkBreedDependencies] ✅ Sin dependencias, se puede eliminar');
    return { hasDependencies: false };
  } catch (error) {
    console.error('[checkBreedDependencies] ❌ Error al verificar dependencias:', error);
    return { hasDependencies: false };
  }
}

/**
 * Verifica dependencias de un Potrero antes de eliminarlo.
 */
export async function checkFieldDependencies(fieldId: number): Promise<DependencyCheckResult> {
  try {
    const assignmentsResp = await animalFieldsService.getPaginated({
      field_id: fieldId,
      limit: 5,
      page: 1,
      fields: 'id,animal_id,assignment_date',
      cache_bust: Date.now(),
    });
    const assignments = Array.isArray(assignmentsResp?.data) ? assignmentsResp.data : [];
    const assignmentsCount = (assignmentsResp as any)?.total || assignments.length;

    if (assignmentsCount > 0) {
      const assignmentDetails = await Promise.all(
        assignments.slice(0, 3).map(async (a: any) => {
          try {
            const animal = await animalsService.getAnimalById(a.animal_id);
            const date = a.assignment_date
              ? new Date(a.assignment_date).toLocaleDateString('es-CO')
              : 'Sin fecha';
            return `${animal?.record || `Animal ID ${a.animal_id}`} (${date})`;
          } catch {
            return `Animal ID ${a.animal_id}`;
          }
        })
      );
      const moreText = formatMoreText(assignmentsCount, 3);
      return {
        hasDependencies: true,
        message: `⚠️ No se puede eliminar este potrero porque tiene ${assignmentsCount} asignación(es) de animales.`,
        detailedMessage:
          `Este potrero tiene las siguientes dependencias que deben ser eliminadas o reasignadas primero:\n\n` +
          `🐄 **Asignaciones de Animales (${assignmentsCount})**: ${assignmentDetails.join(', ')}${moreText}\n\n` +
          `**Acciones sugeridas:**\n` +
          `1. Reasignar todos los animales a otro potrero\n` +
          `2. O eliminar las asignaciones si ya no son válidas\n` +
          `3. Luego podrá eliminar este potrero`,
        dependencies: [
          { entity: 'Asignaciones de Animales', count: assignmentsCount, samples: assignmentDetails },
        ],
      };
    }

    return { hasDependencies: false };
  } catch (error) {
    console.error('[checkFieldDependencies] Error:', error);
    return { hasDependencies: false };
  }
}

/**
 * Verifica dependencias de un Tipo de Alimento antes de eliminarlo.
 */
export async function checkFoodTypeDependencies(foodTypeId: number): Promise<DependencyCheckResult> {
  try {
    const controlService = await import('@/entities/control/api/control.service').then(
      (m) => m.controlService
    );
    const controlsResp = await controlService.getPaginated({
      food_type_id: foodTypeId,
      limit: 5,
      page: 1,
      fields: 'id,control_date',
    });
    const controls = Array.isArray(controlsResp?.data) ? controlsResp.data : [];
    const controlsCount = (controlsResp as any)?.total || controls.length;

    if (controlsCount > 0) {
      const controlDetails = controls
        .slice(0, 3)
        .map((c: any) => formatDatedIdSample(c, 'control_date'));
      const moreText = formatMoreText(controlsCount, 3);
      return {
        hasDependencies: true,
        message: `⚠️ No se puede eliminar este tipo de alimento porque tiene ${controlsCount} control(es) asociado(s).`,
        detailedMessage:
          `Este tipo de alimento tiene las siguientes dependencias que deben ser eliminadas o reasignadas primero:\n\n` +
          `📊 **Controles (${controlsCount})**: ${controlDetails.join(', ')}${moreText}\n\n` +
          `**Acciones sugeridas:**\n` +
          `1. Reasignar todos los controles a otro tipo de alimento\n` +
          `2. O eliminar los controles si ya no son necesarios\n` +
          `3. Luego podrá eliminar este tipo de alimento`,
        dependencies: [{ entity: 'Controles', count: controlsCount, samples: controlDetails }],
      };
    }

    return { hasDependencies: false };
  } catch (error) {
    console.error('[checkFoodTypeDependencies] Error:', error);
    return { hasDependencies: false };
  }
}

/**
 * Verifica dependencias de una Ruta de Administración antes de eliminarla.
 */
export async function checkRouteAdministrationDependencies(
  routeId: number
): Promise<DependencyCheckResult> {
  try {
    const vaccinesResp = await vaccinesService.getPaginated({
      route_administration_id: routeId,
      limit: 5,
      page: 1,
      fields: 'id,name',
      cache_bust: Date.now(),
    });
    const vaccines = Array.isArray(vaccinesResp?.data) ? vaccinesResp.data : [];
    const vaccinesCount = (vaccinesResp as any)?.total || vaccines.length;

    if (vaccinesCount > 0) {
      const vaccineNames = vaccines.slice(0, 3).map((v: any) => v.name || `ID ${v.id}`);
      const moreText = formatMoreText(vaccinesCount, 3);
      return {
        hasDependencies: true,
        message: `⚠️ No se puede eliminar esta ruta de administración porque ${vaccinesCount} vacuna(s) la utiliza(n).`,
        detailedMessage:
          `Esta ruta de administración tiene las siguientes dependencias que deben ser eliminadas o reasignadas primero:\n\n` +
          `💉 **Vacunas (${vaccinesCount})**: ${vaccineNames.join(', ')}${moreText}\n\n` +
          `**Acciones sugeridas:**\n` +
          `1. Reasignar todas las vacunas a otra ruta de administración\n` +
          `2. O eliminar las vacunas si ya no son necesarias\n` +
          `3. Luego podrá eliminar esta ruta de administración`,
        dependencies: [{ entity: 'Vacunas', count: vaccinesCount, samples: vaccineNames }],
      };
    }

    return { hasDependencies: false };
  } catch (error) {
    console.error('[checkRouteAdministrationDependencies] Error:', error);
    return { hasDependencies: false };
  }
}
