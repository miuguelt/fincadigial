import type {
  AnimalTreeGraph,
  AnimalTreeMetrics,
  AnimalTreeNode,
  PedigreeSlot,
} from './tree.types';
import {
  getAnimalNodeId,
  getNodeFatherId,
  getNodeMotherId,
  getSlotBranch,
  getSlotGeneration,
  indexGraphNodes,
} from './pedigreeHelpers';

export type LineageFilter = 'ambos' | 'paterna' | 'materna';

export interface PedigreeBuildResult {
  slots: PedigreeSlot[];
  slotsByNumber: Record<number, PedigreeSlot>;
  nodesById: Record<number, AnimalTreeNode>;
  maxGeneration: number;
  cycleDetected: boolean;
}

export interface DescendantLink {
  fromId: number;
  toId: number;
  relation: 'father' | 'mother';
}

export interface DescendantHierarchyResult {
  generations: AnimalTreeNode[][];
  links: DescendantLink[];
  nodesById: Record<number, AnimalTreeNode>;
  uniqueCount: number;
  childrenAsFather: number;
  childrenAsMother: number;
  cycleDetected: boolean;
}

function buildParentLookup(
  graph: AnimalTreeGraph,
  nodesById: Record<number, AnimalTreeNode>,
): Map<number, { fatherId?: number; motherId?: number }> {
  const parents = new Map<number, { fatherId?: number; motherId?: number }>();
  const ensure = (id: number) => {
    let entry = parents.get(id);
    if (!entry) {
      entry = {};
      parents.set(id, entry);
    }
    return entry;
  };

  for (const [idStr, node] of Object.entries(nodesById)) {
    const id = Number(idStr);
    const entry = ensure(id);
    const fId = getNodeFatherId(node);
    const mId = getNodeMotherId(node);
    if (fId) entry.fatherId = fId;
    if (mId) entry.motherId = mId;
  }

  for (const edge of graph.edges || []) {
    if (edge.to === edge.from) continue;
    const entry = ensure(edge.to);
    if (edge.relation === 'father' && !entry.fatherId) entry.fatherId = edge.from;
    if (edge.relation === 'mother' && !entry.motherId) entry.motherId = edge.from;
  }

  return parents;
}

/** Construye ranuras Ahnentafel deterministas a partir de `pedigree_slots` del backend o del grafo plano. */
export function buildPedigreeSlots(
  graph: AnimalTreeGraph | null | undefined,
  maxDepth?: number,
): PedigreeBuildResult {
  const nodesById = indexGraphNodes(graph);
  if (!graph?.rootId || !nodesById[graph.rootId]) {
    return { slots: [], slotsByNumber: {}, nodesById, maxGeneration: 0, cycleDetected: false };
  }

  const limit = maxDepth ?? (graph.depth && graph.depth > 0 ? graph.depth : 5);
  const rawSlots = graph.pedigree_slots;
  let slots: PedigreeSlot[] = [];
  let cycleDetected = Boolean(graph.metrics?.cycle_detected);

  if (rawSlots && (Array.isArray(rawSlots) ? rawSlots.length > 0 : Object.keys(rawSlots).length > 0)) {
    const list = Array.isArray(rawSlots) ? rawSlots : Object.values(rawSlots);
    slots = list
      .filter((s) => s && s.slot >= 1 && getSlotGeneration(s.slot) <= limit && nodesById[s.animal_id])
      .map((s) => ({
        slot: Number(s.slot),
        animal_id: Number(s.animal_id),
        generation: s.generation ?? getSlotGeneration(Number(s.slot)),
        branch: s.branch ?? getSlotBranch(Number(s.slot)),
        relation: s.relation ?? (Number(s.slot) === 1 ? 'root' : Number(s.slot) % 2 === 0 ? 'father' : 'mother'),
        parent_slot: s.parent_slot ?? (Number(s.slot) > 1 ? Math.floor(Number(s.slot) / 2) : null),
        repeated: Boolean(s.repeated),
        animal: nodesById[Number(s.animal_id)],
      }))
      .sort((a, b) => a.slot - b.slot);
  } else {
    const parents = buildParentLookup(graph, nodesById);
    const walk = (slot: number, animalId: number, relation: 'root' | 'father' | 'mother', path: Set<number>) => {
      const generation = getSlotGeneration(slot);
      if (generation > limit) return;
      const node = nodesById[animalId];
      if (!node) return;

      slots.push({
        slot,
        animal_id: animalId,
        generation,
        branch: getSlotBranch(slot),
        relation,
        parent_slot: slot > 1 ? Math.floor(slot / 2) : null,
        animal: node,
      });

      if (generation >= limit) return;

      const nextPath = new Set(path);
      nextPath.add(animalId);

      const p = parents.get(animalId);
      let fatherId = p?.fatherId;
      let motherId = p?.motherId;

      // Respaldo de columnas profundas de abuelos en raíz cuando falte enlace directo de padres
      if (slot === 2) {
        fatherId = fatherId ?? (Number(nodesById[graph.rootId]?.idFatherFather) || undefined);
        motherId = motherId ?? (Number(nodesById[graph.rootId]?.idFatherMother) || undefined);
      } else if (slot === 3) {
        fatherId = fatherId ?? (Number(nodesById[graph.rootId]?.idMotherFather) || undefined);
        motherId = motherId ?? (Number(nodesById[graph.rootId]?.idMotherMother) || undefined);
      }

      if (fatherId && nodesById[fatherId]) {
        if (nextPath.has(fatherId)) cycleDetected = true;
        else walk(slot * 2, fatherId, 'father', nextPath);
      }
      if (motherId && nodesById[motherId]) {
        if (nextPath.has(motherId)) cycleDetected = true;
        else walk(slot * 2 + 1, motherId, 'mother', nextPath);
      }
    };

    walk(1, graph.rootId, 'root', new Set());
    slots.sort((a, b) => a.slot - b.slot);
  }

  const ancestorCounts = new Map<number, number>();
  for (const s of slots) {
    if (s.slot >= 2) {
      ancestorCounts.set(s.animal_id, (ancestorCounts.get(s.animal_id) ?? 0) + 1);
    }
  }
  const slotsByNumber: Record<number, PedigreeSlot> = {};
  let maxGeneration = 0;
  for (const s of slots) {
    if (s.slot >= 2 && (ancestorCounts.get(s.animal_id) ?? 0) > 1) {
      s.repeated = true;
    }
    slotsByNumber[s.slot] = s;
    if (s.generation > maxGeneration) maxGeneration = s.generation;
  }

  return { slots, slotsByNumber, nodesById, maxGeneration, cycleDetected };
}

/** Calcula el coeficiente de consanguinidad de Wright (F) de manera determinista. */
export function computeWrightInbreeding(
  animalId: number,
  parentsLookup: Map<number, { fatherId?: number; motherId?: number }>,
  memo: Map<number, number> = new Map(),
  visiting: Set<number> = new Set(),
): number {
  if (memo.has(animalId)) return memo.get(animalId)!;
  if (visiting.has(animalId)) return 0;

  const p = parentsLookup.get(animalId);
  if (!p?.fatherId || !p?.motherId || p.fatherId === p.motherId) {
    if (p?.fatherId && p.fatherId === p.motherId) {
      return 0.25 * (1 + computeWrightInbreeding(p.fatherId, parentsLookup, memo, new Set([...visiting, animalId])));
    }
    memo.set(animalId, 0);
    return 0;
  }

  const nextVisiting = new Set(visiting);
  nextVisiting.add(animalId);

  const collectPaths = (startId: number): Map<number, number[][]> => {
    const result = new Map<number, number[][]>();
    const dfs = (curr: number, path: number[], seen: Set<number>) => {
      if (seen.has(curr)) return;
      const nextPath = [...path, curr];
      const existing = result.get(curr) ?? [];
      existing.push(nextPath);
      result.set(curr, existing);

      const par = parentsLookup.get(curr);
      if (!par) return;
      const nextSeen = new Set(seen);
      nextSeen.add(curr);
      if (par.fatherId) dfs(par.fatherId, nextPath, nextSeen);
      if (par.motherId) dfs(par.motherId, nextPath, nextSeen);
    };
    dfs(startId, [], new Set(nextVisiting));
    return result;
  };

  const fatherPaths = collectPaths(p.fatherId);
  const motherPaths = collectPaths(p.motherId);

  let totalF = 0;
  for (const [ancestorId, fList] of fatherPaths.entries()) {
    const mList = motherPaths.get(ancestorId);
    if (!mList) continue;

    for (const fp of fList) {
      const fIntermediate = new Set(fp.slice(0, -1));
      for (const mp of mList) {
        const mIntermediate = mp.slice(0, -1);
        if (mIntermediate.some((node) => fIntermediate.has(node))) continue;
        const n1 = fp.length - 1;
        const n2 = mp.length - 1;
        const fAncestor = computeWrightInbreeding(ancestorId, parentsLookup, memo, nextVisiting);
        totalF += Math.pow(0.5, n1 + n2 + 1) * (1 + fAncestor);
      }
    }
  }

  const rounded = Number(totalF.toFixed(6));
  memo.set(animalId, rounded);
  return rounded;
}

/** Calcula o normaliza las métricas del árbol de antepasados. */
export function computePedigreeMetrics(
  graph: AnimalTreeGraph | null | undefined,
  build: PedigreeBuildResult,
  depthTarget?: number,
): AnimalTreeMetrics {
  if (graph?.metrics) {
    return {
      completeness_pct: graph.metrics.completeness_pct === null ? null : Number(graph.metrics.completeness_pct ?? 0),
      unique_count: Number(graph.metrics.unique_count ?? 0),
      total_slots_filled: Number(graph.metrics.total_slots_filled ?? 0),
      total_slots_expected: Number(graph.metrics.total_slots_expected ?? 0),
      inbreeding_coefficient: Number(graph.metrics.inbreeding_coefficient ?? 0),
      repeated_ancestor_ids: Array.isArray(graph.metrics.repeated_ancestor_ids)
        ? graph.metrics.repeated_ancestor_ids
        : [],
      has_consanguinity: Boolean(graph.metrics.has_consanguinity),
      cycle_detected: Boolean(graph.metrics.cycle_detected ?? build.cycleDetected),
    };
  }

  const ancestorSlots = build.slots.filter((s) => s.slot >= 2);
  const effectiveDepth = Math.max(1, depthTarget ?? (build.maxGeneration || 1));
  const totalExpected = ancestorSlots.length === 0 ? 0 : Math.pow(2, effectiveDepth + 1) - 2;
  const filled = ancestorSlots.length;

  const counts = new Map<number, number>();
  for (const s of ancestorSlots) {
    counts.set(s.animal_id, (counts.get(s.animal_id) ?? 0) + 1);
  }
  const repeatedIds = Array.from(counts.entries())
    .filter(([, count]) => count > 1)
    .map(([id]) => id);

  const nodesById = build.nodesById;
  const parentsLookup = graph ? buildParentLookup(graph, nodesById) : new Map();
  const f = graph?.rootId ? computeWrightInbreeding(graph.rootId, parentsLookup) : 0;

  const completenessPct = totalExpected > 0 ? Math.min(100, Math.round((filled / totalExpected) * 1000) / 10) : 0;

  return {
    completeness_pct: completenessPct,
    unique_count: counts.size,
    total_slots_filled: filled,
    total_slots_expected: totalExpected,
    inbreeding_coefficient: f,
    repeated_ancestor_ids: repeatedIds,
    has_consanguinity: repeatedIds.length > 0 || f > 0,
    cycle_detected: build.cycleDetected,
  };
}

/** Filtra ranuras por línea ('ambos' | 'paterna' | 'materna') y profundidad visible. */
export function filterPedigreeSlots(
  slots: PedigreeSlot[],
  lineageMode: LineageFilter,
  depthShown: number,
): PedigreeSlot[] {
  return slots.filter((s) => {
    if (s.generation > depthShown) return false;
    if (s.slot === 1) return true;
    if (lineageMode === 'paterna') return s.branch === 'paternal';
    if (lineageMode === 'materna') return s.branch === 'maternal';
    return true;
  });
}

/** Convierte ranuras ordenadas en niveles por generación para compatibilidad con callers existentes. */
export function pedigreeSlotsToLevels(slots: PedigreeSlot[]): AnimalTreeNode[][] {
  if (slots.length === 0) return [];
  const byGen = new Map<number, AnimalTreeNode[]>();
  const seenPerGen = new Map<number, Set<number>>();

  for (const s of slots) {
    if (!s.animal) continue;
    const id = getAnimalNodeId(s.animal) ?? s.animal_id;
    const seen = seenPerGen.get(s.generation) ?? new Set<number>();
    if (seen.has(id)) continue;
    seen.add(id);
    seenPerGen.set(s.generation, seen);

    const list = byGen.get(s.generation) ?? [];
    list.push(s.animal);
    byGen.set(s.generation, list);
  }

  return Array.from(byGen.entries())
    .sort(([a], [b]) => a - b)
    .map(([, list]) => list);
}

/** Construye la jerarquía de descendientes por generaciones con prevención de ciclos y deduplicación. */
export function buildDescendantHierarchy(
  graph: AnimalTreeGraph | null | undefined,
  maxDepth?: number,
): DescendantHierarchyResult {
  const nodesById = indexGraphNodes(graph);
  if (!graph?.rootId || !nodesById[graph.rootId]) {
    return {
      generations: [],
      links: [],
      nodesById,
      uniqueCount: 0,
      childrenAsFather: 0,
      childrenAsMother: 0,
      cycleDetected: false,
    };
  }

  const limit = maxDepth ?? (graph.depth && graph.depth > 0 ? graph.depth : 10);
  const childrenByParent = new Map<number, Array<{ childId: number; relation: 'father' | 'mother' }>>();
  const edgeKeys = new Set<string>();

  for (const edge of graph.edges || []) {
    if (edge.from === edge.to) continue;
    const key = `${edge.from}->${edge.to}:${edge.relation}`;
    if (edgeKeys.has(key)) continue;
    edgeKeys.add(key);
    const list = childrenByParent.get(edge.from) ?? [];
    list.push({ childId: edge.to, relation: edge.relation });
    childrenByParent.set(edge.from, list);
  }

  const root = nodesById[graph.rootId];
  const generations: AnimalTreeNode[][] = [[root]];
  const links: DescendantLink[] = [];
  const visited = new Set<number>([graph.rootId]);
  let currentIds = [graph.rootId];
  let cycleDetected = Boolean(graph.metrics?.cycle_detected);
  let childrenAsFather = 0;
  let childrenAsMother = 0;

  for (let d = 1; d <= limit; d++) {
    const nextGen: AnimalTreeNode[] = [];
    const nextIds: number[] = [];

    for (const parentId of currentIds) {
      const rels = childrenByParent.get(parentId) ?? [];
      for (const rel of rels) {
        const child = nodesById[rel.childId];
        if (!child) continue;
        links.push({ fromId: parentId, toId: rel.childId, relation: rel.relation });
        if (parentId === graph.rootId) {
          if (rel.relation === 'father') childrenAsFather += 1;
          else childrenAsMother += 1;
        }
        if (visited.has(rel.childId)) {
          cycleDetected = true;
          continue;
        }
        visited.add(rel.childId);
        nextGen.push(child);
        nextIds.push(rel.childId);
      }
    }

    if (nextGen.length === 0) break;
    generations.push(nextGen);
    currentIds = nextIds;
  }

  return {
    generations,
    links,
    nodesById,
    uniqueCount: Math.max(0, visited.size - 1),
    childrenAsFather,
    childrenAsMother,
    cycleDetected,
  };
}
