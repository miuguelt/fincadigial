import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AnimalTreeGraph } from './tree.types';

const ancestros: AnimalTreeGraph = {
  rootId: 10,
  nodes: {
    10: { id: 10, record: 'BOV-010', sex: 'Macho', status: 'Vivo' },
    7: { id: 7, record: 'BOV-007', sex: 'Macho', status: 'Vivo' },
  },
  edges: [{ from: 7, to: 10, relation: 'father' }],
  depth: 3,
  counts: { nodes: 2, edges: 1 },
  generated_at: 10,
  type: 'ancestors',
};

const getAncestorTreeMock = vi.fn(async () => ancestros);
const getDescendantTreeMock = vi.fn(async () => ({
  ...ancestros,
  edges: [],
  counts: { nodes: 1, edges: 0 },
  type: 'descendants' as const,
}));

const getIndexedDBCacheMock = vi.fn<(...args: any[]) => Promise<AnimalTreeGraph | null>>(async () => null);
const setIndexedDBCacheMock = vi.fn(async () => undefined);
const invalidateIndexedDBCacheByPrefixMock = vi.fn(async () => undefined);

vi.mock('@/entities/animal/api/animal.service', () => ({
  animalsService: {
    getAncestorTree: getAncestorTreeMock,
    getDescendantTree: getDescendantTreeMock,
  },
}));

vi.mock('@/shared/api/cache/indexedDBCache', () => ({
  getIndexedDBCache: getIndexedDBCacheMock,
  setIndexedDBCache: setIndexedDBCacheMock,
  invalidateIndexedDBCacheByPrefix: invalidateIndexedDBCacheByPrefixMock,
}));

const { useAnimalTreeApi } = await import('./useAnimalTreeApi');

describe('useAnimalTreeApi', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getIndexedDBCacheMock.mockResolvedValue(null);
    getAncestorTreeMock.mockResolvedValue(ancestros);
  });

  it('deriva el parentesco del árbol recibido, no de una consulta aparte', async () => {
    const { result } = renderHook(() => useAnimalTreeApi());

    await act(async () => {
      await result.current.fetchAncestors(10);
    });

    expect(result.current.dependencyInfo).toMatchObject({
      father_id: 7,
      mother_id: 0,
      has_parents: true,
    });
    expect(result.current.error).toBeNull();
  });

  it('no marca padres cuando el árbol llega sin aristas', async () => {
    const { result } = renderHook(() => useAnimalTreeApi());

    await act(async () => {
      await result.current.fetchDescendants(10);
    });

    expect(result.current.dependencyInfo).toMatchObject({
      has_children: false,
      total_children: 0,
    });
  });

  it('refresca desde servidor cuando la caché tiene un generated_at anterior sin usar closure obsoleto', async () => {
    const cachedGraph: AnimalTreeGraph = { ...ancestros, generated_at: 5 };
    const freshGraph: AnimalTreeGraph = {
      ...ancestros,
      generated_at: 20,
      nodes: {
        ...ancestros.nodes,
        8: { id: 8, record: 'BOV-008', sex: 'Hembra' },
      },
      edges: [
        ...ancestros.edges,
        { from: 8, to: 10, relation: 'mother' },
      ],
      counts: { nodes: 3, edges: 2 },
    };

    getIndexedDBCacheMock.mockResolvedValueOnce(cachedGraph);
    getAncestorTreeMock.mockResolvedValueOnce(freshGraph);

    const { result } = renderHook(() => useAnimalTreeApi());

    await act(async () => {
      await result.current.fetchAncestors(10);
    });

    expect(result.current.graph?.generated_at).toBe(20);
    expect(result.current.dependencyInfo?.mother_id).toBe(8);
    expect(setIndexedDBCacheMock).toHaveBeenCalled();
  });

  it('invalida la caché de árboles en IndexedDB al recibir evento de mutación de animales', async () => {
    renderHook(() => useAnimalTreeApi());

    act(() => {
      window.dispatchEvent(new CustomEvent('crud:refetch', { detail: { resource: 'animals' } }));
    });

    expect(invalidateIndexedDBCacheByPrefixMock).toHaveBeenCalledWith('animal_tree:');
  });
});
