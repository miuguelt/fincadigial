import { Activity, Clock, MapPin, Stethoscope, Syringe } from "lucide-react";
import {
  formatHistoryDate,
  getDueBadgeClasses,
  getDueRingClasses,
  getEventTypeClasses,
  getStatusBadgeClasses,
  handleActivateKeyDown,
} from "../helpers";
import type {
  HistoryEventType,
  HistoryPreviewType,
  PreviewRowData,
  TimelineEvent,
} from "../types";

interface TimelineTabProps {
  events: TimelineEvent[];
  onOpenPreview: (type: HistoryPreviewType, data: PreviewRowData) => void;
}

function renderEventIcon(type: HistoryEventType) {
  switch (type) {
    case "disease":
      return <Stethoscope className="w-4 h-4" aria-hidden="true" />;
    case "control":
      return <Activity className="w-4 h-4" aria-hidden="true" />;
    case "movement":
      return <MapPin className="w-4 h-4" aria-hidden="true" />;
    case "treatment":
    default:
      return <Syringe className="w-4 h-4" aria-hidden="true" />;
  }
}

export function TimelineTab({ events, onOpenPreview }: TimelineTabProps) {
  if (events.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-16 gap-4 text-center">
        <div className="w-16 h-16 rounded-full bg-muted/50 flex items-center justify-center">
          <Clock className="w-8 h-8 text-muted-foreground/40" aria-hidden="true" />
        </div>
        <div>
          <p className="font-semibold text-foreground mb-1">
            Sin eventos registrados
          </p>
          <p className="text-sm text-muted-foreground">
            Aún no hay actividad en la línea de tiempo de este animal.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <ul className="space-y-3">
        {events.map((ev) => {
          const canPreview = Boolean(ev.previewType && ev.previewData);
          const triggerPreview = () => {
            if (ev.previewType && ev.previewData) {
              onOpenPreview(ev.previewType, ev.previewData);
            }
          };

          return (
            <li
              key={ev.id}
              role={canPreview ? "button" : undefined}
              tabIndex={canPreview ? 0 : undefined}
              className="flex items-start gap-3 rounded-md p-2 hover:bg-muted/50 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              onClick={triggerPreview}
              onKeyDown={
                canPreview
                  ? (event) => handleActivateKeyDown(event, triggerPreview)
                  : undefined
              }
            >
              <span
                className={`mt-1 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${getEventTypeClasses(ev.type)} ${ev.isVaccination ? getDueRingClasses(ev.dueStatus) : ""}`}
              >
                {renderEventIcon(ev.type)}
              </span>
              <div className="flex-1 rounded-md border p-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="font-medium leading-tight">{ev.title}</div>
                  <div className="text-xs text-muted-foreground whitespace-nowrap">
                    {formatHistoryDate(ev.date)}
                  </div>
                </div>
                {ev.description && (
                  <div className="text-sm text-muted-foreground mt-1">
                    {ev.description}
                  </div>
                )}
                {ev.status && (
                  <div className="mt-2">
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${getStatusBadgeClasses(ev.status)}`}
                    >
                      {ev.status}
                    </span>
                  </div>
                )}
                {ev.isVaccination &&
                  (ev.dueStatus === "due_soon" || ev.dueStatus === "overdue") && (
                    <div className="mt-2">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${getDueBadgeClasses(ev.dueStatus)}`}
                      >
                        {ev.dueLabel || "Próximo vencimiento"}
                      </span>
                    </div>
                  )}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
