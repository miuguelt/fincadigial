import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  checkAnimalDependencies,
  checkBreedDependencies,
  checkDependencies,
  checkSpeciesDependencies,
  checkTreatmentDependencies,
  checkUserDependencies,
  clearAnimalDependencyCache,
  clearDependencyCache,
} from './dependencyCheck.service';
import { animalsService } from '@/entities/animal/api/animal.service';
import { breedsService } from '@/entities/breed/api/breeds.service';
import { treatmentsService } from '@/entities/treatment/api/treatments.service';
import { vaccinationsService } from '@/entities/vaccination/api/vaccinations.service';
import { animalDiseasesService } from '@/entities/animal-disease/api/animalDiseases.service';
import { animalFieldsService } from '@/entities/animal-field/api/animalFields.service';
import { geneticImprovementsService } from '@/entities/genetic-improvement/api/geneticImprovements.service';
import { treatmentMedicationService } from '@/entities/treatment-medication/api/treatmentMedication.service';
import { treatmentVaccinesService } from '@/entities/treatment-vaccine/api/treatmentVaccines.service';
import { vaccinesService } from '@/entities/vaccine/api/vaccines.service';

describe('dependencyCheck.service', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(console, 'log').mockImplementation(() => {});
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.spyOn(console, 'error').mockImplementation(() => {});
    clearDependencyCache();
  });

  it('limpia caché individual y global sin errores', () => {
    expect(() => clearAnimalDependencyCache(42)).not.toThrow();
    expect(() => clearDependencyCache()).not.toThrow();
  });

  it('detecta razas dependientes al verificar especie y hace fail-open ante error', async () => {
    vi.spyOn(breedsService, 'getPaginated').mockResolvedValueOnce({
      data: [{ id: 1, name: 'Brahman' }, { id: 2, name: 'Holstein' }],
      total_items: 4,
    } as any);

    const res = await checkSpeciesDependencies(10);
    expect(res.hasDependencies).toBe(true);
    expect(res.message).toContain('4 raza(s)');
    expect(res.dependencies?.[0]).toEqual({
      entity: 'Razas',
      count: 4,
      samples: ['Brahman', 'Holstein'],
    });

    vi.spyOn(breedsService, 'getPaginated').mockRejectedValueOnce(new Error('network'));
    expect(await checkSpeciesDependencies(10)).toEqual({ hasDependencies: false });
  });

  it('filtra en cliente animales con breed_id distinto para compensar bugs de backend', async () => {
    vi.spyOn(animalsService, 'getAnimalsPaginated').mockResolvedValueOnce({
      data: [
        { id: 1, record: 'V-1', breed_id: 99 },
        { id: 2, record: 'V-2', breed_id: 5 },
      ],
      total: 2,
    } as any);

    const res = await checkBreedDependencies(5);
    expect(res.hasDependencies).toBe(true);
    expect(res.dependencies?.[0]).toEqual({
      entity: 'Animales',
      count: 1,
      samples: ['V-2'],
    });
  });

  it('omite chequeo completo para animales recién creados (< 5 min)', async () => {
    vi.spyOn(animalsService, 'getAnimalById').mockResolvedValueOnce({
      id: 7,
      created_at: new Date().toISOString(),
    } as any);
    const paginatedSpy = vi.spyOn(animalsService, 'getAnimalsPaginated');

    const res = await checkAnimalDependencies(7);
    expect(res).toEqual({ hasDependencies: false });
    expect(paginatedSpy).not.toHaveBeenCalled();
  });

  it('filtra soft-deletes y consolida dependencias activas de animal', async () => {
    vi.spyOn(animalsService, 'getAnimalById').mockResolvedValueOnce({
      id: 8,
      created_at: '2020-01-01T00:00:00Z',
    } as any);
    vi.spyOn(animalsService, 'getAnimalsPaginated')
      .mockResolvedValueOnce({ data: [{ id: 101, record: 'H-1', deleted_at: '2025-01-01' }] } as any)
      .mockResolvedValueOnce({ data: [{ id: 102, record: 'H-2' }] } as any);
    vi.spyOn(treatmentsService, 'getPaginated').mockResolvedValueOnce({
      data: [{ id: 201, treatment_date: '2026-01-15T12:00:00Z' }],
    } as any);
    vi.spyOn(vaccinationsService, 'getPaginated').mockResolvedValueOnce({ data: [] } as any);
    vi.spyOn(animalDiseasesService, 'getPaginated').mockResolvedValueOnce({ data: [] } as any);
    vi.spyOn(animalFieldsService, 'getPaginated').mockResolvedValueOnce({ data: [] } as any);
    vi.spyOn(geneticImprovementsService, 'getPaginated').mockResolvedValueOnce({ data: [] } as any);

    const res = await checkAnimalDependencies(8);
    expect(res.hasDependencies).toBe(true);
    expect(res.dependencies?.map((d) => d.entity)).toEqual([
      'Hijos (como madre)',
      'Tratamientos',
    ]);
  });

  it('enruta alias ES/EN vía checkDependencies y cubre enfermedad, tratamiento y usuario', async () => {
    vi.spyOn(animalDiseasesService, 'getPaginated').mockResolvedValueOnce({ data: [] } as any);
    vi.spyOn(vaccinesService, 'getPaginated').mockResolvedValueOnce({
      data: [{ id: 3, name: 'Aftosa' }],
      total: 1,
    } as any);
    const diseaseRes = await checkDependencies('enfermedad', 9);
    expect(diseaseRes.hasDependencies).toBe(true);
    expect(diseaseRes.dependencies?.[0].entity).toBe('Vacunas Objetivo');

    vi.spyOn(treatmentMedicationService, 'getPaginated').mockResolvedValueOnce({
      data: [{ id: 1, medication_id: 50 }],
      total: 1,
    } as any);
    vi.spyOn(treatmentVaccinesService, 'getPaginated').mockResolvedValueOnce({
      data: [],
      total: 0,
    } as any);
    const treatRes = await checkTreatmentDependencies(12);
    expect(treatRes.hasDependencies).toBe(true);

    vi.spyOn(treatmentsService, 'getPaginated').mockResolvedValueOnce({ data: [] } as any);
    vi.spyOn(vaccinationsService, 'getPaginated').mockResolvedValueOnce({ data: [] } as any);
    vi.spyOn(animalDiseasesService, 'getPaginated').mockResolvedValueOnce({ data: [] } as any);
    vi.spyOn(animalsService, 'getAnimalsPaginated').mockResolvedValueOnce({
      data: [{ id: 5, record: 'A-5', user_id: 77 }],
    } as any);
    const userRes = await checkUserDependencies(77);
    expect(userRes.hasDependencies).toBe(true);
    expect(userRes.dependencies?.[0].entity).toBe('Animales a Cargo');

    expect(await checkDependencies('entidad_desconocida', 1)).toEqual({ hasDependencies: false });
  });
});
