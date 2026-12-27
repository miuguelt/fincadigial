import {
  Activity,
  Bell,
  CalendarCheck,
  ClipboardList,
  Dna,
  Heart,
  MapPin,
  Milk,
  Pill,
  Syringe,
} from "lucide-react";
import { Badge } from "@/shared/ui/badge";
import type { ModalType } from "../AnimalActionsMenu.types";
import { formatShortDate } from "./constants";

interface ActionListItemProps {
  item: any;
  type: ModalType;
  fieldMap: Record<number, string>;
  diseaseMap: Record<number, string>;
  vaccineMap: Record<number, string>;
}

function renderIcon(type: ModalType) {
  switch (type) {
    case "genetic_improvement": return <Dna className="w-4 h-4 text-emerald-500" aria-hidden="true" />;
    case "animal_disease": return <Activity className="w-4 h-4 text-rose-500" aria-hidden="true" />;
    case "animal_field": return <MapPin className="w-4 h-4 text-amber-500" aria-hidden="true" />;
    case "vaccination": return <Syringe className="w-4 h-4 text-blue-500" aria-hidden="true" />;
    case "treatment": return <Pill className="w-4 h-4 text-purple-500" aria-hidden="true" />;
    case "control": return <ClipboardList className="w-4 h-4 text-orange-500" aria-hidden="true" />;
    case "milk_production": return <Milk className="w-4 h-4 text-cyan-500" aria-hidden="true" />;
    case "reproduction_event": return <Heart className="w-4 h-4 text-pink-500" aria-hidden="true" />;
    case "alert": return <Bell className="w-4 h-4 text-yellow-500" aria-hidden="true" />;
    case "task": return <CalendarCheck className="w-4 h-4 text-teal-500" aria-hidden="true" />;
    default: return null;
  }
}

function renderContent({ item, type, fieldMap, diseaseMap, vaccineMap }: ActionListItemProps) {
  switch (type) {
    case "genetic_improvement":
      return (
        <div>
          <span className="text-sm font-bold">{item.genetic_event_technique || "Mejora Genética"}</span>
          <Badge variant="outline" className="ml-2">{formatShortDate(item.date)}</Badge>
          {item.details && <p className="text-xs text-muted-foreground mt-1">{item.details}</p>}
        </div>
      );
    case "animal_disease":
      return (
        <div>
          <span className="text-sm font-bold">{diseaseMap[item.disease_id] || item.disease_name || `Enfermedad #${item.disease_id}`}</span>
          <Badge variant={item.status === "Activo" ? "destructive" : "default"} className="ml-2">{item.status}</Badge>
          <p className="text-xs text-muted-foreground">{formatShortDate(item.diagnosis_date)}</p>
        </div>
      );
    case "animal_field":
      return (
        <div>
          <span className="text-sm font-bold">{fieldMap[item.field_id] || item.field_name || `Potrero #${item.field_id}`}</span>
          <Badge variant={item.removal_date ? "secondary" : "default"} className="ml-2">{item.removal_date ? "Retirado" : "Activo"}</Badge>
          <p className="text-xs text-muted-foreground">{formatShortDate(item.assignment_date)}</p>
        </div>
      );
    case "vaccination":
      return (
        <div>
          <span className="text-sm font-bold">{vaccineMap[item.vaccine_id] || item.vaccine_name || `Vacuna #${item.vaccine_id}`}</span>
          <Badge variant="outline" className="ml-2">{formatShortDate(item.vaccination_date)}</Badge>
        </div>
      );
    case "treatment":
      return (
        <div>
          <span className="text-sm font-bold">{item.description || "Tratamiento"}</span>
          <Badge variant="outline" className="ml-2">{formatShortDate(item.treatment_date)}</Badge>
          {item.dosis && <p className="text-xs text-muted-foreground">{item.dosis}</p>}
        </div>
      );
    case "control":
      return (
        <div>
          <span className="text-sm font-bold">{item.health_status || "Control"}</span>
          <Badge variant="outline" className="ml-2">{formatShortDate(item.checkup_date)}</Badge>
          {item.weight && <p className="text-xs text-muted-foreground">{item.weight} kg</p>}
        </div>
      );
    case "milk_production":
      return (
        <div>
          <span className="text-sm font-bold">{item.liters ? `${item.liters}L` : "Producción"}</span>
          <Badge variant="outline" className="ml-2">{formatShortDate(item.date)}</Badge>
        </div>
      );
    case "reproduction_event":
      return (
        <div>
          <span className="text-sm font-bold">{item.event_type || "Evento"}</span>
          <Badge variant="outline" className="ml-2">{formatShortDate(item.event_date)}</Badge>
        </div>
      );
    case "alert":
      return (
        <div>
          <span className="text-sm font-bold">{item.alert_type || "Alerta"}</span>
          <Badge variant={item.severity === "critica" ? "destructive" : "secondary"} className="ml-2">{item.severity}</Badge>
        </div>
      );
    case "task":
      return (
        <div>
          <span className="text-sm font-bold">{item.task_type || "Tarea"}</span>
          <Badge
            variant={item.status === "completed" ? "default" : item.status === "overdue" ? "destructive" : "secondary"}
            className="ml-2"
          >
            {item.status}
          </Badge>
        </div>
      );
    default:
      return null;
  }
}

export function ActionListItem(props: ActionListItemProps) {
  return (
    <div className="flex gap-3">
      <div className="mt-0.5 shrink-0 bg-background shadow-sm border border-border/40 p-1.5 rounded-lg">
        {renderIcon(props.type)}
      </div>
      <div className="flex-1 min-w-0">{renderContent(props)}</div>
    </div>
  );
}
