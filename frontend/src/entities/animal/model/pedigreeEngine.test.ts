import { describe, expect, it } from 'vitest';
import type { AnimalTreeGraph } from './tree.types';
import {
  buildDescendantHierarchy,
  buildPedigreeSlots,
  computePedigreeMetrics,
  computeWrightInbreeding,
  filterPedigreeSlots,
} from './pedigreeEngine';
import {
  formatAnimalSubtitle,
  getNodeBreedName,
  getNodeImageUrl,
  getSlotBranch,
  getSlotRoleLabel,
} from './pedigreeHelpers';

function makeGraph(partial: Partial<AnimalTreeGraph>): AnimalTreeGraph {
  return {
    rootId: 1,
    nodes: {},
    edges: [],
    depth: 3,
    counts: { nodes: 0, edges: 0 },
    generated_at: 1000,
    ...partial,
  };
}

describe('pedigreeEngine', () => {
  it('clasifica abuelos maternos como Rama Materna aunque el animal no tenga padre registrado', () => {
    const graph = makeGraph({
      rootId: 10,
      nodes: {
        10: { id: 10, record: 'CRIA-10', sex: 'Hembra', idFather: null, idMother: 20 },
        20: { id: 20, record: 'MADRE-20', sex: 'Hembra', idFather: 30, idMother: 31 },
        30: { id: 30, record: 'ABUELO-MAT-30', sex: 'Macho' },
        31: { id: 31, record: 'ABUELA-MAT-31', sex: 'Hembra' },
      },
      edges: [
        { from: 20, to: 10, relation: 'mother' },
        { from: 30, to: 20, relation: 'father' },
        { from: 31, to: 20, relation: 'mother' },
      ],
    });

    const built = buildPedigreeSlots(graph);
    expect(built.slotsByNumber[2]).toBeUndefined();
    expect(built.slotsByNumber[3]?.animal_id).toBe(20);
    expect(built.slotsByNumber[6]?.animal_id).toBe(30);
    expect(built.slotsByNumber[7]?.animal_id).toBe(31);

    expect(getSlotBranch(6)).toBe('maternal');
    expect(getSlotBranch(7)).toBe('maternal');
    expect(getSlotRoleLabel(6, 'father', 'Macho')).toBe('Abuelo materno');
    expect(getSlotRoleLabel(7, 'mother', 'Hembra')).toBe('Abuela materna');

    // Al filtrar por línea paterna sin padre, no debe colarse la rama materna
    const paternalOnly = filterPedigreeSlots(built.slots, 'paterna', 3);
    expect(paternalOnly.map((s) => s.slot)).toEqual([1]);

    const maternalOnly = filterPedigreeSlots(built.slots, 'materna', 3);
    expect(maternalOnly.map((s) => s.slot)).toEqual([1, 3, 6, 7]);
  });

  it('usa columnas profundas de abuelos como respaldo si falta idFather/idMother', () => {
    const graph = makeGraph({
      rootId: 10,
      nodes: {
        10: {
          id: 10,
          record: 'TERNERO-10',
          sex: 'Macho',
          idFather: 2,
          idMother: null,
          idFatherFather: 40,
          idFatherMother: 41,
        },
        2: { id: 2, record: 'PADRE-2', sex: 'Macho' },
        40: { id: 40, record: 'ABUELO-PAT-40', sex: 'Macho' },
        41: { id: 41, record: 'ABUELA-PAT-41', sex: 'Hembra' },
      },
      edges: [{ from: 2, to: 10, relation: 'father' }],
    });

    const built = buildPedigreeSlots(graph);
    expect(built.slotsByNumber[4]?.animal_id).toBe(40);
    expect(built.slotsByNumber[5]?.animal_id).toBe(41);
    expect(getSlotRoleLabel(4, 'father', 'Macho')).toBe('Abuelo paterno');
    expect(getSlotRoleLabel(5, 'mother', 'Hembra')).toBe('Abuela paterna');
  });

  it('conserva ancestros repetidos por consanguinidad y calcula el coeficiente de Wright F', () => {
    // Cruce entre medio hermanos (comparten padre 100): F esperado = (0.5)^(1+1+1) = 0.125
    const graph = makeGraph({
      rootId: 1,
      nodes: {
        1: { id: 1, record: 'CRIA-1', sex: 'Macho', idFather: 2, idMother: 3 },
        2: { id: 2, record: 'PADRE-2', sex: 'Macho', idFather: 100, idMother: 201 },
        3: { id: 3, record: 'MADRE-3', sex: 'Hembra', idFather: 100, idMother: 301 },
        100: { id: 100, record: 'TORO-FUNDADOR', sex: 'Macho' },
        201: { id: 201, record: 'VACA-201', sex: 'Hembra' },
        301: { id: 301, record: 'VACA-301', sex: 'Hembra' },
      },
      edges: [
        { from: 2, to: 1, relation: 'father' },
        { from: 3, to: 1, relation: 'mother' },
        { from: 100, to: 2, relation: 'father' },
        { from: 201, to: 2, relation: 'mother' },
        { from: 100, to: 3, relation: 'father' },
        { from: 301, to: 3, relation: 'mother' },
      ],
    });

    const built = buildPedigreeSlots(graph);
    expect(built.slotsByNumber[4]?.animal_id).toBe(100);
    expect(built.slotsByNumber[6]?.animal_id).toBe(100);
    expect(built.slotsByNumber[4]?.repeated).toBe(true);
    expect(built.slotsByNumber[6]?.repeated).toBe(true);

    const metrics = computePedigreeMetrics(graph, built);
    expect(metrics.has_consanguinity).toBe(true);
    expect(metrics.repeated_ancestor_ids).toEqual([100]);
    expect(metrics.inbreeding_coefficient).toBeCloseTo(0.125, 5);
    expect(metrics.unique_count).toBe(5);
    expect(metrics.total_slots_filled).toBe(6);
    expect(metrics.completeness_pct).toBe(100);
  });

  it('respeta pedigree_slots y metrics enviados directamente por el backend', () => {
    const graph = makeGraph({
      rootId: 1,
      nodes: {
        1: { id: 1, record: 'BOV-01', name: 'Lucero', breed: { id: 4, name: 'Brahman' }, primary_image_url: '/img/1.jpg' },
        2: { id: 2, record: 'BOV-02', sex: 'Macho' },
      },
      pedigree_slots: {
        '1': { slot: 1, animal_id: 1, generation: 0, branch: 'root', relation: 'root', repeated: false },
        '2': { slot: 2, animal_id: 2, generation: 1, branch: 'paternal', relation: 'father', repeated: false },
      },
      metrics: {
        completeness_pct: 50,
        unique_count: 1,
        total_slots_filled: 1,
        total_slots_expected: 2,
        inbreeding_coefficient: 0,
        repeated_ancestor_ids: [],
        has_consanguinity: false,
        cycle_detected: false,
      },
    });

    const built = buildPedigreeSlots(graph);
    expect(built.slots).toHaveLength(2);
    expect(computePedigreeMetrics(graph, built).completeness_pct).toBe(50);
    expect(formatAnimalSubtitle(graph.nodes[1])).toBe('BOV-01 · Lucero · Brahman');
    expect(getNodeBreedName(graph.nodes[1])).toBe('Brahman');
    expect(getNodeImageUrl(graph.nodes[1])).toBe('/img/1.jpg');
  });

  it('contiene ciclos en ancestros y descendientes sin bucle infinito', () => {
    const cyclicAncestors = makeGraph({
      rootId: 1,
      nodes: {
        1: { id: 1, record: 'A-1', idFather: 2 },
        2: { id: 2, record: 'A-2', idFather: 1 },
      },
      edges: [
        { from: 2, to: 1, relation: 'father' },
        { from: 1, to: 2, relation: 'father' },
      ],
    });
    const built = buildPedigreeSlots(cyclicAncestors);
    expect(built.cycleDetected).toBe(true);
    expect(built.slots.map((s) => s.slot)).toEqual([1, 2]);

    const cyclicDesc = makeGraph({
      rootId: 1,
      nodes: {
        1: { id: 1, record: 'A-1', sex: 'Macho' },
        2: { id: 2, record: 'A-2', sex: 'Macho' },
      },
      edges: [
        { from: 1, to: 2, relation: 'father' },
        { from: 2, to: 1, relation: 'father' },
        { from: 1, to: 2, relation: 'father' }, // arista duplicada
      ],
    });
    const desc = buildDescendantHierarchy(cyclicDesc);
    expect(desc.cycleDetected).toBe(true);
    expect(desc.uniqueCount).toBe(1);
    expect(desc.generations).toHaveLength(2);
  });

  it('calcula Wright F = 0 cuando no hay ancestros comunes', () => {
    const lookup = new Map<number, { fatherId?: number; motherId?: number }>([
      [1, { fatherId: 2, motherId: 3 }],
      [2, { fatherId: 4, motherId: 5 }],
      [3, { fatherId: 6, motherId: 7 }],
    ]);
    expect(computeWrightInbreeding(1, lookup)).toBe(0);
  });
});
