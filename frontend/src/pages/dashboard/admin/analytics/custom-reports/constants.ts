export {
  groupByOptions,
  periodOptions,
  type ReportConfig,
} from '../useCustomReports';

export interface CustomReportMetricOption {
  value: string;
  label: string;
  description: string;
}

/**
 * Incluye la métrica `inventory` que aún no existe en `useCustomReports.ts`.
 */
export const customMetricsOptions: CustomReportMetricOption[] = [
  { value: 'animals', label: 'Animales', description: 'Estadísticas de inventario de animales' },
  { value: 'health', label: 'Salud', description: 'Tratamientos, vacunaciones y enfermedades' },
  { value: 'production', label: 'Producción', description: 'Peso, GMD y productividad' },
  { value: 'fields', label: 'Potreros', description: 'Ocupación y aforo de potreros' },
  { value: 'inventory', label: 'Inventario', description: 'Lotes, existencias, vencimientos y valor' },
  { value: 'finance', label: 'Finanzas', description: 'Ingresos, Egresos y Balances' },
  { value: 'milk', label: 'Lechería', description: 'Control de ordeños y producción de leche' },
  { value: 'agriculture', label: 'Agricultura', description: 'Cosechas, cultivos e insumos' },
];

export const COLORS_STATE = ['#10B981', '#3B82F6', '#EF4444'];
export const COLORS_SEX = ['#0EA5E9', '#EC4899'];
export const COLORS_BREEDS = [
  '#6366F1',
  '#8B5CF6',
  '#EC4899',
  '#14B8A6',
  '#10B981',
  '#F59E0B',
  '#EF4444',
];

export const formatSexLabel = (value: string): string => {
  const normalized = value.replace(/_(vivos|vivas)$/, '');
  if (normalized === 'machos') return 'Machos';
  if (normalized === 'hembras') return 'Hembras';
  return normalized.charAt(0).toUpperCase() + normalized.slice(1);
};
