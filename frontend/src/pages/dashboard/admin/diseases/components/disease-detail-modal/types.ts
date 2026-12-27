import type { DiseaseResponse } from '@/shared/api/generated/swaggerTypes';

export interface DiseaseDetailModalContentProps {
  disease: DiseaseResponse & { [key: string]: any };
  onNavigateToItem?: (item: any) => void;
}

export type DiseaseTab = 'stats' | 'animals' | 'prevention';

export interface DiseaseTimelinePoint {
  period: string;
  label: string;
  casos: number;
}

export interface DiseasePieSlice {
  name: string;
  value: number;
  color: string;
}

export interface DiseaseAnalytics {
  total: number;
  uniqueAnimals: number;
  activeTotal: number;
  active: number;
  inTreatment: number;
  observation: number;
  recovered: number;
  critical: number;
  recoveryRate: number;
  activeRate: number;
  severityLevel: 'controlado' | 'vigilancia' | 'alerta';
  timelineData: DiseaseTimelinePoint[];
  pieData: DiseasePieSlice[];
}

export const STATUS_COLORS: Record<string, string> = {
  Activo: '#ef4444',
  'En tratamiento': '#f59e0b',
  'En Tratamiento': '#f59e0b',
  Observación: '#3b82f6',
  Recuperado: '#10b981',
  Tratado: '#10b981',
  Crónico: '#8b5cf6',
  Default: '#64748b',
};

export const MONTH_NAMES = [
  'Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun',
  'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic',
];
