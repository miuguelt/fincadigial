import type {
  ControlHistoryRow,
  DiseaseHistoryRow,
  FieldHistoryRow,
  HistoryRecord,
  RemoteHistoryData,
  TreatmentHistoryRow,
} from "./types";

const MS_PER_DAY = 1000 * 60 * 60 * 24;

export function toTimestamp(value?: string | number): number {
  return new Date(value || 0).getTime();
}

export function mapLocalTreatmentRow(t: HistoryRecord): TreatmentHistoryRow {
  return {
    date: t.treatment_date,
    type: "Tratamiento",
    description: t.description || "Tratamiento",
    dose: t.dosis || t.dose || "",
    frequency: t.frequency || "",
    status: t.status || "",
    veterinarian: t.veterinarian || "",
    cost: t.cost ?? "",
    notes: t.notes || "",
    plan: t.treatment_plan || "",
    follow_up_date: t.follow_up_date,
    treatment_type: t.treatment_type || "",
  };
}

export function mapRemoteTreatmentRow(t: HistoryRecord): TreatmentHistoryRow {
  return {
    date: t.treatment_date,
    type: "Tratamiento",
    description: t.diagnosis || t.description || "Tratamiento",
    dose: t.dose || t.dosage || "",
    frequency: t.frequency || t.interval || "",
    status: t.status || "",
    veterinarian: t.veterinarian || "",
    cost: t.cost ?? "",
    notes: t.notes || "",
    plan: t.treatment_plan || "",
    follow_up_date: t.follow_up_date,
    treatment_type: t.treatment_type || "",
  };
}

export function mapVaccinationRow(v: HistoryRecord): TreatmentHistoryRow {
  return {
    date: v.vaccination_date,
    type: "Vacunación",
    description: v.vaccine?.name || v.vaccine_name || "Vacunación",
    dose: v.dose || v.dosage || "",
    frequency: v.frequency || "",
    status: v.status || "",
    veterinarian: v.veterinarian || "",
    cost: "",
    notes: v.notes || "",
    plan: "",
    follow_up_date: v.next_vaccination_date || v.next_due_date,
    vaccine_name: v.vaccine?.name || v.vaccine_name,
    batch_number: v.batch_number || "",
    expiry_date: v.expiry_date || "",
    administration_route: v.administration_route || "",
    adverse_reactions: v.adverse_reactions || "",
    next_vaccination_date: v.next_vaccination_date || "",
    next_due_date: v.next_due_date || "",
    dose_volume: v.dose_volume || "",
    administered_by: v.administered_by || "",
  };
}

export function mapFieldRow(f: HistoryRecord): FieldHistoryRow {
  const assignment = f.assignment_date;
  const removal = f.removal_date;
  const endRef = removal ? new Date(removal) : new Date();
  const startRef = assignment ? new Date(assignment) : null;
  const durationDays = startRef
    ? Math.max(0, Math.ceil((endRef.getTime() - startRef.getTime()) / MS_PER_DAY))
    : "";

  return {
    field: f.field?.name || "Campo",
    assignment,
    removal,
    notes: f.reason || f.notes || "—",
    is_active: Boolean(f.is_active) && !removal,
    status: removal ? "Retirado" : "Asignado",
    duration_days: durationDays,
  };
}

export function mapDiseaseRow(
  d: HistoryRecord,
  isRemote: boolean,
): DiseaseHistoryRow {
  if (!isRemote) {
    return {
      disease: d.disease?.name || "Enfermedad",
      start: d.treatment_date,
      treatment: d.treatment || "",
      status: d.status || "",
      severity: d.severity || "",
      notes: d.notes || "",
    };
  }
  return {
    disease: d.disease?.name || d.disease_name || d.name || "Enfermedad",
    start: d.diagnosis_date || d.treatment_date,
    treatment: d.treatment || d.treatment_plan || "",
    status: d.status || "",
    severity: d.severity || "",
    notes: d.notes || d.symptoms || "",
  };
}

export function mapControlRow(
  c: HistoryRecord,
  isRemote: boolean,
): ControlHistoryRow {
  return {
    date: isRemote ? c.control_date : c.checkup_date,
    status: isRemote
      ? c.health_status || c.status || ""
      : c.healt_status || c.health_status || "",
    weight: c.weight ?? "",
    temperature: c.temperature ?? "",
    heart_rate: c.heart_rate ?? "",
    respiratory_rate: c.respiratory_rate ?? "",
    height: c.height ?? "",
    body_condition: c.body_condition ?? "",
    veterinarian: c.veterinarian || "",
    next_control_date: c.next_control_date || "",
    notes: isRemote
      ? c.notes || c.description || ""
      : c.description || c.observations || "",
  };
}

export function buildTreatmentRows(
  localTreatments: HistoryRecord[],
  remoteHistory: RemoteHistoryData | null,
): TreatmentHistoryRow[] {
  const remoteTreatments =
    remoteHistory?.treatments || remoteHistory?.medical_treatments || [];
  const remoteVaccinations = remoteHistory?.vaccinations || [];

  return [
    ...localTreatments.map(mapLocalTreatmentRow),
    ...remoteTreatments.map(mapRemoteTreatmentRow),
    ...remoteVaccinations.map(mapVaccinationRow),
  ]
    .filter((row) => Boolean(row.date))
    .sort((a, b) => toTimestamp(b.date) - toTimestamp(a.date));
}

export function buildFieldRows(localFields: HistoryRecord[]): FieldHistoryRow[] {
  return localFields
    .map(mapFieldRow)
    .sort(
      (a, b) =>
        toTimestamp(b.assignment || b.removal) -
        toTimestamp(a.assignment || a.removal),
    );
}

export function buildDiseaseRows(
  localDiseases: HistoryRecord[],
  remoteHistory: RemoteHistoryData | null,
): DiseaseHistoryRow[] {
  const remoteDiseases = [
    ...(remoteHistory?.diseases || []),
    ...(remoteHistory?.diagnoses || []),
  ];

  return [
    ...localDiseases.map((d) => mapDiseaseRow(d, false)),
    ...remoteDiseases.map((d) => mapDiseaseRow(d, true)),
  ]
    .filter((row) => Boolean(row.start || row.disease))
    .sort((a, b) => toTimestamp(b.start) - toTimestamp(a.start));
}

export function buildControlRows(
  localControls: HistoryRecord[],
  remoteHistory: RemoteHistoryData | null,
): ControlHistoryRow[] {
  const remoteControls =
    remoteHistory?.controls || remoteHistory?.health_checks || [];

  return [
    ...localControls.map((c) => mapControlRow(c, false)),
    ...remoteControls.map((c) => mapControlRow(c, true)),
  ]
    .filter((row) => Boolean(row.date))
    .sort((a, b) => toTimestamp(b.date) - toTimestamp(a.date));
}
