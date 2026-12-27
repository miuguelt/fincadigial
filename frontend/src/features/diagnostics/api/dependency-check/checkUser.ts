import { animalsService } from '@/entities/animal/api/animal.service';
import { animalDiseasesService } from '@/entities/animal-disease/api/animalDiseases.service';
import { treatmentsService } from '@/entities/treatment/api/treatments.service';
import { vaccinationsService } from '@/entities/vaccination/api/vaccinations.service';
import {
  formatDatedIdSample,
  formatMoreText,
  validateAndFilterDependencies,
  type DependencyCheckResult,
} from './formatters';

/**
 * Verifica dependencias de un Usuario antes de eliminarlo.
 */
export async function checkUserDependencies(userId: number): Promise<DependencyCheckResult> {
  try {
    const dependencies: NonNullable<DependencyCheckResult['dependencies']> = [];
    let totalDeps = 0;
    const detailParts: string[] = [];
    const ts = Date.now();

    console.log(`[checkUserDependencies] Verificando dependencias para usuario ID: ${userId}`);

    const [treatmentsResp, vaccinationsResp, diseasesResp, animalsResp] = await Promise.all([
      treatmentsService.getPaginated({ instructor_id: userId, limit: 100, page: 1, fields: 'id,treatment_date,instructor_id', cache_bust: ts }),
      vaccinationsService.getPaginated({ instructor_id: userId, limit: 100, page: 1, fields: 'id,vaccination_date,instructor_id', cache_bust: ts }),
      animalDiseasesService.getPaginated({ instructor_id: userId, limit: 100, page: 1, fields: 'id,diagnosis_date,instructor_id', cache_bust: ts }),
      animalsService.getAnimalsPaginated({ user_id: userId, limit: 100, page: 1, fields: 'id,record,user_id', cache_bust: ts }),
    ]);

    const checks: Array<{
      raw: unknown;
      filterKey: string;
      context: string;
      entity: string;
      detailTitle: string;
      formatSample: (item: any) => string;
    }> = [
      {
        raw: treatmentsResp?.data,
        filterKey: 'instructor_id',
        context: 'checkUserDependencies.treatments',
        entity: 'Tratamientos',
        detailTitle: '💉 **Tratamientos Realizados',
        formatSample: (t) => formatDatedIdSample(t, 'treatment_date'),
      },
      {
        raw: vaccinationsResp?.data,
        filterKey: 'instructor_id',
        context: 'checkUserDependencies.vaccinations',
        entity: 'Vacunaciones',
        detailTitle: '💊 **Vacunaciones Realizadas',
        formatSample: (v) => formatDatedIdSample(v, 'vaccination_date'),
      },
      {
        raw: diseasesResp?.data,
        filterKey: 'instructor_id',
        context: 'checkUserDependencies.diseases',
        entity: 'Diagnósticos',
        detailTitle: '🏥 **Diagnósticos Realizados',
        formatSample: (d) => formatDatedIdSample(d, 'diagnosis_date'),
      },
      {
        raw: animalsResp?.data,
        filterKey: 'user_id',
        context: 'checkUserDependencies.animals',
        entity: 'Animales a Cargo',
        detailTitle: '🐄 **Animales a Cargo',
        formatSample: (a) => a.record || `ID ${a.id}`,
      },
    ];

    for (const check of checks) {
      const items = validateAndFilterDependencies(
        Array.isArray(check.raw) ? check.raw : [],
        check.filterKey,
        userId,
        check.context
      );
      if (items.length === 0) continue;
      const samples = items.slice(0, 3).map(check.formatSample);
      const moreText = formatMoreText(items.length, 3);
      dependencies.push({ entity: check.entity, count: items.length, samples });
      detailParts.push(`${check.detailTitle} (${items.length})**: ${samples.join(', ')}${moreText}`);
      totalDeps += items.length;
    }

    if (totalDeps > 0) {
      return {
        hasDependencies: true,
        message: `⚠️ No se puede eliminar este usuario porque tiene ${totalDeps} registro(s) asociado(s).`,
        detailedMessage:
          `Este usuario tiene dependencias activas o históricas que impiden su eliminación directa:\n\n` +
          detailParts.join('\n\n') +
          `\n\n**Acciones sugeridas:**\n` +
          `1. **Recomendado:** Cambie el estado del usuario a **Inactivo** en lugar de eliminarlo para preservar la trazabilidad histórica.\n` +
          `2. Si es estrictamente necesario eliminar, debe reasignar todos los registros médicos y animales a otro usuario primero.\n` +
          `3. Verifique que no queden registros que vinculen a este usuario.`,
        dependencies,
      };
    }

    return { hasDependencies: false };
  } catch (error) {
    console.error('[checkUserDependencies] Error:', error);
    return { hasDependencies: false };
  }
}
