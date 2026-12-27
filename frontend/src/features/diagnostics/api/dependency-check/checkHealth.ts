import { animalsService } from '@/entities/animal/api/animal.service';
import { animalDiseasesService } from '@/entities/animal-disease/api/animalDiseases.service';
import { treatmentMedicationService } from '@/entities/treatment-medication/api/treatmentMedication.service';
import { treatmentVaccinesService } from '@/entities/treatment-vaccine/api/treatmentVaccines.service';
import { vaccinationsService } from '@/entities/vaccination/api/vaccinations.service';
import { vaccinesService } from '@/entities/vaccine/api/vaccines.service';
import {
  formatDatedIdSample,
  formatMoreText,
  type DependencyCheckResult,
} from './formatters';

/**
 * Verifica dependencias de una Enfermedad antes de eliminarla.
 */
export async function checkDiseaseDependencies(diseaseId: number): Promise<DependencyCheckResult> {
  try {
    const diagnosesResp = await animalDiseasesService.getPaginated({
      disease_id: diseaseId,
      limit: 5,
      page: 1,
      fields: 'id,animal_id,diagnosis_date',
      cache_bust: Date.now(),
    });
    const diagnoses = Array.isArray(diagnosesResp?.data) ? diagnosesResp.data : [];
    const diagnosesCount = (diagnosesResp as any)?.total || diagnoses.length;

    let diagnosisDetails: string[] = [];
    let diagnosisMoreText = '';
    if (diagnosesCount > 0) {
      diagnosisDetails = await Promise.all(
        diagnoses.slice(0, 3).map(async (d: any) => {
          try {
            const animal = await animalsService.getAnimalById(d.animal_id);
            const date = d.diagnosis_date
              ? new Date(d.diagnosis_date).toLocaleDateString('es-CO')
              : 'Sin fecha';
            return `${animal?.record || `Animal ID ${d.animal_id}`} (${date})`;
          } catch {
            return `Diagnóstico ID ${d.id}`;
          }
        })
      );
      diagnosisMoreText = formatMoreText(diagnosesCount, 3);
    }

    const vaccinesResp = await vaccinesService.getPaginated({
      target_disease_id: diseaseId,
      limit: 5,
      page: 1,
      fields: 'id,name',
      cache_bust: Date.now(),
    });
    const vaccines = Array.isArray(vaccinesResp?.data) ? vaccinesResp.data : [];
    const vaccinesCount = (vaccinesResp as any)?.total || vaccines.length;

    if (vaccinesCount > 0) {
      const vaccineDetails = vaccines.slice(0, 3).map((v: any) => `${v.name || 'Vacuna'} (ID ${v.id})`);
      const vaccineMoreText = formatMoreText(vaccinesCount, 3);
      return {
        hasDependencies: true,
        message: `⚠️ No se puede eliminar esta enfermedad porque es el objetivo de ${vaccinesCount} vacuna(s).`,
        detailedMessage:
          `Esta enfermedad tiene las siguientes dependencias que deben ser eliminadas o reasignadas primero:\n\n` +
          `💉 **Vacunas Objetivo (${vaccinesCount})**: ${vaccineDetails.join(', ')}${vaccineMoreText}\n\n` +
          `((También verifique Diagnósticos: ${diagnosesCount > 0 ? diagnosesCount : '0'}))\n\n` +
          `**Acciones sugeridas:**\n` +
          `1. Reasignar o eliminar las vacunas que apuntan a esta enfermedad\n` +
          `2. Eliminar los diagnósticos si existen\n` +
          `3. Luego podrá eliminar esta enfermedad`,
        dependencies: [
          { entity: 'Vacunas Objetivo', count: vaccinesCount, samples: vaccineDetails },
          ...(diagnosesCount > 0
            ? [{ entity: 'Diagnósticos', count: diagnosesCount, samples: diagnosisDetails }]
            : []),
        ],
      };
    }

    if (diagnosesCount > 0) {
      return {
        hasDependencies: true,
        message: `⚠️ No se puede eliminar esta enfermedad porque tiene ${diagnosesCount} diagnóstico(s) asociado(s).`,
        detailedMessage:
          `Esta enfermedad tiene las siguientes dependencias que deben ser eliminadas o reasignadas primero:\n\n` +
          `🏥 **Diagnósticos (${diagnosesCount})**: ${diagnosisDetails.join(', ')}${diagnosisMoreText}\n\n` +
          `**Acciones sugeridas:**\n` +
          `1. Reasignar todos los diagnósticos a otra enfermedad\n` +
          `2. O eliminar los diagnósticos si ya no son relevantes\n` +
          `3. Luego podrá eliminar esta enfermedad`,
        dependencies: [{ entity: 'Diagnósticos', count: diagnosesCount, samples: diagnosisDetails }],
      };
    }

    return { hasDependencies: false };
  } catch (error) {
    console.error('[checkDiseaseDependencies] Error:', error);
    return { hasDependencies: false };
  }
}

/**
 * Verifica dependencias de un Medicamento antes de eliminarlo.
 */
export async function checkMedicationDependencies(
  medicationId: number
): Promise<DependencyCheckResult> {
  try {
    const treatmentMedsResp = await treatmentMedicationService.getPaginated({
      medication_id: medicationId,
      limit: 5,
      page: 1,
      fields: 'id,treatment_id',
      cache_bust: Date.now(),
    });
    const treatmentMeds = Array.isArray(treatmentMedsResp?.data) ? treatmentMedsResp.data : [];
    const treatmentMedsCount = (treatmentMedsResp as any)?.total || treatmentMeds.length;

    if (treatmentMedsCount > 0) {
      const treatmentDetails = treatmentMeds
        .slice(0, 3)
        .map((tm: any) => `Tratamiento ID ${tm.treatment_id}`);
      const moreText = formatMoreText(treatmentMedsCount, 3);
      return {
        hasDependencies: true,
        message: `⚠️ No se puede eliminar este medicamento porque está asociado a ${treatmentMedsCount} tratamiento(s).`,
        detailedMessage:
          `Este medicamento tiene las siguientes dependencias que deben ser eliminadas o reasignadas primero:\n\n` +
          `💉 **Tratamientos (${treatmentMedsCount})**: ${treatmentDetails.join(', ')}${moreText}\n\n` +
          `**Acciones sugeridas:**\n` +
          `1. Reasignar los tratamientos a otro medicamento\n` +
          `2. O eliminar las asociaciones si ya no son necesarias\n` +
          `3. Luego podrá eliminar este medicamento`,
        dependencies: [{ entity: 'Tratamientos', count: treatmentMedsCount, samples: treatmentDetails }],
      };
    }

    return { hasDependencies: false };
  } catch (error) {
    console.error('[checkMedicationDependencies] Error:', error);
    return { hasDependencies: false };
  }
}

/**
 * Verifica dependencias de una Vacuna antes de eliminarla.
 */
export async function checkVaccineDependencies(vaccineId: number): Promise<DependencyCheckResult> {
  try {
    const dependencies: NonNullable<DependencyCheckResult['dependencies']> = [];
    let totalDeps = 0;
    const detailParts: string[] = [];

    const vaccinationsResp = await vaccinationsService.getPaginated({
      vaccine_id: vaccineId,
      limit: 5,
      page: 1,
      fields: 'id,animal_id,vaccination_date',
      cache_bust: Date.now(),
    });
    const vaccinations = Array.isArray(vaccinationsResp?.data) ? vaccinationsResp.data : [];
    const vaccinationsCount = (vaccinationsResp as any)?.total || vaccinations.length;

    if (vaccinationsCount > 0) {
      const vaccinationDetails = vaccinations
        .slice(0, 3)
        .map((v: any) => formatDatedIdSample(v, 'vaccination_date'));
      const moreText = formatMoreText(vaccinationsCount, 3);
      dependencies.push({ entity: 'Vacunaciones', count: vaccinationsCount, samples: vaccinationDetails });
      detailParts.push(`💊 **Vacunaciones (${vaccinationsCount})**: ${vaccinationDetails.join(', ')}${moreText}`);
      totalDeps += vaccinationsCount;
    }

    const treatmentVacsResp = await treatmentVaccinesService.getPaginated({
      vaccine_id: vaccineId,
      limit: 5,
      page: 1,
      fields: 'id,treatment_id',
    });
    const treatmentVacs = Array.isArray(treatmentVacsResp?.data) ? treatmentVacsResp.data : [];
    const treatmentVacsCount = (treatmentVacsResp as any)?.total || treatmentVacs.length;

    if (treatmentVacsCount > 0) {
      const treatmentDetails = treatmentVacs
        .slice(0, 3)
        .map((tv: any) => `Tratamiento ID ${tv.treatment_id}`);
      const moreText = formatMoreText(treatmentVacsCount, 3);
      dependencies.push({ entity: 'Tratamientos', count: treatmentVacsCount, samples: treatmentDetails });
      detailParts.push(`💉 **Tratamientos (${treatmentVacsCount})**: ${treatmentDetails.join(', ')}${moreText}`);
      totalDeps += treatmentVacsCount;
    }

    if (totalDeps > 0) {
      return {
        hasDependencies: true,
        message: `⚠️ No se puede eliminar esta vacuna porque tiene ${totalDeps} registro(s) relacionado(s).`,
        detailedMessage:
          `Esta vacuna tiene las siguientes dependencias que deben ser eliminadas o reasignadas primero:\n\n` +
          detailParts.join('\n\n') +
          `\n\n**Acciones sugeridas:**\n` +
          `1. Reasignar todas las vacunaciones y tratamientos a otra vacuna\n` +
          `2. O eliminar los registros si ya no son necesarios\n` +
          `3. Luego podrá eliminar esta vacuna`,
        dependencies,
      };
    }

    return { hasDependencies: false };
  } catch (error) {
    console.error('[checkVaccineDependencies] Error:', error);
    return { hasDependencies: false };
  }
}

/**
 * Verifica dependencias de un Tratamiento antes de eliminarlo.
 */
export async function checkTreatmentDependencies(
  treatmentId: number
): Promise<DependencyCheckResult> {
  try {
    const dependencies: NonNullable<DependencyCheckResult['dependencies']> = [];
    let totalDeps = 0;
    const detailParts: string[] = [];

    const treatmentMedsResp = await treatmentMedicationService.getPaginated({
      treatment_id: treatmentId,
      limit: 5,
      page: 1,
      fields: 'id,medication_id',
      cache_bust: Date.now(),
    });
    const treatmentMeds = Array.isArray(treatmentMedsResp?.data) ? treatmentMedsResp.data : [];
    const treatmentMedsCount = (treatmentMedsResp as any)?.total || treatmentMeds.length;

    if (treatmentMedsCount > 0) {
      const medDetails = treatmentMeds
        .slice(0, 3)
        .map((tm: any) => `Medicamento ID ${tm.medication_id}`);
      const moreText = formatMoreText(treatmentMedsCount, 3);
      dependencies.push({ entity: 'Medicamentos Aplicados', count: treatmentMedsCount, samples: medDetails });
      detailParts.push(`💊 **Medicamentos Aplicados (${treatmentMedsCount})**: ${medDetails.join(', ')}${moreText}`);
      totalDeps += treatmentMedsCount;
    }

    const treatmentVacsResp = await treatmentVaccinesService.getPaginated({
      treatment_id: treatmentId,
      limit: 5,
      page: 1,
      fields: 'id,vaccine_id',
      cache_bust: Date.now(),
    });
    const treatmentVacs = Array.isArray(treatmentVacsResp?.data) ? treatmentVacsResp.data : [];
    const treatmentVacsCount = (treatmentVacsResp as any)?.total || treatmentVacs.length;

    if (treatmentVacsCount > 0) {
      const vacDetails = treatmentVacs.slice(0, 3).map((tv: any) => `Vacuna ID ${tv.vaccine_id}`);
      const moreText = formatMoreText(treatmentVacsCount, 3);
      dependencies.push({ entity: 'Vacunas Aplicadas', count: treatmentVacsCount, samples: vacDetails });
      detailParts.push(`💉 **Vacunas Aplicadas (${treatmentVacsCount})**: ${vacDetails.join(', ')}${moreText}`);
      totalDeps += treatmentVacsCount;
    }

    if (totalDeps > 0) {
      return {
        hasDependencies: true,
        message: `⚠️ No se puede eliminar este tratamiento porque tiene ${totalDeps} aplicación(es) asociada(s).`,
        detailedMessage:
          `Este tratamiento tiene las siguientes dependencias que deben ser eliminadas primero:\n\n` +
          detailParts.join('\n\n') +
          `\n\n**Acciones sugeridas:**\n` +
          `1. Eliminar todas las aplicaciones de medicamentos y vacunas asociadas\n` +
          `2. Luego podrá eliminar este tratamiento`,
        dependencies,
      };
    }

    return { hasDependencies: false };
  } catch (error) {
    console.error('[checkTreatmentDependencies] Error:', error);
    return { hasDependencies: false };
  }
}
