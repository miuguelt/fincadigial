import type { FieldResponse } from '@/shared/api/generated/swaggerTypes';

export type FieldItem = FieldResponse & { [k: string]: any };

export type FieldFormInput = {
  name: string;
  ubication: string;
  area: string;
  capacity: string;
  state: 'Disponible' | 'Ocupado' | 'Mantenimiento' | 'Restringido' | string;
  handlings: string;
  gauges: string;
  food_type_id?: number;
  rest_days?: string;
  grazing_days?: string;
};

export interface FoodTypeOption {
  value: number;
  label: string;
}

export interface OccupancyPalette {
  light: string;
  bar: string;
  track: string;
  text: string;
  badge: string;
  glow: string;
  ring: string;
  label: string;
}

export interface FieldCapacityInfo {
  actual: number;
  manualCapacity: number;
  estimatedCapacity: number;
  effectiveCapacity: number | null;
  hasCapacity: boolean;
  isEstimated: boolean;
  pct: number;
  barWidth: number;
}
