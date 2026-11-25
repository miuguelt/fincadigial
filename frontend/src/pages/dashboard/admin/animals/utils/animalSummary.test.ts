import { describe, expect, it } from 'vitest';
import {
  classifyAnimalStage,
  classifyHealthCategory,
  computeAnimalSummary,
  filterAnimalsByQuickFilter,
  isAnimalSick,
  isAnimalWithoutPaddock,
  isAnimalWithoutRecentWeight,
  type AnimalSummaryRecord,
} from './animalSummary';

const NOW = new Date('2026-11-24T12:00:00Z');

const makeAnimal = (overrides: Partial<AnimalSummaryRecord> = {}): AnimalSummaryRecord => ({
  id: 1,
  record: 'BOV-001',
  birth_date: '2023-01-10',
  weight: 420,
  breeds_id: 1,
  sex: 'Hembra',
  status: 'Vivo',
  age_in_months: 46,
  is_adult: true,
  current_field_id: 10,
  current_field_name: 'Potrero Norte',
  health_indicator: 'stable',
  pending_alerts_count: 0,
  updated_at: '2026-11-20T10:00:00Z',
  ...overrides,
});

describe('animalSummary: cálculos, validaciones y filtros rápidos', () => {
  it('maneja lista vacía sin errores (estado vacío)', () => {
    const summary = computeAnimalSummary([], NOW);

    expect(summary.total).toBe(0);
    expect(summary.averageWeightKg).toBeNull();
    expect(summary.weighedCount).toBe(0);
    expect(summary.quickFilterCounts).toEqual({
      all: 0,
      sick: 0,
      no_paddock: 0,
      stale_weight: 0,
    });
    expect(filterAnimalsByQuickFilter([], 'sick', NOW)).toEqual([]);
  });

  it('calcula distribución sanitaria, etapa, sexo y peso promedio en inventario válido', () => {
    const animals: AnimalSummaryRecord[] = [
      makeAnimal({ id: 1, sex: 'Hembra', age_in_months: 46, weight: 450, health_indicator: 'stable' }),
      makeAnimal({ id: 2, sex: 'Hembra', age_in_months: 18, is_adult: false, weight: 280.5, health_indicator: 'warning' }),
      makeAnimal({ id: 3, sex: 'Macho', age_in_months: 6, is_adult: false, weight: 120, health_indicator: 'critical', current_field_id: undefined, current_field_name: 'Sin potrero' }),
      makeAnimal({ id: 4, sex: 'Macho', age_in_months: 36, weight: 550, pending_alerts_count: 2, updated_at: '2026-09-01T10:00:00Z' }),
    ];

    const summary = computeAnimalSummary(animals, NOW);

    expect(summary.total).toBe(4);
    expect(summary.weighedCount).toBe(4);
    expect(summary.averageWeightKg).toBe(350.1);
    expect(summary.sexCounts).toEqual({ female: 2, male: 2, other: 0 });

    expect(summary.healthDistribution).toEqual([
      expect.objectContaining({ key: 'healthy', count: 1 }),
      expect.objectContaining({ key: 'warning', count: 2 }),
      expect.objectContaining({ key: 'critical', count: 1 }),
    ]);

    expect(summary.stageDistribution).toEqual([
      expect.objectContaining({ key: 'calf', count: 1 }),
      expect.objectContaining({ key: 'heifer', count: 1 }),
      expect.objectContaining({ key: 'adult_female', count: 1 }),
      expect.objectContaining({ key: 'adult_male', count: 1 }),
    ]);

    expect(summary.quickFilterCounts).toEqual({
      all: 4,
      sick: 3,
      no_paddock: 1,
      stale_weight: 1,
    });
  });

  it('ignora pesos inválidos, fechas corruptas y sexos desconocidos sin fallar (estado inválido)', () => {
    const invalidAnimal = makeAnimal({
      id: 99,
      weight: -50 as any,
      sex: 'Desconocido' as any,
      age_in_months: undefined,
      birth_date: 'fecha-invalida',
      updated_at: 'no-es-fecha',
      created_at: undefined,
      current_field_id: null as any,
      current_field_name: '',
      health_indicator: 'valor-raro',
    });

    const summary = computeAnimalSummary([invalidAnimal], NOW);

    expect(summary.total).toBe(1);
    expect(summary.averageWeightKg).toBeNull();
    expect(summary.weighedCount).toBe(0);
    expect(summary.sexCounts).toEqual({ female: 0, male: 0, other: 1 });
    expect(isAnimalWithoutPaddock(invalidAnimal)).toBe(true);
    expect(isAnimalWithoutRecentWeight(invalidAnimal, NOW)).toBe(true);
    expect(classifyHealthCategory(invalidAnimal)).toBe('healthy');
    expect(isAnimalSick(invalidAnimal)).toBe(false);
    expect(classifyAnimalStage(invalidAnimal, NOW)).toBe('adult_male');
  });

  it('aplica filtros rápidos y permite reiniciar a Todos', () => {
    const healthyRecent = makeAnimal({ id: 1, updated_at: '2026-11-15T10:00:00Z' });
    const sickNoPaddock = makeAnimal({
      id: 2,
      health_indicator: 'critical',
      current_field_id: undefined,
      current_field_name: 'Sin potrero',
      updated_at: '2026-11-18T10:00:00Z',
    });
    const staleWeight = makeAnimal({
      id: 3,
      weight: 300,
      updated_at: '2026-10-01T10:00:00Z',
    });

    const list = [healthyRecent, sickNoPaddock, staleWeight];

    expect(filterAnimalsByQuickFilter(list, 'sick', NOW).map((a) => a.id)).toEqual([2]);
    expect(filterAnimalsByQuickFilter(list, 'no_paddock', NOW).map((a) => a.id)).toEqual([2]);
    expect(filterAnimalsByQuickFilter(list, 'stale_weight', NOW).map((a) => a.id)).toEqual([3]);
    expect(filterAnimalsByQuickFilter(list, 'all', NOW).map((a) => a.id)).toEqual([1, 2, 3]);
  });
});
