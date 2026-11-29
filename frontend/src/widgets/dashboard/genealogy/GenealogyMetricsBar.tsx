import React from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Baby,
  CheckCircle2,
  GitBranch,
  Loader2,
  Plus,
  Printer,
  RotateCcw,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { cn } from '@/shared/ui/cn';
import type { AnimalTreeMetrics } from '@/entities/animal/model/tree.types';
import type { LineageFilter } from '@/entities/animal/model/pedigreeEngine';

export interface GenealogyMetricsBarProps {
  activeTab: 'ancestors' | 'descendants' | 'full';
  metrics: AnimalTreeMetrics;
  descendantStats: {
    uniqueCount: number;
    generationsCount: number;
    childrenAsFather: number;
    childrenAsMother: number;
  };
  lineageMode: LineageFilter;
  onLineageChange: (mode: LineageFilter) => void;
  depthShown: number;
  maxDepth: number;
  onDepthChange: (depth: number) => void;
  zoomScale: number;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onResetZoom: () => void;
  onPrint: () => void;
  onLoadMore?: () => void | Promise<void>;
  loadingMore?: boolean;
  canGoBack?: boolean;
  onGoBack?: () => void;
}

export const GenealogyMetricsBar: React.FC<GenealogyMetricsBarProps> = ({
  activeTab,
  metrics,
  descendantStats,
  lineageMode,
  onLineageChange,
  depthShown,
  maxDepth,
  onDepthChange,
  zoomScale,
  onZoomIn,
  onZoomOut,
  onResetZoom,
  onPrint,
  onLoadMore,
  loadingMore = false,
  canGoBack = false,
  onGoBack,
}) => {
  const showAncestorsMetrics = activeTab === 'ancestors' || activeTab === 'full';
  const showDescendantsMetrics = activeTab === 'descendants' || activeTab === 'full';
  const inbreedingPct = (metrics.inbreeding_coefficient * 100).toFixed(2);

  return (
    <div className="space-y-3 print:hidden">
      {/* Fila 1: Indicadores deterministas de pedigree y alerta de consanguinidad */}
      <div className="flex flex-wrap items-center gap-2 p-3 sm:p-4 rounded-xl bg-muted/35 border border-border/70">
        {canGoBack && onGoBack && (
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={onGoBack}
            className="min-h-[44px] sm:min-h-[36px] px-3 rounded-lg text-xs font-semibold gap-1.5"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Volver atrás</span>
          </Button>
        )}

        {showAncestorsMetrics && (
          <>
            <div
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-card border border-border/60 text-xs"
              data-testid="pedigree-completeness-badge"
            >
              <GitBranch className="h-3.5 w-3.5 text-primary shrink-0" />
              <span className="text-muted-foreground">Completitud:</span>
              <strong className="text-foreground tabular-nums">
                {metrics.completeness_pct !== null ? `${metrics.completeness_pct}%` : '0%'}
              </strong>
              <span className="text-[11px] text-muted-foreground tabular-nums">
                ({metrics.total_slots_filled}/{metrics.total_slots_expected})
              </span>
            </div>

            <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-card border border-border/60 text-xs">
              <span className="text-muted-foreground">Ancestros únicos:</span>
              <strong className="text-foreground tabular-nums">{metrics.unique_count}</strong>
            </div>

            {metrics.has_consanguinity ? (
              <div
                role="status"
                data-testid="consanguinity-alert"
                className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-amber-500/15 border border-amber-500/40 text-amber-900 dark:text-amber-200 text-xs font-semibold"
              >
                <AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0" />
                <span>
                  Consanguinidad: F = {inbreedingPct}% · {metrics.repeated_ancestor_ids.length}{' '}
                  {metrics.repeated_ancestor_ids.length === 1 ? 'ancestro repetido' : 'ancestros repetidos'}
                </span>
              </div>
            ) : (
              metrics.total_slots_filled > 0 && (
                <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-xs font-medium">
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                  <span>Sin consanguinidad (F = 0.00%)</span>
                </div>
              )
            )}
          </>
        )}

        {showDescendantsMetrics && (
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-card border border-border/60 text-xs">
            <Baby className="h-3.5 w-3.5 text-purple-600 dark:text-purple-400 shrink-0" />
            <span className="text-muted-foreground">Descendientes:</span>
            <strong className="text-foreground tabular-nums">{descendantStats.uniqueCount}</strong>
            <span className="text-[11px] text-muted-foreground">
              · {descendantStats.generationsCount}{' '}
              {descendantStats.generationsCount === 1 ? 'generación' : 'generaciones'}
            </span>
          </div>
        )}

        {metrics.cycle_detected && (
          <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-500/10 border border-rose-500/35 text-rose-700 dark:text-rose-300 text-xs font-medium">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
            <span>Ciclo genealógico contenido de forma segura</span>
          </div>
        )}
      </div>

      {/* Fila 2: Filtros de rama, profundidad, cargar más y zoom */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 p-3 sm:p-4 rounded-xl bg-card/80 border border-border/70 shadow-xs">
        <div className="flex flex-wrap items-center gap-2">
          {showAncestorsMetrics && (
            <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filtrar línea genealógica">
              <span className="text-xs font-semibold text-muted-foreground mr-1">Línea:</span>
              {(
                [
                  { id: 'ambos', label: 'Completa', activeClass: 'bg-primary text-primary-foreground border-primary' },
                  { id: 'paterna', label: '♂ Paterna', activeClass: 'bg-sky-600 text-white border-sky-600' },
                  { id: 'materna', label: '♀ Materna', activeClass: 'bg-pink-600 text-white border-pink-600' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onLineageChange(opt.id)}
                  aria-pressed={lineageMode === opt.id}
                  className={cn(
                    'min-h-[44px] sm:min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors',
                    lineageMode === opt.id
                      ? opt.activeClass
                      : 'bg-background hover:bg-muted border-border/70 text-foreground',
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          )}

          {maxDepth > 0 && (
            <div className="flex items-center gap-2 sm:ml-2">
              <label htmlFor="genealogy-depth-range" className="text-xs font-semibold text-muted-foreground">
                Generaciones:
              </label>
              <input
                id="genealogy-depth-range"
                type="range"
                min={1}
                max={Math.max(1, maxDepth)}
                value={depthShown}
                onChange={(e) => onDepthChange(Number(e.target.value))}
                className="w-24 h-2 bg-primary/20 rounded-lg appearance-none cursor-pointer accent-primary"
              />
              <span className="text-xs font-bold text-primary px-2 py-0.5 bg-primary/10 rounded-md tabular-nums">
                {depthShown}
              </span>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 justify-between sm:justify-end">
          {onLoadMore && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={loadingMore}
              onClick={() => void onLoadMore()}
              className="min-h-[44px] sm:min-h-[36px] px-3 rounded-lg text-xs font-semibold gap-1.5 border-primary/35 text-primary hover:bg-primary/10"
            >
              {loadingMore ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Plus className="h-3.5 w-3.5" />
              )}
              <span>{loadingMore ? 'Cargando...' : 'Cargar más generaciones'}</span>
            </Button>
          )}

          <div className="flex items-center gap-1 bg-muted/45 p-1 rounded-lg border border-border/60">
            <button
              type="button"
              onClick={onZoomOut}
              title="Alejar vista"
              aria-label="Alejar vista"
              className="min-h-[44px] min-w-[44px] sm:min-h-[32px] sm:min-w-[32px] inline-flex items-center justify-center rounded hover:bg-background text-muted-foreground hover:text-foreground transition-colors"
            >
              <ZoomOut className="h-4 w-4" />
            </button>
            <span className="text-xs font-mono font-medium px-1.5 min-w-[4ch] text-center text-foreground tabular-nums">
              {Math.round(zoomScale * 100)}%
            </span>
            <button
              type="button"
              onClick={onZoomIn}
              title="Acercar vista"
              aria-label="Acercar vista"
              className="min-h-[44px] min-w-[44px] sm:min-h-[32px] sm:min-w-[32px] inline-flex items-center justify-center rounded hover:bg-background text-muted-foreground hover:text-foreground transition-colors"
            >
              <ZoomIn className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onResetZoom}
              title="Restablecer escala al 100%"
              aria-label="Restablecer vista"
              className="min-h-[44px] min-w-[44px] sm:min-h-[32px] sm:min-w-[32px] inline-flex items-center justify-center rounded hover:bg-background text-muted-foreground hover:text-foreground transition-colors border-l border-border/50 ml-0.5 pl-1"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={onPrint}
              title="Imprimir árbol genealógico"
              aria-label="Imprimir árbol genealógico"
              className="min-h-[44px] min-w-[44px] sm:min-h-[32px] sm:min-w-[32px] inline-flex items-center justify-center rounded hover:bg-background text-muted-foreground hover:text-foreground transition-colors"
            >
              <Printer className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
