import { describe, it, expect } from 'vitest';
import {
  getExpectedWeightForAge,
  computeGrowthCurveData,
  computeHealthScoreBreakdown,
} from './animalOverviewMetrics';

describe('animalOverviewMetrics', () => {
  describe('getExpectedWeightForAge', () => {
    it('calcula banda de referencia creciente según edad y perfil racial', () => {
      const calf = getExpectedWeightForAge(1, 'Holstein');
      const adult = getExpectedWeightForAge(36, 'Holstein');
      const zebu = getExpectedWeightForAge(36, 'Brahman');

      expect(calf.min).toBeLessThan(calf.target);
      expect(calf.target).toBeLessThan(calf.max);
      expect(adult.target).toBeGreaterThan(calf.target);
      expect(zebu.target).toBeGreaterThan(adult.target);
    });
  });

  describe('computeGrowthCurveData', () => {
    it('genera puntos de referencia incluso sin controles de peso', () => {
      const points = computeGrowthCurveData(
        [],
        { weight: 120, age_in_months: 6 },
        'Jersey'
      );

      expect(points.length).toBe(3);
      expect(points[1].label).toBe('Actual');
      expect(points[1].actualWeight).toBe(120);
      expect(points[1].expectedTarget).toBeGreaterThan(0);
    });

    it('incluye proyección de referencia cuando hay un solo pesaje (ternero recién pesado)', () => {
      const points = computeGrowthCurveData(
        [{ checkup_date: '2026-10-01', weight: 42 }],
        { birth_date: '2026-09-15', age_in_months: 1 },
        'Brahman'
      );

      expect(points.length).toBe(2);
      expect(points[0].actualWeight).toBe(42);
      expect(points[1].label).toBe('Meta +3m');
      expect(points[1].actualWeight).toBeNull();
      expect(points[1].expectedTarget).toBeGreaterThan(points[0].expectedTarget);
    });

    it('ordena cronológicamente múltiples controles de peso', () => {
      const points = computeGrowthCurveData(
        [
          { checkup_date: '2026-10-15', weight: 210 },
          { checkup_date: '2026-08-15', weight: 165 },
        ],
        { birth_date: '2025-10-15', age_in_months: 12 },
        'Doble Propósito'
      );

      expect(points.length).toBe(2);
      expect(points[0].actualWeight).toBe(165);
      expect(points[1].actualWeight).toBe(210);
    });
  });

  describe('computeHealthScoreBreakdown', () => {
    it('otorga 100/100 Óptimo cuando el animal está sano, pesado, con control reciente y sin alertas', () => {
      const recentDate = new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString();
      const result = computeHealthScoreBreakdown(
        [],
        [{ checkup_date: recentDate, weight: 320 }],
        { weight: 320, pending_alerts_count: 0 }
      );

      expect(result.totalScore).toBe(100);
      expect(result.statusLabel).toBe('Óptimo');
      expect(result.criteria).toHaveLength(4);
      expect(result.criteria.every((c) => c.ok)).toBe(true);
    });

    it('reduce el puntaje a Crítico cuando hay múltiples enfermedades activas, sin peso ni control', () => {
      const result = computeHealthScoreBreakdown(
        [{ status: 'Activo' }, { status: 'Activo' }],
        [],
        { weight: 0, pending_alerts_count: 4 }
      );

      expect(result.totalScore).toBe(0);
      expect(result.statusLabel).toBe('Crítico');
      expect(result.criteria.every((c) => !c.ok)).toBe(true);
    });
  });
});
