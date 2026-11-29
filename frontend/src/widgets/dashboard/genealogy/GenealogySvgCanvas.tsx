import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import type { AnimalTreeNode, PedigreeSlot } from '@/entities/animal/model/tree.types';
import {
  getAnimalNodeId,
  getGenerationLabel,
  getSlotRoleLabel,
} from '@/entities/animal/model/pedigreeHelpers';
import type { DescendantHierarchyResult } from '@/entities/animal/model/pedigreeEngine';
import { AnimalMiniCard } from '@/widgets/dashboard/AnimalMiniCard';
import {
  CARD_W,
  layoutAncestorTree,
  layoutDescendantTree,
  layoutFullGenealogyTree,
  type ConnectorCurve,
  type PositionedNode,
} from './genealogyLayout';

function renderCurves(curves: ConnectorCurve[], width: number, height: number) {
  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      className="absolute inset-0 pointer-events-none"
      aria-hidden="true"
    >
      {curves.map((c) => {
        const midY = (c.y1 + c.y2) / 2;
        const d = `M ${c.x1} ${c.y1} C ${c.x1} ${midY}, ${c.x2} ${midY}, ${c.x2} ${c.y2}`;
        return (
          <g key={c.key}>
            <path
              d={d}
              fill="none"
              stroke={c.relation === 'father' ? 'rgba(14, 165, 233, 0.55)' : 'rgba(236, 72, 153, 0.55)'}
              strokeWidth={2.25}
              strokeLinecap="round"
            />
            <circle
              cx={c.x2}
              cy={c.y2}
              r={3.5}
              fill={c.relation === 'father' ? 'rgb(14, 165, 233)' : 'rgb(236, 72, 153)'}
            />
          </g>
        );
      })}
    </svg>
  );
}

export interface GenealogySvgCanvasProps {
  mode: 'ancestors' | 'descendants' | 'full';
  ancestorSlots: PedigreeSlot[];
  descendantHierarchy: DescendantHierarchyResult;
  depthShown: number;
  rootId: number;
  zoomScale: number;
  onSelectAnimal: (animal: AnimalTreeNode) => void;
  onCenterAnimal: (animal: AnimalTreeNode) => void;
}

export const GenealogySvgCanvas: React.FC<GenealogySvgCanvasProps> = ({
  mode,
  ancestorSlots,
  descendantHierarchy,
  depthShown,
  rootId,
  zoomScale,
  onSelectAnimal,
  onCenterAnimal,
}) => {
  const [collapsedGens, setCollapsedGens] = useState<Record<string, boolean>>({});

  const desktopLayout = useMemo(() => {
    if (mode === 'ancestors') return layoutAncestorTree(ancestorSlots);
    if (mode === 'descendants') return layoutDescendantTree(descendantHierarchy, depthShown, rootId);
    return layoutFullGenealogyTree(ancestorSlots, descendantHierarchy, depthShown, rootId);
  }, [mode, ancestorSlots, descendantHierarchy, depthShown, rootId]);

  const mobileSections = useMemo(() => {
    const sections: Array<{ id: string; title: string; items: PositionedNode[] }> = [];
    if (mode === 'ancestors' || mode === 'full') {
      const byGen = new Map<number, PedigreeSlot[]>();
      for (const s of ancestorSlots) {
        const arr = byGen.get(s.generation) ?? [];
        arr.push(s);
        byGen.set(s.generation, arr);
      }
      Array.from(byGen.entries())
        .sort(([a], [b]) => a - b)
        .forEach(([gen, list]) => {
          const title = gen === 0 ? 'Ejemplar principal' : getGenerationLabel(gen, 'ancestors') || `Generación ${gen}`;
          sections.push({
            id: `anc-${gen}`,
            title: `${title} (${list.length})`,
            items: list.map((s) => ({
              key: `m-slot-${s.slot}`,
              animal: s.animal!,
              role: getSlotRoleLabel(s.slot, s.relation, s.animal?.sex ?? s.animal?.gender),
              levelIndex: s.generation,
              branch: s.branch,
              isRepeated: Boolean(s.repeated),
              x: 0,
              y: 0,
            })),
          });
        });
    }
    if (mode === 'descendants' || mode === 'full') {
      const startGen = mode === 'full' ? 1 : 0;
      descendantHierarchy.generations.slice(startGen, depthShown + 1).forEach((genList, idx) => {
        const gen = startGen + idx;
        const title = gen === 0 ? 'Ejemplar principal' : getGenerationLabel(gen, 'descendants') || `Generación ${gen}`;
        sections.push({
          id: `desc-${gen}`,
          title: `${title} (${genList.length})`,
          items: genList.map((a, i) => ({
            key: `m-desc-${gen}-${getAnimalNodeId(a) ?? i}`,
            animal: a,
            role: gen === 0 ? 'Ejemplar principal' : title,
            levelIndex: gen,
            branch: gen === 0 ? 'root' : undefined,
            x: 0,
            y: 0,
          })),
        });
      });
    }
    return sections;
  }, [mode, ancestorSlots, descendantHierarchy, depthShown]);

  const toggleSection = (id: string) => {
    setCollapsedGens((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <div className="space-y-4">
      {/* Vista Mobile First colapsable por generación (< md) */}
      <div className="md:hidden space-y-3">
        {mobileSections.map((section) => {
          const isCollapsed = Boolean(collapsedGens[section.id]);
          return (
            <div key={section.id} className="rounded-xl border border-border/70 bg-card/70 overflow-hidden">
              <button
                type="button"
                aria-expanded={!isCollapsed}
                onClick={() => toggleSection(section.id)}
                className="w-full min-h-[44px] px-4 py-2.5 flex items-center justify-between text-left bg-muted/35 hover:bg-muted/60 transition-colors"
              >
                <span className="text-xs font-bold text-foreground">{section.title}</span>
                {isCollapsed ? (
                  <ChevronRight className="h-4 w-4 text-muted-foreground" />
                ) : (
                  <ChevronDown className="h-4 w-4 text-muted-foreground" />
                )}
              </button>
              {!isCollapsed && (
                <div className="p-3 flex flex-col items-center gap-3">
                  {section.items.map((item) => (
                    <AnimalMiniCard
                      key={item.key}
                      animal={item.animal}
                      role={item.role}
                      levelIndex={item.levelIndex}
                      branch={item.branch}
                      isRepeated={item.isRepeated}
                      className="w-full max-w-xs"
                      onClick={() => onSelectAnimal(item.animal)}
                      onCenter={item.levelIndex > 0 ? () => onCenterAnimal(item.animal) : undefined}
                    />
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Lienzo SVG interactivo (>= md) */}
      <div className="hidden md:block w-full overflow-x-auto pb-4 pt-1 scrollbar-thin">
        <div
          className="relative mx-auto"
          style={{
            width: desktopLayout.width * zoomScale,
            height: desktopLayout.height * zoomScale,
          }}
        >
          <div
            style={{
              width: desktopLayout.width,
              height: desktopLayout.height,
              transform: `scale(${zoomScale})`,
              transformOrigin: 'top left',
              transition: 'transform 0.15s ease-out',
            }}
            className="relative"
          >
            {renderCurves(desktopLayout.curves, desktopLayout.width, desktopLayout.height)}

            {desktopLayout.nodes.map((node) => (
              <div
                key={node.key}
                style={{ left: node.x, top: node.y, width: CARD_W }}
                className="absolute"
              >
                <AnimalMiniCard
                  animal={node.animal}
                  role={node.role}
                  levelIndex={node.levelIndex}
                  branch={node.branch}
                  isRepeated={node.isRepeated}
                  className="w-full"
                  onClick={() => onSelectAnimal(node.animal)}
                  onCenter={node.levelIndex > 0 ? () => onCenterAnimal(node.animal) : undefined}
                />
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Leyenda */}
      <div className="flex flex-wrap items-center justify-center gap-4 p-3 rounded-xl bg-muted/25 border border-border/50 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-full bg-primary inline-block" />
          Ejemplar principal
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-full bg-sky-500 inline-block" />
          Línea paterna / Macho ♂
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-full bg-pink-500 inline-block" />
          Línea materna / Hembra ♀
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-full bg-amber-500 inline-block" />
          Ancestro repetido (consanguinidad)
        </span>
      </div>
    </div>
  );
};
