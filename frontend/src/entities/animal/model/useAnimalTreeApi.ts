import { useState, useCallback, useEffect, useRef } from 'react';
import { animalsService } from '@/entities/animal/api/animal.service';
import {
  DEFAULT_TREE_FIELDS,
  type AnimalTreeGraph,
  type TreeLoadMoreOptions,
} from '@/entities/animal/model/tree.types';
import {
  getIndexedDBCache,
  invalidateIndexedDBCacheByPrefix,
  setIndexedDBCache,
} from '@/shared/api/cache/indexedDBCache';
import { getCacheScope } from '@/shared/api/cache-scope';
import { EMPTY_GENEALOGY, genealogyFromGraph, type AnimalGenealogy } from '@/entities/animal/model/treeGenealogy';
import {
  buildDescendantHierarchy,
  buildPedigreeSlots,
  pedigreeSlotsToLevels,
} from '@/entities/animal/model/pedigreeEngine';

const DEFAULT_TTL_MS = 8 * 60 * 1000;
const TREE_CACHE_PREFIX = 'animal_tree:';

function normalizeFieldsSig(fields?: string): string {
  if (!fields) return 'all';
  const list = fields.split(',').map((s) => s.trim()).filter(Boolean).sort();
  return list.join(',');
}

function cacheKey(type: 'ancestors' | 'descendants', rootId: number, maxDepth: number, fields?: string): string {
  const sig = normalizeFieldsSig(fields);
  return `${TREE_CACHE_PREFIX}${getCacheScope()}:${type}:${rootId}:d${maxDepth}:f${sig}`;
}

export async function invalidateAnimalTreeCache(): Promise<void> {
  await invalidateIndexedDBCacheByPrefix(TREE_CACHE_PREFIX);
}

function dedupeEdges(edges: AnimalTreeGraph['edges']): AnimalTreeGraph['edges'] {
  const seen = new Set<string>();
  const out: AnimalTreeGraph['edges'] = [];
  for (const e of edges) {
    const key = `${e.from}-${e.to}-${e.relation}`;
    if (!seen.has(key)) {
      seen.add(key);
      out.push(e);
    }
  }
  return out;
}

function mergeGraphs(a: AnimalTreeGraph, b: AnimalTreeGraph): AnimalTreeGraph {
  const nodes = { ...a.nodes, ...b.nodes };
  const edges = dedupeEdges([...(a.edges || []), ...(b.edges || [])]);
  return {
    rootId: b.rootId || a.rootId,
    nodes,
    edges,
    depth: Math.max(a.depth || 0, b.depth || 0),
    counts: { nodes: Object.keys(nodes).length, edges: edges.length },
    generated_at: Math.max(a.generated_at || 0, b.generated_at || 0),
    type: b.type || a.type,
    summary: b.summary ?? a.summary,
    edge_examples: b.edge_examples ?? a.edge_examples,
    pedigree_slots: b.pedigree_slots ?? a.pedigree_slots,
    metrics: b.metrics ?? a.metrics,
    has_more: b.has_more,
    truncated: b.truncated,
  };
}

/** Construye niveles ascendentes (padres/abuelos) desde grafo plano usando el motor Ahnentafel sin ciclos. */
export function graphToAncestorLevels(graph: AnimalTreeGraph): any[][] {
  if (!graph || !graph.nodes || !graph.rootId) return [];
  const built = buildPedigreeSlots(graph);
  return pedigreeSlotsToLevels(built.slots);
}

/** Construye niveles descendentes (hijos/nietos) desde grafo plano con prevención de ciclos. */
export function graphToDescendantLevels(graph: AnimalTreeGraph): any[][] {
  if (!graph || !graph.nodes || !graph.rootId) return [];
  return buildDescendantHierarchy(graph).generations;
}

function formatTreeError(e: any, kind: 'ancestors' | 'descendants'): string {
  const msg = String(e?.message || '');
  if (msg.includes('401')) return 'No autorizado: inicia sesión nuevamente';
  if (msg.includes('404')) return 'Ejemplar no encontrado o sin datos genealógicos disponibles';
  if (msg.includes('500')) return 'Error del servidor al cargar la información genealógica';
  return msg || (kind === 'ancestors' ? 'Error cargando árbol de antepasados' : 'Error cargando árbol de descendientes');
}

export function useAnimalTreeApi() {
  const [graph, setGraph] = useState<AnimalTreeGraph | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dependencyInfo, setDependencyInfo] = useState<AnimalGenealogy | null>(null);

  const graphRef = useRef<AnimalTreeGraph | null>(null);
  const requestSeqRef = useRef(0);

  const commitGraph = useCallback((next: AnimalTreeGraph | null, preservePreviousGenealogy = true) => {
    graphRef.current = next;
    setGraph(next);
    setDependencyInfo((previous) =>
      genealogyFromGraph(next, preservePreviousGenealogy ? (previous ?? EMPTY_GENEALOGY) : EMPTY_GENEALOGY),
    );
  }, []);

  // Invalidar caché en IndexedDB si hay mutaciones globales de animales
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onResourceEvent = (e: Event) => {
      const detail = (e as CustomEvent).detail as { resource?: string; endpoint?: string } | undefined;
      const resource = String(detail?.resource || detail?.endpoint || '').toLowerCase();
      if (!resource || resource.includes('animal')) {
        void invalidateAnimalTreeCache();
      }
    };
    window.addEventListener('crud:refetch', onResourceEvent);
    window.addEventListener('server-resource-changed', onResourceEvent);
    return () => {
      window.removeEventListener('crud:refetch', onResourceEvent);
      window.removeEventListener('server-resource-changed', onResourceEvent);
    };
  }, []);

  const fetchTree = useCallback(
    async (
      type: 'ancestors' | 'descendants',
      rootId: number,
      maxDepth: number = 3,
      fields: string = DEFAULT_TREE_FIELDS,
      options?: { forceFresh?: boolean },
    ): Promise<AnimalTreeGraph | null> => {
      const reqId = ++requestSeqRef.current;
      setLoading(true);
      setError(null);
      const key = cacheKey(type, rootId, maxDepth, fields);

      const loadRemote = (cacheBust?: number) =>
        type === 'ancestors'
          ? animalsService.getAncestorTree({ animal_id: rootId, max_depth: maxDepth, fields, cache_bust: cacheBust })
          : animalsService.getDescendantTree({ animal_id: rootId, max_depth: maxDepth, fields, cache_bust: cacheBust });

      try {
        const cached = options?.forceFresh ? null : await getIndexedDBCache<AnimalTreeGraph>(key);
        if (cached && reqId === requestSeqRef.current) {
          const sameRoot = graphRef.current?.rootId === rootId;
          commitGraph(cached, sameRoot);
          setLoading(false);

          // Refresco silencioso en segundo plano sin usar closure obsoleto de graph
          void loadRemote()
            .then((fresh) => {
              if (reqId !== requestSeqRef.current) return;
              const current = graphRef.current;
              if (!current || fresh.generated_at > (cached.generated_at || 0)) {
                commitGraph(fresh, current?.rootId === rootId);
                void setIndexedDBCache(key, fresh, DEFAULT_TTL_MS);
              }
            })
            .catch(() => {/* mantener caché si falla el refresco */});
          return cached;
        }

        const resp = await loadRemote(options?.forceFresh ? Date.now() : undefined);
        if (reqId !== requestSeqRef.current) return resp;
        const sameRoot = graphRef.current?.rootId === rootId;
        commitGraph(resp, sameRoot);
        await setIndexedDBCache(key, resp, DEFAULT_TTL_MS);
        return resp;
      } catch (e: any) {
        if (reqId === requestSeqRef.current) {
          console.error(`[useAnimalTreeApi] Error cargando ${type} para animal ${rootId}:`, e);
          setError(formatTreeError(e, type));
        }
        return null;
      } finally {
        if (reqId === requestSeqRef.current) {
          setLoading(false);
        }
      }
    },
    [commitGraph],
  );

  const fetchAncestors = useCallback(
    (rootId: number, maxDepth: number = 3, fields: string = DEFAULT_TREE_FIELDS) =>
      fetchTree('ancestors', rootId, maxDepth, fields),
    [fetchTree],
  );

  const fetchDescendants = useCallback(
    (rootId: number, maxDepth: number = 3, fields: string = DEFAULT_TREE_FIELDS) =>
      fetchTree('descendants', rootId, maxDepth, fields),
    [fetchTree],
  );

  const loadMore = useCallback(
    async (
      type: 'ancestors' | 'descendants',
      rootId: number,
      current: AnimalTreeGraph,
      opts: TreeLoadMoreOptions = { increment: 2 },
    ) => {
      const nextDepth = Math.max(current?.depth || 0, 1) + (opts.increment || 2);
      const fields = opts.fields || DEFAULT_TREE_FIELDS;
      const key = cacheKey(type, rootId, nextDepth, fields);
      setLoading(true);
      setError(null);
      try {
        const fresh =
          type === 'ancestors'
            ? await animalsService.getAncestorTree({ animal_id: rootId, max_depth: nextDepth, fields })
            : await animalsService.getDescendantTree({ animal_id: rootId, max_depth: nextDepth, fields });
        const merged = mergeGraphs(current, fresh);
        commitGraph(merged, true);
        await setIndexedDBCache(key, merged, DEFAULT_TTL_MS);
        return merged;
      } catch (e: any) {
        setError(e?.message || 'Error expandiendo profundidad del árbol');
        return current;
      } finally {
        setLoading(false);
      }
    },
    [commitGraph],
  );

  const clearError = useCallback(() => {
    setError(null);
  }, []);

  return {
    graph,
    loading,
    error,
    dependencyInfo,
    fetchAncestors,
    fetchDescendants,
    loadMore,
    clearError,
    invalidateCache: invalidateAnimalTreeCache,
  };
}
