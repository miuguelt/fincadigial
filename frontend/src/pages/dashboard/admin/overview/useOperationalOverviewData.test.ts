import { describe, expect, it } from 'vitest';
import {
  buildMilkChartData,
  buildPastureChartData,
  buildWeightGdpData,
  formatShortDateEsCO,
} from './useOperationalOverviewData';

describe('useOperationalOverviewData helpers', () => {
  describe('formatShortDateEsCO', () => {
    it('formatea fechas ISO en formato corto es-CO y maneja entradas vacías', () => {
      expect(formatShortDateEsCO('')).toBe('Sin fecha');
      const formatted = formatShortDateEsCO('2026-05-14');
      expect(formatted).toContain('14');
    });
  });

  describe('buildMilkChartData', () => {
    it('normaliza puntos diarios, total y promedio cuando hay datos reales', () => {
      const result = buildMilkChartData({
        data: {
          total_liters: 345.67,
          avg_daily_liters: 115.22,
          daily_breakdown: [
            { date: '2026-05-10', total_liters: 110.45, record_count: 8, animal_count: 6 },
            { date: '2026-05-11', total_liters: 120.0, record_count: 9, animal_count: 7 },
          ],
        },
      });

      expect(result.points).toHaveLength(2);
      expect(result.points[0]).toMatchObject({ date: '2026-05-10', liters: 110.5, records: 8, animals: 6 });
      expect(result.totalLiters).toBe(345.7);
      expect(result.avgDailyLiters).toBe(115.2);
    });

    it('retorna estructura vacía ante respuesta nula o inválida', () => {
      expect(buildMilkChartData(null)).toEqual({ points: [], totalLiters: 0, avgDailyLiters: 0 });
      expect(buildMilkChartData(undefined)).toEqual({ points: [], totalLiters: 0, avgDailyLiters: 0 });
    });
  });

  describe('buildPastureChartData', () => {
    it('ordena potreros por cantidad de animales y calcula ocupación', () => {
      const result = buildPastureChartData({
        data: [
          { id: 1, name: 'Potrero Norte', animal_count: 12, capacity: '20', state: 'Ocupado' },
          { id: 2, name: 'Potrero La Esperanza Alta', animal_count: 25, capacity_num: 30, state: 'Ocupado' },
          { id: 3, name: 'Potrero Sur', animal_count: 0, capacity: '15', state: 'Disponible' },
        ],
      });

      expect(result).toHaveLength(3);
      expect(result[0].id).toBe(2);
      expect(result[0].name).toBe('Potrero La E…');
      expect(result[0].occupancyPct).toBe(83);
      expect(result[1]).toMatchObject({ id: 1, animals: 12, capacity: 20, occupancyPct: 60 });
    });

    it('retorna arreglo vacío cuando no hay potreros', () => {
      expect(buildPastureChartData({ data: [] })).toEqual([]);
      expect(buildPastureChartData(null)).toEqual([]);
    });
  });

  describe('buildWeightGdpData', () => {
    it('extrae tendencias de peso, GDP promedio y utilización de potreros', () => {
      const result = buildWeightGdpData({
        field_metrics: {
          total_fields: 8,
          occupied_fields: 5,
          assigned_animals: 64,
          total_capacity: 100,
          utilization_percent: 64.25,
          animals_per_field: 12.8,
        },
        financial_metrics: { month: '2026-05', monthly_expenses: 0 },
        productivity_metrics: {
          total_animals_analyzed: 18,
          average_daily_gain_kg: 0.6423,
          best_daily_gain_kg: 1.125,
          worst_daily_gain_kg: 0.15,
          period_analyzed: 'Últimos 30 días',
        },
        weight_trends: [
          { period: 'Sem 1', avg_weight: 310.24 },
          { period: 'Sem 2', avg_weight: 318.88 },
        ],
      });

      expect(result.weightTrends).toEqual([
        { period: 'Sem 1', avgWeight: 310.2 },
        { period: 'Sem 2', avgWeight: 318.9 },
      ]);
      expect(result.gdpSummary).toEqual({
        averageDailyGainKg: 0.642,
        bestDailyGainKg: 1.125,
        animalsAnalyzed: 18,
        periodLabel: 'Últimos 30 días',
      });
      expect(result.fieldUtilizationPct).toBe(64.3);
      expect(result.totalFields).toBe(8);
      expect(result.occupiedFields).toBe(5);
    });

    it('mantiene valores nulos cuando no hay animales analizados', () => {
      const result = buildWeightGdpData(null);
      expect(result.weightTrends).toEqual([]);
      expect(result.gdpSummary.averageDailyGainKg).toBeNull();
      expect(result.fieldUtilizationPct).toBeNull();
    });
  });
});
