/**
 * Servicio centralizado para verificar dependencias antes de eliminar registros.
 * Respeta la integridad referencial y proporciona mensajes detallados al usuario.
 *
 * IMPORTANTE: Este servicio compensa casos donde el backend no filtra correctamente
 * las relaciones. El frontend valida y filtra los resultados para asegurar que
 * solo se muestren dependencias reales.
 */

export { clearAnimalDependencyCache, clearDependencyCache } from './dependency-check/cache';
export type { DependencyCheckResult } from './dependencyCheck.types';
export { checkAnimalDependencies } from './dependency-check/checkAnimal';
export {
  checkBreedDependencies,
  checkFieldDependencies,
  checkFoodTypeDependencies,
  checkRouteAdministrationDependencies,
  checkSpeciesDependencies,
} from './dependency-check/checkCatalogs';
export {
  checkDiseaseDependencies,
  checkMedicationDependencies,
  checkTreatmentDependencies,
  checkVaccineDependencies,
} from './dependency-check/checkHealth';
export { checkUserDependencies } from './dependency-check/checkUser';

import { checkAnimalDependencies } from './dependency-check/checkAnimal';
import {
  checkBreedDependencies,
  checkFieldDependencies,
  checkFoodTypeDependencies,
  checkRouteAdministrationDependencies,
  checkSpeciesDependencies,
} from './dependency-check/checkCatalogs';
import {
  checkDiseaseDependencies,
  checkMedicationDependencies,
  checkTreatmentDependencies,
  checkVaccineDependencies,
} from './dependency-check/checkHealth';
import { checkUserDependencies } from './dependency-check/checkUser';
import type { DependencyCheckResult } from './dependencyCheck.types';

/**
 * Verifica dependencias según el tipo de entidad (alias en inglés y español).
 */
export async function checkDependencies(
  entityType: string,
  entityId: number
): Promise<DependencyCheckResult> {
  const normalizedType = entityType.toLowerCase();

  switch (normalizedType) {
    case 'species':
    case 'especie':
    case 'especies':
      return checkSpeciesDependencies(entityId);

    case 'breed':
    case 'breeds':
    case 'raza':
    case 'razas':
      return checkBreedDependencies(entityId);

    case 'animal':
    case 'animals':
    case 'animales':
      return checkAnimalDependencies(entityId);

    case 'field':
    case 'fields':
    case 'potrero':
    case 'potreros':
      return checkFieldDependencies(entityId);

    case 'disease':
    case 'diseases':
    case 'enfermedad':
    case 'enfermedades':
      return checkDiseaseDependencies(entityId);

    case 'medication':
    case 'medications':
    case 'medicamento':
    case 'medicamentos':
      return checkMedicationDependencies(entityId);

    case 'vaccine':
    case 'vaccines':
    case 'vacuna':
    case 'vacunas':
      return checkVaccineDependencies(entityId);

    case 'foodtype':
    case 'foodtypes':
    case 'food_type':
    case 'food_types':
    case 'tipoalimento':
    case 'tiposalimento':
      return checkFoodTypeDependencies(entityId);

    case 'treatment':
    case 'treatments':
    case 'tratamiento':
    case 'tratamientos':
      return checkTreatmentDependencies(entityId);

    case 'routeadministration':
    case 'route_administration':
    case 'ruta':
    case 'rutaadministracion':
      return checkRouteAdministrationDependencies(entityId);

    case 'user':
    case 'users':
    case 'usuario':
    case 'usuarios':
      return checkUserDependencies(entityId);

    default:
      return { hasDependencies: false };
  }
}
