export type HistoryEventType = "disease" | "treatment" | "control" | "movement";
export type HistoryPreviewType = "treatment" | "field" | "disease" | "control";
export type DueStatus = "due_soon" | "overdue" | "ok";

export interface DueInfo {
  status: DueStatus;
  days: number;
  label: string;
}

export interface HistoryRecord {
  [key: string]: any;
}

export interface AnimalHistorySubject {
  idAnimal: number;
  record: string;
  name?: string;
  breed?: {
    name: string;
    species?: {
      name: string;
    };
  };
  birth_date?: string;
  sex?: string;
  status?: string;
}

export interface AnimalHistoryModalProps {
  animal: AnimalHistorySubject;
  onClose: () => void;
  refreshTrigger?: number;
}

export interface TreatmentHistoryRow {
  date: string;
  type: string;
  description: string;
  dose: string;
  frequency: string;
  status: string;
  veterinarian: string;
  cost: string | number;
  notes: string;
  plan: string;
  follow_up_date?: string;
  treatment_type?: string;
  vaccine_name?: string;
  batch_number?: string;
  expiry_date?: string;
  administration_route?: string;
  adverse_reactions?: string;
  next_vaccination_date?: string;
  next_due_date?: string;
  dose_volume?: string | number;
  administered_by?: string;
}

export interface FieldHistoryRow {
  field: string;
  assignment?: string;
  removal?: string;
  notes: string;
  is_active: boolean;
  status: string;
  duration_days: number | "";
}

export interface DiseaseHistoryRow {
  disease: string;
  start?: string;
  treatment: string;
  status: string;
  severity: string;
  notes: string;
}

export interface ControlHistoryRow {
  date: string;
  status: string;
  weight: string | number;
  temperature: string | number;
  heart_rate: string | number;
  respiratory_rate: string | number;
  height: string | number;
  body_condition: string | number;
  veterinarian: string;
  next_control_date: string;
  notes: string;
}

export interface ReproductiveTimelineEvent {
  type: string;
  icon?: string;
  title?: string;
  date?: string;
  subtitle?: string;
}

export interface RemoteHistoryData {
  treatments?: HistoryRecord[];
  medical_treatments?: HistoryRecord[];
  vaccinations?: HistoryRecord[];
  controls?: HistoryRecord[];
  health_checks?: HistoryRecord[];
  diseases?: HistoryRecord[];
  diagnoses?: HistoryRecord[];
  timeline?: ReproductiveTimelineEvent[];
}

export type PreviewRowData =
  | TreatmentHistoryRow
  | FieldHistoryRow
  | DiseaseHistoryRow
  | ControlHistoryRow;

export interface TimelineEvent {
  id: string;
  date: string;
  type: HistoryEventType;
  title: string;
  description: string;
  status?: string;
  previewType?: HistoryPreviewType;
  previewData?: PreviewRowData;
  isVaccination?: boolean;
  dueDate?: string;
  dueStatus?: DueStatus;
  dueInDays?: number;
  dueLabel?: string;
}
