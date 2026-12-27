import { alertService } from "@/entities/alert/api/alert.service";
import { animalDiseasesService } from "@/entities/animal-disease/api/animalDiseases.service";
import { animalFieldsService } from "@/entities/animal-field/api/animalFields.service";
import { controlService } from "@/entities/control/api/control.service";
import { diseaseService } from "@/entities/disease/api/disease.service";
import { fieldService } from "@/entities/field/api/field.service";
import { geneticImprovementsService } from "@/entities/genetic-improvement/api/geneticImprovements.service";
import { milkService } from "@/entities/milk/api/milk.service";
import { reproductionService } from "@/entities/reproduction/api/reproduction.service";
import { taskService } from "@/entities/task/api/task.service";
import { treatmentsService } from "@/entities/treatment/api/treatments.service";
import { usersService } from "@/entities/user/api/user.service";
import { vaccinationsService } from "@/entities/vaccination/api/vaccinations.service";
import { vaccinesService } from "@/entities/vaccine/api/vaccines.service";
import {
  checkTreatmentDependencies,
  clearAnimalDependencyCache,
} from "@/features/diagnostics/api/dependencyCheck.service";
import type { AnimalResponse } from "@/shared/api/generated/swaggerTypes";
import { clearServiceCaches } from "@/shared/api/service-registry";
import type { ModalType } from "../AnimalActionsMenu.types";
import {
  ACTION_METHOD_SUFFIX,
  ACTION_SERVICES,
  REQUIRED_FIELDS_BY_TYPE,
} from "./constants";

export interface OptionItem {
  value: number;
  label: string;
}

export interface ActionCatalogs {
  fieldOptions: OptionItem[];
  diseaseOptions: OptionItem[];
  vaccineOptions: OptionItem[];
  userOptions: OptionItem[];
  fieldMap: Record<number, string>;
  diseaseMap: Record<number, string>;
  vaccineMap: Record<number, string>;
  userMap: Record<number, string>;
}

function toOptions(
  response: unknown,
  getLabel: (item: any) => string,
): OptionItem[] {
  const list = (response as any)?.data || response || [];
  return (Array.isArray(list) ? list : []).map((item: any) => ({
    value: item.id,
    label: getLabel(item),
  }));
}

function toMap(options: OptionItem[]): Record<number, string> {
  const map: Record<number, string> = {};
  options.forEach((item) => {
    map[item.value] = item.label;
  });
  return map;
}

export async function fetchActionCatalogs(): Promise<ActionCatalogs> {
  const [fieldsRes, diseasesRes, vaccinesRes, usersRes] = await Promise.all([
    fieldService.getFields({ page: 1, limit: 1000 }).catch(() => ({ data: [] })),
    diseaseService.getDiseases({ page: 1, limit: 1000 }).catch(() => ({ data: [] })),
    vaccinesService.getVaccines({ page: 1, limit: 1000 }).catch(() => ({ data: [] })),
    usersService.getUsers({ page: 1, limit: 1000 }).catch(() => ({ data: [] })),
  ]);

  const fieldOptions = toOptions(fieldsRes, (f) => f.name || `Potrero #${f.id}`);
  const diseaseOptions = toOptions(diseasesRes, (d) => d.disease || d.name || `Enfermedad #${d.id}`);
  const vaccineOptions = toOptions(vaccinesRes, (v) => v.name || `Vacuna #${v.id}`);
  const userOptions = toOptions(usersRes, (u) => u.fullname || u.name || `Usuario #${u.id}`);

  return {
    fieldOptions,
    diseaseOptions,
    vaccineOptions,
    userOptions,
    fieldMap: toMap(fieldOptions),
    diseaseMap: toMap(diseaseOptions),
    vaccineMap: toMap(vaccineOptions),
    userMap: toMap(userOptions),
  };
}

export async function fetchActionListData(
  type: ModalType,
  animalId: number,
  forceRefresh = false,
): Promise<any[]> {
  const filterById = (items: any) => {
    const arr = Array.isArray(items) ? items : items?.data || items?.items || [];
    return arr.filter((item: any) => String(item.animal_id || item.animalId) === String(animalId));
  };
  const params = {
    animal_id: animalId,
    limit: 100,
    cache_bust: forceRefresh ? Date.now() : undefined,
  } as any;

  switch (type) {
    case "genetic_improvement":
      return filterById(await geneticImprovementsService.getGeneticImprovements(params));
    case "animal_disease":
      return filterById(await animalDiseasesService.getAnimalDiseases(params));
    case "animal_field":
      return filterById(await animalFieldsService.getAnimalFields(params));
    case "vaccination":
      return filterById(await vaccinationsService.getVaccinations(params));
    case "treatment":
      return filterById(await treatmentsService.getTreatments(params));
    case "control":
      return filterById(await controlService.getControls(params));
    case "milk_production":
      return filterById(await milkService.getByAnimal(animalId, params));
    case "reproduction_event":
      return filterById(await reproductionService.getEvents({ animal_id: animalId, ...params }));
    case "alert":
      return filterById(await alertService.getAlerts({ animal_id: animalId, ...params }));
    case "task":
      return filterById(await taskService.getAll(params));
    default:
      return [];
  }
}

export async function submitActionRecord(params: {
  type: ModalType;
  animal: AnimalResponse;
  formData: any;
  isEditing: boolean;
  targetId: string | number | null;
  pendingBulkItems: any[];
}): Promise<any> {
  const { type, animal, formData, isEditing, targetId, pendingBulkItems } = params;
  const dataToSend = { ...formData, animal_id: animal.id };

  if (type) {
    const required = REQUIRED_FIELDS_BY_TYPE[type] || [];
    for (const field of required) {
      if (!dataToSend[field]?.toString().trim()) {
        throw new Error("Complete los campos obligatorios.");
      }
    }
  }

  if (type === "milk_production" && !isEditing) {
    const aAny = animal as any;
    const sex = String(aAny.sex || aAny.gender || "").toLowerCase();
    if (["macho", "male", "m", "1", "01"].includes(sex)) {
      throw new Error("El ordeño solo se registra a vacas hembras.");
    }
    if (!aAny.is_lactating) {
      throw new Error(
        "Esta res no figura en estado de lactancia activa. Solo se puede registrar ordeño tras un parto y antes del secado.",
      );
    }
  }

  const svc = type ? (ACTION_SERVICES as any)[type] : null;
  if (svc) {
    if (type === "control" && !isEditing && pendingBulkItems.length > 0) {
      const allItems = [
        ...pendingBulkItems.map((item) => ({ ...item, animal_id: animal.id })),
        dataToSend,
      ];
      await controlService.createBulk(allItems);
    } else if (type === "animal_field" && !isEditing) {
      const res = await animalFieldsService.bulkTransfer({
        animal_ids: [animal.id],
        field_id: Number(dataToSend.field_id),
        date: dataToSend.assignment_date,
        notes: dataToSend.notes,
      });
      if (!res.success) {
        throw new Error(res.message || "Error al asignar o trasladar el animal de potrero");
      }
    } else {
      const suffix = type ? ACTION_METHOD_SUFFIX[type] || "" : "";
      if (isEditing) {
        await svc[`update${suffix}`]?.(targetId as any, dataToSend);
      } else {
        await svc[`create${suffix}`]?.(dataToSend);
      }
    }
  }

  if (animal?.id) clearAnimalDependencyCache(animal.id);
  if (type === "animal_field") {
    await clearServiceCaches("animal-fields", "fields", "animals");
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("animal-fields:updated"));
    }
  }
  return dataToSend;
}

export async function deleteActionRecord(
  type: ModalType,
  itemId: string | number,
  animalId: number,
): Promise<{ blockedMessage?: string }> {
  if (type === "treatment") {
    const depCheck = await checkTreatmentDependencies(itemId as number);
    if (depCheck.hasDependencies) {
      const summary =
        depCheck.dependencies?.map((d: any) => `${d.count} ${d.entity}`).join(", ") || "";
      return {
        blockedMessage: `No se puede eliminar: ${summary}. Elimínalas primero.`,
      };
    }
  }

  const svc = type ? (ACTION_SERVICES as any)[type] : null;
  switch (type) {
    case "genetic_improvement":
      await geneticImprovementsService.deleteGeneticImprovement(itemId as any);
      break;
    case "animal_disease":
      await animalDiseasesService.deleteAnimalDisease(itemId as any);
      break;
    case "animal_field":
      await animalFieldsService.deleteAnimalField(itemId as any);
      break;
    case "vaccination":
      await vaccinationsService.deleteVaccination(itemId as any);
      break;
    case "treatment":
      await treatmentsService.deleteTreatment(itemId as any);
      break;
    case "control":
      await controlService.deleteControl(itemId as any);
      break;
    case "milk_production":
      await milkService.delete(itemId as any);
      break;
    case "reproduction_event":
      await reproductionService.delete(itemId as any);
      break;
    case "alert":
      await alertService.delete(itemId as any);
      break;
    case "task":
      await taskService.delete(itemId as any);
      break;
  }

  if (animalId) clearAnimalDependencyCache(animalId);
  if (svc?.clearCache) svc.clearCache();
  return {};
}
