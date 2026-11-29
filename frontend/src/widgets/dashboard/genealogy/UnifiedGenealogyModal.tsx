import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Baby, GitFork, Layers, Loader2 } from 'lucide-react';
import { GenericModal } from '@/shared/ui/common/GenericModal';
import { cn } from '@/shared/ui/cn';
import { animalsService } from '@/entities/animal/api/animal.service';
import { useAuth } from '@/features/auth/model/useAuth';
import {
  DEFAULT_TREE_FIELDS,
  type AnimalTreeGraph,
  type AnimalTreeNode,
} from '@/entities/animal/model/tree.types';
import { useAnimalTreeApi } from '@/entities/animal/model/useAnimalTreeApi';
import {
  buildDescendantHierarchy,
  buildPedigreeSlots,
  computePedigreeMetrics,
  filterPedigreeSlots,
  type LineageFilter,
} from '@/entities/animal/model/pedigreeEngine';
import {
  formatAnimalSubtitle,
  getAnimalNodeId,
  getNodeFatherId,
  getNodeMotherId,
} from '@/entities/animal/model/pedigreeHelpers';
import { TreeHelpTooltip } from '@/widgets/dashboard/TreeHelpTooltip';
import { AnimalDetailModal } from '@/widgets/dashboard/animals/AnimalDetailModal';
import { GenealogyMetricsBar } from './GenealogyMetricsBar';
import { GenealogyEmptyState } from './GenealogyEmptyState';
import { GenealogySvgCanvas } from './GenealogySvgCanvas';

export type GenealogyTab = 'ancestors' | 'descendants' | 'full';

export interface UnifiedGenealogyModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialTab?: GenealogyTab;
  animal: any | null;
  levels?: any[][];
  graph?: AnimalTreeGraph | null;
  ancestorsGraph?: AnimalTreeGraph | null;
  descendantsGraph?: AnimalTreeGraph | null;
  counts?: { nodes: number; edges: number };
  treeError?: string | null;
  loadingMore?: boolean;
  onLoadMore?: () => void | Promise<void>;
  onEditAnimal?: (animal: any) => void;
  onNavigateToAnimal?: (animal: any) => void;
  onOpenAncestorsTreeForAnimal?: (animal: any) => void;
  onOpenDescendantsTreeForAnimal?: (animal: any) => void;
}

/** Construye un grafo compatible cuando un caller heredado solo entrega `levels`. */
function buildFallbackGraphFromLevels(
  mode: 'ancestors' | 'descendants',
  animal: any | null,
  levels: any[][] | undefined,
): AnimalTreeGraph | null {
  const rootId = getAnimalNodeId(animal) ?? getAnimalNodeId(levels?.[0]?.[0]);
  if (!rootId) return null;

  const nodes: Record<number, AnimalTreeNode> = {};
  const edges: AnimalTreeGraph['edges'] = [];
  const edgeKeys = new Set<string>();

  const registerNode = (raw: any) => {
    const id = getAnimalNodeId(raw);
    if (!id) return;
    nodes[id] = { ...(nodes[id] || {}), ...raw, id };
  };

  if (animal) registerNode(animal);
  (levels || []).forEach((lvl) => lvl.forEach(registerNode));

  if (!nodes[rootId]) return null;

  if (mode === 'ancestors') {
    for (const node of Object.values(nodes)) {
      const cid = node.id;
      const fid = getNodeFatherId(node);
      const mid = getNodeMotherId(node);
      if (fid && nodes[fid] && !edgeKeys.has(`${fid}-${cid}-father`)) {
        edgeKeys.add(`${fid}-${cid}-father`);
        edges.push({ from: fid, to: cid, relation: 'father' });
      }
      if (mid && nodes[mid] && !edgeKeys.has(`${mid}-${cid}-mother`)) {
        edgeKeys.add(`${mid}-${cid}-mother`);
        edges.push({ from: mid, to: cid, relation: 'mother' });
      }
    }
  } else if (Array.isArray(levels) && levels.length > 1) {
    for (let i = 1; i < levels.length; i++) {
      const prevIds = new Set(levels[i - 1].map((n) => getAnimalNodeId(n)).filter(Boolean) as number[]);
      for (const child of levels[i]) {
        const cid = getAnimalNodeId(child);
        if (!cid) continue;
        const fid = getNodeFatherId(child);
        const mid = getNodeMotherId(child);
        if (fid && prevIds.has(fid) && !edgeKeys.has(`${fid}-${cid}-father`)) {
          edgeKeys.add(`${fid}-${cid}-father`);
          edges.push({ from: fid, to: cid, relation: 'father' });
        }
        if (mid && prevIds.has(mid) && !edgeKeys.has(`${mid}-${cid}-mother`)) {
          edgeKeys.add(`${mid}-${cid}-mother`);
          edges.push({ from: mid, to: cid, relation: 'mother' });
        }
        // Fallback si el hijo no trae idFather/idMother explícito en mocks mínimos
        if ((!fid || !prevIds.has(fid)) && (!mid || !prevIds.has(mid)) && levels[i - 1].length === 1) {
          const parent = levels[i - 1][0];
          const pid = getAnimalNodeId(parent);
          const rel = (parent?.sex ?? parent?.gender) === 'Hembra' ? 'mother' : 'father';
          if (pid && !edgeKeys.has(`${pid}-${cid}-${rel}`)) {
            edgeKeys.add(`${pid}-${cid}-${rel}`);
            edges.push({ from: pid, to: cid, relation: rel });
          }
        }
      }
    }
  }

  return {
    rootId,
    nodes,
    edges,
    depth: Math.max(0, (levels?.length ?? 1) - 1),
    counts: { nodes: Object.keys(nodes).length, edges: edges.length },
    generated_at: 0,
    type: mode,
  };
}

export const UnifiedGenealogyModal: React.FC<UnifiedGenealogyModalProps> = ({
  isOpen,
  onClose,
  initialTab = 'ancestors',
  animal,
  levels,
  graph: propGraph,
  ancestorsGraph: propAncestorsGraph,
  descendantsGraph: propDescendantsGraph,
  treeError: propTreeError,
  loadingMore: propLoadingMore = false,
  onLoadMore,
  onEditAnimal,
}) => {
  const { user } = useAuth();
  const ancestorsApi = useAnimalTreeApi();
  const descendantsApi = useAnimalTreeApi();
  const {
    graph: ancApiGraph,
    loading: ancApiLoading,
    error: ancApiError,
    fetchAncestors,
    loadMore: loadMoreAncApi,
  } = ancestorsApi;
  const {
    graph: descApiGraph,
    loading: descApiLoading,
    error: descApiError,
    fetchDescendants,
    loadMore: loadMoreDescApi,
  } = descendantsApi;

  const [activeTab, setActiveTab] = useState<GenealogyTab>(initialTab);
  const [lineageMode, setLineageMode] = useState<LineageFilter>('ambos');
  const [zoomScale, setZoomScale] = useState<number>(1);
  const [depthShown, setDepthShown] = useState<number>(3);

  // Historial local al recentrar el árbol en otro ejemplar
  const [centerHistory, setCenterHistory] = useState<any[]>([]);
  const [centeredAnimal, setCenteredAnimal] = useState<any | null>(null);
  const attemptedFetchesRef = React.useRef<Set<string>>(new Set());

  // Modal de detalle al hacer clic en cualquier tarjeta
  const [detailAnimal, setDetailAnimal] = useState<any | null>(null);
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);

  const isRecentered = Boolean(centeredAnimal);
  const effectiveAnimal = centeredAnimal ?? animal;
  const activeRootId = getAnimalNodeId(effectiveAnimal) ?? propGraph?.rootId ?? 0;

  // Reiniciar estado al abrir/cambiar el animal inicial o la pestaña inicial
  useEffect(() => {
    if (!isOpen) {
      attemptedFetchesRef.current.clear();
      return;
    }
    setActiveTab(initialTab);
    setLineageMode('ambos');
    setZoomScale(1);
    setCenterHistory([]);
    setCenteredAnimal(null);
    attemptedFetchesRef.current.clear();
  }, [isOpen, initialTab, animal?.id]);

  // Cargar datos cuando se cambia de pestaña o se recentra
  useEffect(() => {
    if (!isOpen || !activeRootId) return;
    if (!isRecentered && propTreeError && activeTab === initialTab) return;

    const needsAnc = activeTab === 'ancestors' || activeTab === 'full';
    const needsDesc = activeTab === 'descendants' || activeTab === 'full';

    const hasExternalAnc = !isRecentered && Boolean(
      propAncestorsGraph?.rootId === activeRootId ||
      (initialTab === 'ancestors' && (propGraph?.rootId === activeRootId || (levels && levels.length > 0))),
    );
    const hasExternalDesc = !isRecentered && Boolean(
      propDescendantsGraph?.rootId === activeRootId ||
      (initialTab === 'descendants' && (propGraph?.rootId === activeRootId || (levels && levels.length > 0))),
    );

    const ancKey = `ancestors:${activeRootId}`;
    if (needsAnc && !hasExternalAnc && ancApiGraph?.rootId !== activeRootId && !ancApiLoading && !attemptedFetchesRef.current.has(ancKey)) {
      attemptedFetchesRef.current.add(ancKey);
      void fetchAncestors(activeRootId, 3, DEFAULT_TREE_FIELDS);
    }

    const descKey = `descendants:${activeRootId}`;
    if (needsDesc && !hasExternalDesc && descApiGraph?.rootId !== activeRootId && !descApiLoading && !attemptedFetchesRef.current.has(descKey)) {
      attemptedFetchesRef.current.add(descKey);
      void fetchDescendants(activeRootId, 3, DEFAULT_TREE_FIELDS);
    }
  }, [
    isOpen,
    activeTab,
    activeRootId,
    isRecentered,
    initialTab,
    propTreeError,
    propGraph,
    propAncestorsGraph,
    propDescendantsGraph,
    levels,
    ancApiGraph?.rootId,
    ancApiLoading,
    descApiGraph?.rootId,
    descApiLoading,
    fetchAncestors,
    fetchDescendants,
  ]);

  const effectiveAncestorsGraph = useMemo(() => {
    if (ancApiGraph?.rootId === activeRootId) return ancApiGraph;
    if (!isRecentered) {
      if (propAncestorsGraph?.rootId === activeRootId) return propAncestorsGraph;
      if (initialTab === 'ancestors') {
        if (propGraph) return propGraph;
        if (levels && levels.length > 0) return buildFallbackGraphFromLevels('ancestors', animal, levels);
      }
    }
    return effectiveAnimal
      ? buildFallbackGraphFromLevels('ancestors', effectiveAnimal, [[effectiveAnimal]])
      : null;
  }, [ancApiGraph, activeRootId, isRecentered, propAncestorsGraph, initialTab, propGraph, levels, animal, effectiveAnimal]);

  const effectiveDescendantsGraph = useMemo(() => {
    if (descApiGraph?.rootId === activeRootId) return descApiGraph;
    if (!isRecentered) {
      if (propDescendantsGraph?.rootId === activeRootId) return propDescendantsGraph;
      if (initialTab === 'descendants') {
        if (propGraph) return propGraph;
        if (levels && levels.length > 0) return buildFallbackGraphFromLevels('descendants', animal, levels);
      }
    }
    return effectiveAnimal
      ? buildFallbackGraphFromLevels('descendants', effectiveAnimal, [[effectiveAnimal]])
      : null;
  }, [descApiGraph, activeRootId, isRecentered, propDescendantsGraph, initialTab, propGraph, levels, animal, effectiveAnimal]);

  const pedigreeBuild = useMemo(
    () => buildPedigreeSlots(effectiveAncestorsGraph),
    [effectiveAncestorsGraph],
  );

  const descendantHierarchy = useMemo(
    () => buildDescendantHierarchy(effectiveDescendantsGraph),
    [effectiveDescendantsGraph],
  );

  const maxAvailableDepth = useMemo(() => {
    const ancGen = pedigreeBuild.maxGeneration;
    const descGen = Math.max(0, descendantHierarchy.generations.length - 1);
    if (activeTab === 'ancestors') return Math.max(1, ancGen);
    if (activeTab === 'descendants') return Math.max(1, descGen);
    return Math.max(1, ancGen, descGen);
  }, [activeTab, pedigreeBuild.maxGeneration, descendantHierarchy.generations.length]);

  useEffect(() => {
    setDepthShown(maxAvailableDepth);
  }, [maxAvailableDepth, activeRootId, activeTab]);

  const metrics = useMemo(
    () => computePedigreeMetrics(effectiveAncestorsGraph, pedigreeBuild),
    [effectiveAncestorsGraph, pedigreeBuild],
  );

  const visibleAncestorSlots = useMemo(
    () => filterPedigreeSlots(pedigreeBuild.slots, lineageMode, depthShown),
    [pedigreeBuild.slots, lineageMode, depthShown],
  );

  const hasAncestorsData = visibleAncestorSlots.some((s) => s.slot >= 2);
  const hasAnyAncestorsAtAll = pedigreeBuild.slots.some((s) => s.slot >= 2);
  const hasDescendantsData = descendantHierarchy.generations.length > 1;

  const currentError = useMemo(() => {
    if (!isRecentered && propTreeError && activeTab === initialTab) return propTreeError;
    if (activeTab === 'ancestors') return ancApiError;
    if (activeTab === 'descendants') return descApiError;
    return ancApiError || descApiError;
  }, [isRecentered, propTreeError, activeTab, initialTab, ancApiError, descApiError]);

  const isLoadingCurrentTab =
    !currentError && (
      (activeTab === 'ancestors' && ancApiLoading && !hasAncestorsData) ||
      (activeTab === 'descendants' && descApiLoading && !hasDescendantsData) ||
      (activeTab === 'full' && (ancApiLoading || descApiLoading) && !hasAncestorsData && !hasDescendantsData)
    );

  const handleSelectAnimal = useCallback(async (clicked: AnimalTreeNode) => {
    const id = getAnimalNodeId(clicked);
    if (!id) return;
    setDetailAnimal(clicked);
    setIsDetailModalOpen(true);
    try {
      const full = await animalsService.getAnimalById(id);
      if (full) setDetailAnimal(full);
    } catch {
      // mantener datos conocidos del nodo si falla la red
    }
  }, []);

  const handleCenterAnimal = useCallback(
    (target: AnimalTreeNode) => {
      const targetId = getAnimalNodeId(target);
      if (!targetId || targetId === activeRootId) return;
      if (effectiveAnimal) {
        setCenterHistory((prev) => [...prev, effectiveAnimal]);
      }
      setCenteredAnimal(target);
      setLineageMode('ambos');
    },
    [activeRootId, effectiveAnimal],
  );

  const handleGoBack = useCallback(() => {
    if (centerHistory.length === 0) return;
    const prev = centerHistory[centerHistory.length - 1];
    setCenterHistory((list) => list.slice(0, -1));
    const prevId = getAnimalNodeId(prev);
    const initialId = getAnimalNodeId(animal);
    if (prevId && initialId && prevId === initialId && centerHistory.length === 1) {
      setCenteredAnimal(null);
    } else {
      setCenteredAnimal(prev);
    }
  }, [centerHistory, animal]);

  const handleLoadMoreAction = useCallback(async () => {
    if (!isRecentered && onLoadMore && activeTab === initialTab) {
      await onLoadMore();
      return;
    }
    if (!activeRootId) return;
    if ((activeTab === 'ancestors' || activeTab === 'full') && effectiveAncestorsGraph) {
      await loadMoreAncApi('ancestors', activeRootId, effectiveAncestorsGraph, {
        increment: 2,
        fields: DEFAULT_TREE_FIELDS,
      });
    }
    if ((activeTab === 'descendants' || activeTab === 'full') && effectiveDescendantsGraph) {
      await loadMoreDescApi('descendants', activeRootId, effectiveDescendantsGraph, {
        increment: 2,
        fields: DEFAULT_TREE_FIELDS,
      });
    }
  }, [
    isRecentered,
    onLoadMore,
    activeTab,
    initialTab,
    activeRootId,
    effectiveAncestorsGraph,
    effectiveDescendantsGraph,
    loadMoreAncApi,
    loadMoreDescApi,
  ]);

  const handleRetry = useCallback(() => {
    if (!activeRootId) return;
    if (activeTab === 'ancestors' || activeTab === 'full') {
      attemptedFetchesRef.current.add(`ancestors:${activeRootId}`);
      void fetchAncestors(activeRootId, 3, DEFAULT_TREE_FIELDS);
    }
    if (activeTab === 'descendants' || activeTab === 'full') {
      attemptedFetchesRef.current.add(`descendants:${activeRootId}`);
      void fetchDescendants(activeRootId, 3, DEFAULT_TREE_FIELDS);
    }
  }, [activeRootId, activeTab, fetchAncestors, fetchDescendants]);

  const showEmptyState =
    Boolean(currentError) ||
    (activeTab === 'ancestors' && !hasAncestorsData) ||
    (activeTab === 'descendants' && !hasDescendantsData) ||
    (activeTab === 'full' && !hasAncestorsData && !hasDescendantsData);

  const rootDisplayNode =
    pedigreeBuild.nodesById[activeRootId] ??
    descendantHierarchy.nodesById[activeRootId] ??
    effectiveAnimal;

  const canTriggerLoadMore = Boolean(onLoadMore || activeRootId);
  const isLoadingMoreNow = propLoadingMore || ancApiLoading || descApiLoading;

  return (
    <>
      <GenericModal
        isOpen={isOpen}
        onOpenChange={(open) => {
          if (!open) onClose();
        }}
        variant="compact"
        size="7xl"
        allowFullScreenToggle
        enableBackdropBlur
        onOpenAutoFocus={(e) => {
          e.preventDefault();
          (e.currentTarget as HTMLElement | null)?.focus();
        }}
        icon={<GitFork className="h-4 w-4 text-white" />}
        title="Árbol Genealógico"
        subtitle={formatAnimalSubtitle(rootDisplayNode)}
        description={`${formatAnimalSubtitle(rootDisplayNode)} — genealogía y consanguinidad`}
        headerExtra={<TreeHelpTooltip type={activeTab} />}
        tabs={
          <div
            role="tablist"
            aria-label="Vistas del árbol genealógico"
            className="flex flex-wrap items-center gap-1.5 px-4 sm:px-5 py-2"
          >
            {(
              [
                { id: 'ancestors', label: 'Antepasados', icon: GitFork },
                { id: 'descendants', label: 'Descendientes', icon: Baby },
                { id: 'full', label: 'Vista completa', icon: Layers },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const selected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setActiveTab(tab.id)}
                  className={cn(
                    'min-h-[44px] sm:min-h-[38px] px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-2 transition-colors border',
                    selected
                      ? 'bg-primary text-primary-foreground border-primary shadow-xs'
                      : 'bg-background/80 hover:bg-muted text-foreground/80 border-border/60',
                  )}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        }
      >
        <div className="space-y-4">
          <GenealogyMetricsBar
            activeTab={activeTab}
            metrics={metrics}
            descendantStats={{
              uniqueCount: descendantHierarchy.uniqueCount,
              generationsCount: Math.max(0, descendantHierarchy.generations.length - 1),
              childrenAsFather: descendantHierarchy.childrenAsFather,
              childrenAsMother: descendantHierarchy.childrenAsMother,
            }}
            lineageMode={lineageMode}
            onLineageChange={setLineageMode}
            depthShown={depthShown}
            maxDepth={maxAvailableDepth}
            onDepthChange={setDepthShown}
            zoomScale={zoomScale}
            onZoomIn={() => setZoomScale((prev) => Math.min(1.4, Number((prev + 0.1).toFixed(1))))}
            onZoomOut={() => setZoomScale((prev) => Math.max(0.6, Number((prev - 0.1).toFixed(1))))}
            onResetZoom={() => setZoomScale(1)}
            onPrint={() => window.print()}
            onLoadMore={canTriggerLoadMore ? handleLoadMoreAction : undefined}
            loadingMore={isLoadingMoreNow}
            canGoBack={centerHistory.length > 0}
            onGoBack={handleGoBack}
          />

          {isLoadingCurrentTab ? (
            <div className="flex flex-col items-center justify-center py-14 gap-3 text-muted-foreground">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
              <p className="text-sm font-medium">Cargando mapa genealógico...</p>
            </div>
          ) : showEmptyState ? (
            <GenealogyEmptyState
              activeTab={activeTab}
              animal={rootDisplayNode}
              lineageMode={lineageMode}
              hasAnyParentsInOtherBranch={hasAnyAncestorsAtAll}
              treeError={currentError}
              onRetry={handleRetry}
              onEditParents={onEditAnimal}
              onOpenDetail={handleSelectAnimal}
              onSwitchTab={setActiveTab}
              onResetLineageFilter={() => setLineageMode('ambos')}
            />
          ) : (
            <GenealogySvgCanvas
              mode={activeTab}
              ancestorSlots={visibleAncestorSlots}
              descendantHierarchy={descendantHierarchy}
              depthShown={depthShown}
              rootId={activeRootId}
              zoomScale={zoomScale}
              onSelectAnimal={handleSelectAnimal}
              onCenterAnimal={handleCenterAnimal}
            />
          )}
        </div>
      </GenericModal>

      {detailAnimal && (
        <AnimalDetailModal
          isOpen={isDetailModalOpen}
          onOpenChange={setIsDetailModalOpen}
          animal={detailAnimal}
          currentUserId={user?.id}
          onOpenAnimal={(id) => {
            void handleSelectAnimal({ id });
          }}
          onOpenAncestors={(a) => {
            if (!a) return;
            setIsDetailModalOpen(false);
            handleCenterAnimal(a);
            setActiveTab('ancestors');
          }}
          onOpenDescendants={(a) => {
            if (!a) return;
            setIsDetailModalOpen(false);
            handleCenterAnimal(a);
            setActiveTab('descendants');
          }}
        />
      )}
    </>
  );
};

export default UnifiedGenealogyModal;
