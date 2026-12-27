import { alertService } from "@/entities/alert/api/alert.service";
import { animalDiseasesService } from "@/entities/animal-disease/api/animalDiseases.service";
import { animalFieldsService } from "@/entities/animal-field/api/animalFields.service";
import { controlService } from "@/entities/control/api/control.service";
import { geneticImprovementsService } from "@/entities/genetic-improvement/api/geneticImprovements.service";
import { milkService } from "@/entities/milk/api/milk.service";
import { reproductionService } from "@/entities/reproduction/api/reproduction.service";
import { taskService } from "@/entities/task/api/task.service";
import { treatmentsService } from "@/entities/treatment/api/treatments.service";
import { vaccinationsService } from "@/entities/vaccination/api/vaccinations.service";
import { getTodayColombia } from "@/shared/utils/dateUtils";
import type { ModalType } from "../AnimalActionsMenu.types";

export const ACTION_SERVICES: Record<string, any> = {
  genetic_improvement: geneticImprovementsService,
  animal_disease: animalDiseasesService,
  animal_field: animalFieldsService,
  vaccination: vaccinationsService,
  treatment: treatmentsService,
  control: controlService,
  milk_production: milkService,
  reproduction_event: reproductionService,
  alert: alertService,
  task: taskService,
};

export const ACTION_TYPE_LABELS: Record<string, string> = {
  genetic_improvement: "Mejora Genética",
  animal_disease: "Enfermedad",
  animal_field: "Asignación de Potrero",
  vaccination: "Vacunación",
  treatment: "Tratamiento",
  control: "Control de Crecimiento",
  milk_production: "Producción Lechera",
  reproduction_event: "Evento Reproductivo",
  alert: "Alerta",
  task: "Tarea",
};

export const ACTION_BORDER_MAP: Record<string, string> = {
  control: "border-l-orange-500",
  vaccination: "border-l-blue-500",
  treatment: "border-l-purple-500",
  animal_disease: "border-l-rose-500",
  animal_field: "border-l-amber-500",
  genetic_improvement: "border-l-emerald-500",
  milk_production: "border-l-cyan-500",
  reproduction_event: "border-l-pink-500",
  alert: "border-l-yellow-500",
  task: "border-l-teal-500",
};

export const REQUIRED_FIELDS_BY_TYPE: Record<string, string[]> = {
  genetic_improvement: ["date", "genetic_event_technique"],
  animal_disease: ["disease_id", "diagnosis_date"],
  animal_field: ["field_id", "assignment_date"],
  vaccination: ["vaccine_id", "vaccination_date"],
  treatment: ["treatment_date", "description"],
  control: ["checkup_date", "health_status"],
  milk_production: ["date", "liters"],
  reproduction_event: ["event_date", "event_type"],
  alert: ["alert_type", "message"],
  task: ["due_date", "description"],
};

export const REPLICATE_DATE_FIELDS = [
  "checkup_date",
  "date",
  "vaccination_date",
  "treatment_date",
  "diagnosis_date",
  "assignment_date",
  "event_date",
  "due_date",
  "created_at",
];

export const ACTION_METHOD_SUFFIX: Record<string, string> = {
  genetic_improvement: "GeneticImprovement",
  animal_disease: "AnimalDisease",
  animal_field: "AnimalField",
  vaccination: "Vaccination",
  treatment: "Treatment",
  control: "Control",
};

export function formatShortDate(dateStr: string): string {
  if (!dateStr) return "-";
  try {
    const [year, month, day] = dateStr.split("T")[0].split("-");
    return `${day}/${month}/${year}`;
  } catch {
    return dateStr;
  }
}

export function getDefaultFormData(
  type: ModalType,
  animalId: number,
  currentUserId?: number,
): Record<string, any> | null {
  if (!type) return null;
  const today = getTodayColombia();
  const base = { animal_id: animalId };
  const defaults: Record<string, any> = {
    genetic_improvement: { ...base, date: today, genetic_event_technique: "", details: "", results: "" },
    animal_disease: { ...base, disease_id: undefined, instructor_id: currentUserId, diagnosis_date: today, status: "Activo", notes: "" },
    animal_field: { ...base, field_id: undefined, assignment_date: today, removal_date: undefined, notes: "" },
    vaccination: { ...base, vaccine_id: undefined, vaccination_date: today, instructor_id: currentUserId, apprentice_id: undefined },
    treatment: { ...base, treatment_date: today, description: "", dosis: "", frequency: "", observations: "" },
    control: { ...base, checkup_date: today, weight: undefined, height: undefined, temperature: undefined, health_status: "Sano", description: "" },
    milk_production: { ...base, date: today, liters: undefined, milking_session: "AM", fat_percentage: undefined, protein_percentage: undefined, notes: "" },
    reproduction_event: { ...base, event_date: today, event_type: "insemination", technique: "", sire_id: undefined, notes: "" },
    alert: { ...base, alert_type: "manual", severity: "media", message: "", created_at: today },
    task: { ...base, task_type: "general", due_date: today, description: "", assigned_to: currentUserId, status: "pending" },
  };
  return defaults[type] || null;
}
