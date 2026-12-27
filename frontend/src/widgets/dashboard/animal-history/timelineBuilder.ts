import { getDueInfo } from "./helpers";
import {
  mapControlRow,
  mapDiseaseRow,
  mapFieldRow,
  mapLocalTreatmentRow,
  mapRemoteTreatmentRow,
  mapVaccinationRow,
  toTimestamp,
} from "./rowBuilders";
import type { HistoryRecord, RemoteHistoryData, TimelineEvent } from "./types";

interface TimelineSources {
  diseases: HistoryRecord[];
  treatments: HistoryRecord[];
  controls: HistoryRecord[];
  fields: HistoryRecord[];
  remoteHistory: RemoteHistoryData | null;
}

function appendLocalEvents(
  events: TimelineEvent[],
  sources: TimelineSources,
): void {
  sources.diseases.forEach((d) => {
    events.push({
      id: `disease-${d.id}`,
      date: d.treatment_date,
      type: "disease",
      title: `Enfermedad: ${d.disease?.name}`,
      description: `Tratamiento: ${d.treatment || "No especificado"}`,
      status: d.status,
      previewType: "disease",
      previewData: mapDiseaseRow(d, false),
    });
  });

  sources.treatments.forEach((t) => {
    events.push({
      id: `treatment-${t.id}`,
      date: t.treatment_date,
      type: "treatment",
      title: `Tratamiento: ${t.description}`,
      description: `Dosis: ${t.dosis} - Frecuencia: ${t.frequency}`,
      status: "active",
      previewType: "treatment",
      previewData: mapLocalTreatmentRow(t),
    });
  });

  sources.controls.forEach((c) => {
    const healthStatus = c.health_status || c.healt_status || "";
    events.push({
      id: `control-${c.id}`,
      date: c.checkup_date,
      type: "control",
      title: "Control de Salud",
      description: `Estado: ${healthStatus} - ${c.description}`,
      status: healthStatus,
      previewType: "control",
      previewData: mapControlRow(c, false),
    });
  });

  sources.fields.forEach((f) => {
    events.push({
      id: `movement-${f.id}`,
      date: f.assignment_date,
      type: "movement",
      title: `Asignación a ${f.field?.name}`,
      description: `Motivo: ${f.reason || f.notes || "No especificado"}`,
      status: f.removal_date ? "completed" : "active",
      previewType: "field",
      previewData: mapFieldRow(f),
    });
  });
}

function appendRemoteEvents(
  events: TimelineEvent[],
  remoteHistory: RemoteHistoryData,
): void {
  const treatments =
    remoteHistory.treatments || remoteHistory.medical_treatments || [];
  treatments.forEach((t) => {
    if (!t?.id || !t?.treatment_date) return;
    events.push({
      id: `rh-treatment-${t.id}`,
      date: t.treatment_date,
      type: "treatment",
      title: `Tratamiento: ${t.diagnosis || t.description || "Sin descripción"}`,
      description: t.notes || t.treatment_plan || "—",
      status: t.status,
      previewType: "treatment",
      previewData: mapRemoteTreatmentRow(t),
    });
  });

  (remoteHistory.vaccinations || []).forEach((v) => {
    if (!v?.id || !v?.vaccination_date) return;
    const dueRaw =
      v.next_due_date || v.next_vaccination_date || v.expiry_date || null;
    const dueInfo = getDueInfo(dueRaw);
    events.push({
      id: `rh-vaccination-${v.id}`,
      date: v.vaccination_date,
      type: "treatment",
      title: `Vacunación: ${v.vaccine?.name || v.vaccine_name || "Vacuna"}`,
      description: `Dosis: ${v.dose || v.dosage || "-"}${v.status ? " - " + v.status : ""}`,
      status: v.status,
      isVaccination: true,
      dueDate: dueRaw || undefined,
      dueStatus: dueInfo?.status,
      dueInDays: dueInfo?.days,
      dueLabel:
        dueInfo &&
        (dueInfo.status === "due_soon" || dueInfo.status === "overdue")
          ? dueInfo.label
          : undefined,
      previewType: "treatment",
      previewData: mapVaccinationRow(v),
    });
  });

  const controls = remoteHistory.controls || remoteHistory.health_checks || [];
  controls.forEach((c) => {
    if (!c?.id || !c?.control_date) return;
    events.push({
      id: `rh-control-${c.id}`,
      date: c.control_date,
      type: "control",
      title: "Health Check",
      description: `Weight: ${c.weight ?? "-"} Temp: ${c.temperature ?? "-"}`,
      status: c.health_status || c.status,
      previewType: "control",
      previewData: mapControlRow(c, true),
    });
  });

  const diseases = remoteHistory.diseases || remoteHistory.diagnoses || [];
  diseases.forEach((d) => {
    const date = d.diagnosis_date || d.treatment_date;
    if (!d?.id || !date) return;
    events.push({
      id: `rh-disease-${d.id}`,
      date,
      type: "disease",
      title: `Disease: ${d.disease?.name || d.disease_name || d.name || "Pathology"}`,
      description: d.notes || d.symptoms || "—",
      status: d.status,
      previewType: "disease",
      previewData: mapDiseaseRow(d, true),
    });
  });
}

export function buildTimelineEvents(sources: TimelineSources): TimelineEvent[] {
  const events: TimelineEvent[] = [];
  appendLocalEvents(events, sources);
  if (sources.remoteHistory) {
    appendRemoteEvents(events, sources.remoteHistory);
  }
  return events.sort((a, b) => toTimestamp(b.date) - toTimestamp(a.date));
}
