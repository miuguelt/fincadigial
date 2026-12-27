import { getAnimalLabel } from "@/entities/animal/lib/animalHelpers";
import { InfoField } from "./HistoryBadges";
import { formatHistoryDate } from "./helpers";
import type {
  AnimalHistorySubject,
  ControlHistoryRow,
  DiseaseHistoryRow,
  FieldHistoryRow,
  HistoryPreviewType,
  PreviewRowData,
  TreatmentHistoryRow,
} from "./types";

interface HistoryPreviewContentProps {
  animal: AnimalHistorySubject;
  previewType: HistoryPreviewType;
  previewData: PreviewRowData;
}

function getTreatmentStatusVariant(status?: string) {
  const s = status?.toLowerCase() ?? "";
  if (s.includes("complet")) return "success";
  if (s.includes("activ") || s.includes("progress")) return "default";
  return "secondary";
}

function getDiseaseStatusVariant(status?: string) {
  const s = status?.toLowerCase() ?? "";
  if (s.includes("curado") || s.includes("recovered")) return "success";
  if (s.includes("activ")) return "destructive";
  return "secondary";
}

function getDiseaseSeverityVariant(severity?: string) {
  const s = severity?.toLowerCase() ?? "";
  if (s.includes("grave") || s.includes("sever")) return "destructive";
  if (s.includes("moderado")) return "default";
  return "secondary";
}

function getControlStatusVariant(status?: string) {
  const s = status?.toLowerCase() ?? "";
  if (s.includes("excelente") || s.includes("bueno")) return "success";
  if (s.includes("regular")) return "default";
  if (s.includes("malo") || s.includes("grave")) return "destructive";
  return "secondary";
}

function TreatmentPreview({ row }: { row: TreatmentHistoryRow }) {
  return (
    <>
      <InfoField label="Fecha" value={row.date ? formatHistoryDate(row.date) : "—"} />
      <InfoField label="Tipo" value={row.type} badge badgeVariant="default" />
      <InfoField
        label="Estado"
        value={row.status}
        badge
        badgeVariant={getTreatmentStatusVariant(row.status)}
      />
      <InfoField label="Veterinario" value={row.veterinarian} />
      <InfoField label="Descripción" value={row.description} fullWidth />
      <InfoField label="Dosis" value={row.dose} />
      <InfoField label="Frecuencia" value={row.frequency} />
      {row.plan && <InfoField label="Plan de tratamiento" value={row.plan} fullWidth />}
      {row.follow_up_date && (
        <InfoField
          label="Próximo seguimiento"
          value={formatHistoryDate(row.follow_up_date)}
        />
      )}
      {row.treatment_type && (
        <InfoField label="Tipo de tratamiento" value={row.treatment_type} />
      )}
      {row.cost !== "" && <InfoField label="Costo" value={row.cost} />}
      {row.notes && <InfoField label="Notas" value={row.notes} fullWidth />}
      {row.type === "Vacunación" && <VaccinationExtraFields row={row} />}
    </>
  );
}

function VaccinationExtraFields({ row }: { row: TreatmentHistoryRow }) {
  return (
    <>
      {row.vaccine_name && <InfoField label="Vacuna" value={row.vaccine_name} />}
      {row.batch_number && <InfoField label="Lote" value={row.batch_number} />}
      {row.expiry_date && (
        <InfoField label="Vence" value={formatHistoryDate(row.expiry_date)} />
      )}
      {row.administration_route && (
        <InfoField label="Vía administración" value={row.administration_route} />
      )}
      {row.adverse_reactions && (
        <InfoField
          label="Reacciones adversas"
          value={row.adverse_reactions}
          fullWidth
        />
      )}
      {row.next_vaccination_date && (
        <InfoField
          label="Siguiente vacunación"
          value={formatHistoryDate(row.next_vaccination_date)}
        />
      )}
      {row.next_due_date && (
        <InfoField
          label="Próximo vencimiento"
          value={formatHistoryDate(row.next_due_date)}
        />
      )}
      {row.dose_volume !== undefined && row.dose_volume !== "" && (
        <InfoField label="Volumen dosis" value={row.dose_volume} />
      )}
      {row.administered_by && (
        <InfoField label="Aplicado por" value={row.administered_by} />
      )}
    </>
  );
}

function FieldPreview({ row }: { row: FieldHistoryRow }) {
  return (
    <>
      <InfoField label="Campo" value={row.field} />
      <InfoField
        label="Fecha de Asignación"
        value={row.assignment ? formatHistoryDate(row.assignment) : "—"}
      />
      {row.removal && (
        <InfoField label="Fecha de Retiro" value={formatHistoryDate(row.removal)} />
      )}
      <InfoField
        label="Estado"
        value={row.status || (row.removal ? "Retirado" : "Asignado")}
        badge
        badgeVariant={row.removal ? "secondary" : "success"}
      />
      {row.duration_days !== "" && (
        <InfoField label="Duración (días)" value={row.duration_days} />
      )}
      {row.notes && row.notes !== "—" && (
        <InfoField label="Notas" value={row.notes} fullWidth />
      )}
    </>
  );
}

function DiseasePreview({ row }: { row: DiseaseHistoryRow }) {
  return (
    <>
      <InfoField label="Enfermedad" value={row.disease} fullWidth />
      <InfoField
        label="Fecha de Inicio"
        value={row.start ? formatHistoryDate(row.start) : "—"}
      />
      <InfoField
        label="Estado"
        value={row.status}
        badge
        badgeVariant={getDiseaseStatusVariant(row.status)}
      />
      {row.severity && (
        <InfoField
          label="Severidad"
          value={row.severity}
          badge
          badgeVariant={getDiseaseSeverityVariant(row.severity)}
        />
      )}
      {row.treatment && (
        <InfoField label="Tratamiento" value={row.treatment} fullWidth />
      )}
      {row.notes && <InfoField label="Notas" value={row.notes} fullWidth />}
    </>
  );
}

function ControlPreview({ row }: { row: ControlHistoryRow }) {
  return (
    <>
      <InfoField label="Fecha" value={row.date ? formatHistoryDate(row.date) : "—"} />
      <InfoField
        label="Estado de Salud"
        value={row.status}
        badge
        badgeVariant={getControlStatusVariant(row.status)}
      />
      {row.weight !== "" && <InfoField label="Peso (kg)" value={row.weight} />}
      {row.temperature !== "" && (
        <InfoField label="Temperatura (°C)" value={row.temperature} />
      )}
      {row.heart_rate !== "" && (
        <InfoField label="Frecuencia Cardíaca (lpm)" value={row.heart_rate} />
      )}
      {row.respiratory_rate !== "" && (
        <InfoField
          label="Frecuencia Respiratoria (rpm)"
          value={row.respiratory_rate}
        />
      )}
      {row.height !== "" && <InfoField label="Altura" value={row.height} />}
      {row.body_condition !== "" && (
        <InfoField label="Condición Corporal" value={row.body_condition} />
      )}
      {row.veterinarian && (
        <InfoField label="Veterinario" value={row.veterinarian} />
      )}
      {row.next_control_date && (
        <InfoField
          label="Próximo Control"
          value={formatHistoryDate(row.next_control_date)}
        />
      )}
      {row.notes && <InfoField label="Notas" value={row.notes} fullWidth />}
    </>
  );
}

export function HistoryPreviewContent({
  animal,
  previewType,
  previewData,
}: HistoryPreviewContentProps) {
  return (
    <div className="space-y-6">
      <div className="text-sm text-muted-foreground font-medium border-b pb-3">
        {getAnimalLabel(animal)}
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {previewType === "treatment" && (
          <TreatmentPreview row={previewData as TreatmentHistoryRow} />
        )}
        {previewType === "field" && (
          <FieldPreview row={previewData as FieldHistoryRow} />
        )}
        {previewType === "disease" && (
          <DiseasePreview row={previewData as DiseaseHistoryRow} />
        )}
        {previewType === "control" && (
          <ControlPreview row={previewData as ControlHistoryRow} />
        )}
      </div>
    </div>
  );
}
