import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/features/auth/model/useAuth';
import { analyticsService } from '@/features/reporting/api/analytics.service';
import { milkService } from '@/entities/milk/api/milk.service';
import { fieldService } from '@/entities/field/api/field.service';
import type { FieldResponse, ProductionStatistics } from '@/shared/api/generated/swaggerTypes';

export interface MilkDailyPoint {
  date: string;
  label: string;
  liters: number;
  records: number;
  animals: number;
}

export interface PastureOccupancyPoint {
  id: number;
  name: string;
  animals: number;
  capacity: number;
  occupancyPct: number;
}

export interface WeightTrendPoint {
  period: string;
  avgWeight: number;
}

export interface GdpSummary {
  averageDailyGainKg: number | null;
  bestDailyGainKg: number | null;
  animalsAnalyzed: number;
  periodLabel: string | null;
}

export interface OperationalOverviewData {
  milkPoints: MilkDailyPoint[];
  milkTotalLiters: number;
  milkAvgDailyLiters: number;
  pasturePoints: PastureOccupancyPoint[];
  totalFields: number;
  occupiedFields: number;
  fieldUtilizationPct: number | null;
  weightTrends: WeightTrendPoint[];
  gdpSummary: GdpSummary;
  isLoading: boolean;
}

const MAX_PASTURE_BARS = 6;

/**
 * Formatea una fecha YYYY-MM-DD o ISO en etiqueta corta legible en es-CO.
 */
export function formatShortDateEsCO(rawDate: string): string {
  if (!rawDate) return 'Sin fecha';
  const parts = rawDate.split('T')[0].split('-');
  if (parts.length === 3) {
    const year = Number(parts[0]);
    const month = Number(parts[1]) - 1;
    const day = Number(parts[2]);
    const localDate = new Date(year, month, day);
    if (!Number.isNaN(localDate.getTime())) {
      return localDate.toLocaleDateString('es-CO', { day: 'numeric', month: 'short' });
    }
  }
  const parsed = new Date(rawDate);
  if (!Number.isNaN(parsed.getTime())) {
    return parsed.toLocaleDateString('es-CO', { day: 'numeric', month: 'short' });
  }
  return rawDate;
}

/**
 * Normaliza la respuesta semanal de producción de leche para Recharts.
 */
export function buildMilkChartData(rawSummary: unknown): {
  points: MilkDailyPoint[];
  totalLiters: number;
  avgDailyLiters: number;
} {
  const summary = (rawSummary as any)?.data ?? rawSummary;
  if (!summary || typeof summary !== 'object') {
    return { points: [], totalLiters: 0, avgDailyLiters: 0 };
  }

  const breakdown = Array.isArray(summary.daily_breakdown) ? summary.daily_breakdown : [];
  const points: MilkDailyPoint[] = breakdown
    .filter((item: any) => item && typeof item.date === 'string')
    .map((item: any) => ({
      date: item.date,
      label: formatShortDateEsCO(item.date),
      liters: Number.isFinite(Number(item.total_liters)) ? Math.round(Number(item.total_liters) * 10) / 10 : 0,
      records: Number(item.record_count ?? 0) || 0,
      animals: Number(item.animal_count ?? 0) || 0,
    }));

  const sumFromPoints = points.reduce((acc, p) => acc + p.liters, 0);
  const totalLiters = Number.isFinite(Number(summary.total_liters))
    ? Math.round(Number(summary.total_liters) * 10) / 10
    : Math.round(sumFromPoints * 10) / 10;

  const avgDailyLiters = Number.isFinite(Number(summary.avg_daily_liters))
    ? Math.round(Number(summary.avg_daily_liters) * 10) / 10
    : points.length > 0
      ? Math.round((sumFromPoints / points.length) * 10) / 10
      : 0;

  return { points, totalLiters, avgDailyLiters };
}

/**
 * Normaliza la lista de potreros reales para el gráfico de ocupación/rotación.
 */
export function buildPastureChartData(rawFields: unknown): PastureOccupancyPoint[] {
  const list = Array.isArray(rawFields)
    ? rawFields
    : Array.isArray((rawFields as any)?.data)
      ? (rawFields as any).data
      : Array.isArray((rawFields as any)?.items)
        ? (rawFields as any).items
        : [];

  return (list as FieldResponse[])
    .filter((f) => f && typeof f.name === 'string')
    .map((f) => {
      const animals = Math.max(0, Number((f as any).animal_count ?? (f as any).animals_count ?? 0) || 0);
      const rawCapacity = Number((f as any).capacity_num ?? f.capacity ?? 0);
      const capacity = Number.isFinite(rawCapacity) && rawCapacity > 0 ? rawCapacity : 0;
      const rawRate = Number((f as any).occupancy_rate);
      const occupancyPct =
        Number.isFinite(rawRate) && rawRate >= 0
          ? Math.round(rawRate)
          : capacity > 0
            ? Math.round((animals / capacity) * 100)
            : 0;

      return {
        id: Number(f.id ?? 0),
        name: f.name.length > 14 ? `${f.name.slice(0, 12)}…` : f.name,
        animals,
        capacity,
        occupancyPct,
      };
    })
    .sort((a, b) => b.animals - a.animals || b.capacity - a.capacity)
    .slice(0, MAX_PASTURE_BARS);
}

/**
 * Normaliza la tendencia de peso y métricas de Ganancia Diaria de Peso (GDP).
 */
export function buildWeightGdpData(productionStats: ProductionStatistics | null | undefined): {
  weightTrends: WeightTrendPoint[];
  gdpSummary: GdpSummary;
  fieldUtilizationPct: number | null;
  totalFields: number;
  occupiedFields: number;
} {
  const trendsRaw = Array.isArray(productionStats?.weight_trends) ? productionStats.weight_trends : [];
  const weightTrends: WeightTrendPoint[] = trendsRaw
    .filter((item) => item && typeof item.period === 'string' && Number.isFinite(Number(item.avg_weight)))
    .map((item) => ({
      period: item.period,
      avgWeight: Math.round(Number(item.avg_weight) * 10) / 10,
    }));

  const prod = productionStats?.productivity_metrics;
  const avgGdp = Number(prod?.average_daily_gain_kg);
  const bestGdp = Number(prod?.best_daily_gain_kg);
  const analyzed = Number(prod?.total_animals_analyzed ?? 0) || 0;

  const gdpSummary: GdpSummary = {
    averageDailyGainKg: analyzed > 0 && Number.isFinite(avgGdp) ? Math.round(avgGdp * 1000) / 1000 : null,
    bestDailyGainKg: analyzed > 0 && Number.isFinite(bestGdp) ? Math.round(bestGdp * 1000) / 1000 : null,
    animalsAnalyzed: analyzed,
    periodLabel: prod?.period_analyzed || null,
  };

  const fm = productionStats?.field_metrics;
  const utilRaw = Number(fm?.utilization_percent);

  return {
    weightTrends,
    gdpSummary,
    fieldUtilizationPct: fm?.utilization_percent !== null && Number.isFinite(utilRaw) ? Math.round(utilRaw * 10) / 10 : null,
    totalFields: Number(fm?.total_fields ?? 0) || 0,
    occupiedFields: Number(fm?.occupied_fields ?? 0) || 0,
  };
}

/**
 * Hook que consulta las métricas operativas reales (leche, potreros y GDP/pesos)
 * desde los servicios existentes sin inventar datos.
 */
export function useOperationalOverviewData(): OperationalOverviewData {
  const { user } = useAuth();
  const fincaId = typeof user?.finca_id === 'number' && user.finca_id > 0 ? user.finca_id : null;

  const productionQuery = useQuery({
    queryKey: ['overview-production-statistics', fincaId ?? 'all'],
    queryFn: () => analyticsService.getProductionStatistics().catch(() => null),
    staleTime: 2 * 60 * 1000,
    retry: 1,
  });

  const fieldsQuery = useQuery({
    queryKey: ['overview-fields-occupancy', fincaId ?? 'all'],
    queryFn: () => fieldService.getFields({ limit: 50 }).catch(() => null),
    staleTime: 2 * 60 * 1000,
    retry: 1,
  });

  const milkQuery = useQuery({
    queryKey: ['overview-milk-weekly', fincaId],
    queryFn: () => (fincaId ? milkService.getWeeklySummary(fincaId).catch(() => null) : Promise.resolve(null)),
    enabled: fincaId !== null,
    staleTime: 2 * 60 * 1000,
    retry: 1,
  });

  const milkData = buildMilkChartData(milkQuery.data);
  const pasturePoints = buildPastureChartData(fieldsQuery.data);
  const weightData = buildWeightGdpData(productionQuery.data);

  return {
    milkPoints: milkData.points,
    milkTotalLiters: milkData.totalLiters,
    milkAvgDailyLiters: milkData.avgDailyLiters,
    pasturePoints,
    totalFields: weightData.totalFields || pasturePoints.length,
    occupiedFields: weightData.occupiedFields || pasturePoints.filter((p) => p.animals > 0).length,
    fieldUtilizationPct: weightData.fieldUtilizationPct,
    weightTrends: weightData.weightTrends,
    gdpSummary: weightData.gdpSummary,
    isLoading: productionQuery.isLoading || fieldsQuery.isLoading || (fincaId !== null && milkQuery.isLoading),
  };
}

export default useOperationalOverviewData;
