import type React from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  HeartPulse,
} from 'lucide-react';

export type DeliveryType = 'Eutocico' | 'Asistido' | 'Distocico' | 'Cesarea';
export type VitalityType = 'Vigoroso' | 'Normal' | 'Débil';
export type SexType = 'Hembra' | 'Macho';

export interface CalfItem {
  id: number;
  is_alive: boolean;
  sex: SexType;
  record: string;
  birth_weight: string;
  vitality: VitalityType;
  colostrum_intake: boolean;
  navel_disinfected: boolean;
}

export interface AssistedCalvingFormProps {
  motherId?: number;
  onComplete?: () => void;
  onCancel?: () => void;
}

export type ShowToastFn = (
  message: string,
  type?: 'success' | 'error' | 'warning' | 'info',
) => void;

export const COMMON_COMPLICATIONS = [
  'Sin complicaciones',
  'Retención placentaria',
  'Hipocalcemia / Vaca caída',
  'Distocia severa',
  'Prolapso uterino',
  'Laceración de canal',
];

export const DELIVERY_OPTIONS: Array<{
  id: DeliveryType;
  label: string;
  description: string;
  badge: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    id: 'Eutocico',
    label: 'Normal / Eutócico',
    description: 'Sin asistencia física',
    badge:
      'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20',
    icon: CheckCircle2,
  },
  {
    id: 'Asistido',
    label: 'Asistencia Leve',
    description: 'Guía manual de extremidades',
    badge:
      'bg-blue-500/10 text-blue-700 dark:text-blue-400 border-blue-500/20',
    icon: HeartPulse,
  },
  {
    id: 'Distocico',
    label: 'Distócico / Tracción',
    description: 'Uso de lazos o extractor',
    badge:
      'bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20',
    icon: AlertTriangle,
  },
  {
    id: 'Cesarea',
    label: 'Cesárea Quirúrgica',
    description: 'Intervención de emergencia',
    badge:
      'bg-purple-500/10 text-purple-700 dark:text-purple-400 border-purple-500/20',
    icon: Activity,
  },
];

export const createInitialCalf = (
  id: number,
  sex: SexType,
  birthWeight: string,
): CalfItem => ({
  id,
  is_alive: true,
  sex,
  record: '',
  birth_weight: birthWeight,
  vitality: 'Vigoroso',
  colostrum_intake: true,
  navel_disinfected: true,
});
