import type { ReproductiveTimelineEvent } from "../types";

interface ReproductiveTabProps {
  events: ReproductiveTimelineEvent[];
}

export function ReproductiveTab({ events }: ReproductiveTabProps) {
  if (events.length === 0) {
    return (
      <div className="text-center py-12 text-muted-foreground">
        <p className="text-4xl mb-2" aria-hidden="true">
          🐄
        </p>
        <p>No hay eventos reproductivos registrados para este animal.</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {events.map((event, idx) => (
        <div
          key={`repro-${idx}`}
          className="flex items-start gap-3 p-3 rounded-xl border border-purple-200 bg-purple-50 dark:bg-purple-950/20"
        >
          <span className="text-2xl" aria-hidden="true">
            {event.icon}
          </span>
          <div className="flex-1">
            <div className="flex items-center justify-between">
              <p className="font-semibold text-sm text-text-primary">
                {event.title}
              </p>
              <span className="text-xs text-text-secondary">{event.date}</span>
            </div>
            <p className="text-xs text-text-secondary mt-0.5">
              {event.subtitle}
            </p>
          </div>
        </div>
      ))}
    </div>
  );
}
