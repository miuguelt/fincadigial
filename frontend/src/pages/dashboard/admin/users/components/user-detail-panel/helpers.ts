import {
  AlertTriangle,
  Edit3,
  FileText,
  Heart,
  PlusCircle,
  Syringe,
  Trash2,
} from "lucide-react";

export type UserDetailTabId = "performance" | "history" | "fincas" | "contact";
export type HistoryFilterId = "all" | "controls" | "treatments" | "others";

export const USER_DETAIL_TABS: ReadonlyArray<{
  id: UserDetailTabId;
  label: string;
  desc: string;
}> = [
  { id: "performance", label: "📊 Actividad", desc: "Resumen y gráficos" },
  { id: "history", label: "🧾 Historial", desc: "Trazabilidad del usuario" },
  { id: "fincas", label: "🐄 Fincas y Fotos", desc: "Predios y Galería" },
  { id: "contact", label: "📞 Contacto", desc: "Información Personal" },
];

export const HISTORY_FILTER_PILLS: ReadonlyArray<{
  id: HistoryFilterId;
  label: string;
}> = [
  { id: "all", label: "Todos" },
  { id: "controls", label: "🩺 Controles" },
  { id: "treatments", label: "💉 Vacunas/Iny." },
  { id: "others", label: "📝 Otros" },
];

export const localFormatDateTime = (dateStr?: string | null): string => {
  if (!dateStr) return "-";
  try {
    const date = new Date(dateStr);
    return date.toLocaleString("es-CO", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    });
  } catch {
    return dateStr;
  }
};

export const getActivityStyle = (activity: {
  action?: string;
  entity?: string;
  severity?: string;
}) => {
  const action = String(activity.action || "").toLowerCase();
  const entity = String(activity.entity || "").toLowerCase();
  const severity = String(activity.severity || "").toLowerCase();

  let Icon = FileText;
  let bgColor = "bg-blue-500/10 text-blue-600 border-blue-500/20";

  if (entity === "control") {
    Icon = Heart;
    bgColor = "bg-emerald-500/10 text-emerald-600 border-emerald-500/20";
  } else if (
    [
      "vaccinations",
      "treatments",
      "vaccination",
      "treatment",
      "medication",
      "injection",
    ].includes(entity)
  ) {
    Icon = Syringe;
    bgColor = "bg-indigo-500/10 text-indigo-600 border-indigo-500/20";
  } else if (
    action.includes("create") ||
    action.includes("crear") ||
    action.includes("add") ||
    action.includes("agregar")
  ) {
    Icon = PlusCircle;
    bgColor = "bg-emerald-500/10 text-emerald-600 border-emerald-500/20";
  } else if (
    action.includes("update") ||
    action.includes("editar") ||
    action.includes("actualizar") ||
    action.includes("edit")
  ) {
    Icon = Edit3;
    bgColor = "bg-amber-500/10 text-amber-600 border-amber-500/20";
  } else if (
    action.includes("delete") ||
    action.includes("eliminar") ||
    action.includes("remove")
  ) {
    Icon = Trash2;
    bgColor = "bg-rose-500/10 text-rose-600 border-rose-500/20";
  } else if (
    severity === "high" ||
    severity === "critical" ||
    severity === "warning"
  ) {
    Icon = AlertTriangle;
    bgColor = "bg-red-500/10 text-red-600 border-red-500/20";
  }

  return { Icon, bgColor };
};
