import { getTodayColombia } from '@/shared/utils/dateUtils';
import type { FinanceFormData } from '@/widgets/registro-operativo/types';

export type RecordType =
  | 'all'
  | 'milking'
  | 'transfer'
  | 'disease'
  | 'treatment'
  | 'finance';

export type ActivityKind = 'milking' | 'transfer' | 'disease' | 'treatment';

export interface UnifiedRecord {
  id: string;
  type: ActivityKind;
  date: string;
  animalId: number;
  animalLabel: string;
  entityId?: number;
  entityLabel?: string;
  details: string;
  notes?: string;
  raw: any;
}

export interface GanaderiaStats {
  milkTotal: number;
  activeDiseases: number;
  transfersCount: number;
  treatmentsCount: number;
}

export interface MilkFormState {
  animalId: string;
  liters: string;
  session: string;
  date: string;
  notes: string;
}

export interface TransferFormState {
  animalId: string;
  fieldId: string;
  date: string;
}

export interface DiseaseFormState {
  animalId: string;
  diseaseId: string;
  status: string;
  date: string;
  notes: string;
}

export interface TreatmentFormState {
  animalId: string;
  medicationId: string;
  dose: string;
  date: string;
  description: string;
}

export type ShowToastFn = (
  message: string,
  type?: 'success' | 'error' | 'warning' | 'info',
) => void;

export const createInitialMilkForm = (): MilkFormState => ({
  animalId: '',
  liters: '',
  session: 'Mañana',
  date: getTodayColombia(),
  notes: '',
});

export const createInitialTransferForm = (): TransferFormState => ({
  animalId: '',
  fieldId: '',
  date: getTodayColombia(),
});

export const createInitialDiseaseForm = (): DiseaseFormState => ({
  animalId: '',
  diseaseId: '',
  status: 'Activo',
  date: getTodayColombia(),
  notes: '',
});

export const createInitialTreatmentForm = (): TreatmentFormState => ({
  animalId: '',
  medicationId: '',
  dose: '',
  date: getTodayColombia(),
  description: 'Tratamiento rápido',
});

export const createInitialFinanceForm = (): FinanceFormData => ({
  transaction_type: 'Ingreso',
  category: 'Venta de Leche',
  animalId: '',
  amount: '',
  date: getTodayColombia(),
  description: '',
});
