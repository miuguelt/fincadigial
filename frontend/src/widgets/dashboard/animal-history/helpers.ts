import { differenceInCalendarDays, format } from "date-fns";
import { es } from "date-fns/locale";
import { getStatusBadgeClass } from "@/shared/utils/badgeStyles";
import type {
  DueInfo,
  DueStatus,
  HistoryEventType,
  HistoryPreviewType,
  HistoryRecord,
} from "./types";

export const PREVIEW_TYPE_LABELS: Record<HistoryPreviewType, string> = {
  treatment: "Tratamiento",
  field: "Movimiento de Campo",
  disease: "Enfermedad",
  control: "Control de Salud",
};

export function belongsToAnimal(item: HistoryRecord, animalId: number): boolean {
  const ids = [
    item?.animal_id,
    item?.animals?.id,
    item?.animal?.id,
    item?.animal?.idAnimal,
    item?.animals?.idAnimal,
  ].filter((value) => value !== undefined && value !== null);
  return ids.some((id) => Number(id) === Number(animalId));
}

export function formatHistoryDate(dateString: string): string {
  try {
    return format(new Date(dateString), "PPP", { locale: es });
  } catch {
    return dateString;
  }
}

export function getAnimalAge(birthDate?: string): string | null {
  if (!birthDate) return null;
  try {
    const birth = new Date(birthDate);
    const now = new Date();
    const months =
      (now.getFullYear() - birth.getFullYear()) * 12 +
      (now.getMonth() - birth.getMonth());
    if (Number.isNaN(months)) return null;
    if (months < 24) return `${months} meses`;
    return `${Math.floor(months / 12)} años`;
  } catch {
    return null;
  }
}

export function getDueInfo(dueRaw?: string | null): DueInfo | null {
  if (!dueRaw) return null;
  try {
    const days = differenceInCalendarDays(new Date(dueRaw), new Date());
    if (Number.isNaN(days)) return null;
    if (days < 0) {
      const overdueDays = Math.abs(days);
      return {
        status: "overdue",
        days: overdueDays,
        label: `Vencido hace ${overdueDays} días`,
      };
    }
    if (days === 0) return { status: "due_soon", days, label: "Vence hoy" };
    if (days <= 14) {
      return { status: "due_soon", days, label: `Vence en ${days} días` };
    }
    return { status: "ok", days, label: `Vence en ${days} días` };
  } catch {
    return null;
  }
}

export function getEventTypeClasses(type: HistoryEventType): string {
  switch (type) {
    case "disease":
      return getStatusBadgeClass("danger");
    case "control":
      return getStatusBadgeClass("success");
    case "movement":
      return getStatusBadgeClass("warning");
    case "treatment":
    default:
      return getStatusBadgeClass("info");
  }
}

export function getStatusBadgeClasses(status?: string): string {
  if (!status) return getStatusBadgeClass("neutral");
  const normalized = String(status).toLowerCase();
  if (
    ["activo", "active", "pendiente", "in-progress"].some((k) =>
      normalized.includes(k),
    )
  ) {
    return getStatusBadgeClass("warning");
  }
  if (
    ["complet", "resuelto", "recovered", "ok", "normal"].some((k) =>
      normalized.includes(k),
    )
  ) {
    return getStatusBadgeClass("success");
  }
  if (["grave", "crit", "bad", "malo"].some((k) => normalized.includes(k))) {
    return getStatusBadgeClass("danger");
  }
  return getStatusBadgeClass("neutral");
}

export function getDueBadgeClasses(dueStatus: "due_soon" | "overdue"): string {
  return dueStatus === "overdue"
    ? getStatusBadgeClass("danger")
    : getStatusBadgeClass("warning");
}

export function getDueRingClasses(dueStatus?: DueStatus): string {
  if (dueStatus === "overdue") return "ring-2 ring-danger-400";
  if (dueStatus === "due_soon") return "ring-2 ring-warning-400";
  return "";
}

export function isActiveStatus(status?: string): boolean {
  const normalized = status?.toLowerCase() ?? "";
  return normalized.includes("activ") || normalized.includes("pendiente");
}

export function isResolvedDiseaseStatus(status?: string): boolean {
  const normalized = status?.toLowerCase() ?? "";
  return (
    normalized.includes("curado") ||
    normalized.includes("recovered") ||
    normalized.includes("resuelto")
  );
}

export function handleActivateKeyDown(
  event: React.KeyboardEvent,
  onActivate: () => void,
): void {
  if (event.key === "Enter" || event.key === " ") {
    event.preventDefault();
    onActivate();
  }
}
