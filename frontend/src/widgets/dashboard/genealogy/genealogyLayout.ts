import type { AnimalTreeNode, PedigreeSlot } from '@/entities/animal/model/tree.types';
import {
  getAnimalNodeId,
  getGenerationLabel,
  getSlotRoleLabel,
} from '@/entities/animal/model/pedigreeHelpers';
import type { DescendantHierarchyResult } from '@/entities/animal/model/pedigreeEngine';

export const CARD_W = 224;
export const CARD_H = 132;
export const GAP_X = 24;
export const LEVEL_GAP_Y = 56;
export const PAD_X = 24;
export const PAD_Y = 20;

export interface PositionedNode {
  key: string;
  animal: AnimalTreeNode;
  role: string | null;
  levelIndex: number;
  branch?: 'root' | 'paternal' | 'maternal';
  isRepeated?: boolean;
  x: number;
  y: number;
}

export interface ConnectorCurve {
  key: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  relation: 'father' | 'mother';
}

export interface TreeLayoutResult {
  nodes: PositionedNode[];
  curves: ConnectorCurve[];
  width: number;
  height: number;
}

export function layoutAncestorTree(slots: PedigreeSlot[], startY = PAD_Y): TreeLayoutResult {
  if (slots.length === 0) {
    return { nodes: [], curves: [], width: CARD_W + PAD_X * 2, height: CARD_H + PAD_Y * 2 };
  }

  const bySlot = new Map<number, PedigreeSlot>();
  let maxGen = 0;
  for (const s of slots) {
    bySlot.set(s.slot, s);
    if (s.generation > maxGen) maxGen = s.generation;
  }

  const widthMemo = new Map<number, number>();
  const measureWidth = (slotNum: number): number => {
    if (widthMemo.has(slotNum)) return widthMemo.get(slotNum)!;
    const f = bySlot.has(slotNum * 2) ? measureWidth(slotNum * 2) : 0;
    const m = bySlot.has(slotNum * 2 + 1) ? measureWidth(slotNum * 2 + 1) : 0;
    const w = f && m ? f + GAP_X + m : Math.max(CARD_W, f || m);
    widthMemo.set(slotNum, w);
    return w;
  };

  const totalW = Math.max(CARD_W, measureWidth(1)) + PAD_X * 2;
  const nodes: PositionedNode[] = [];
  const curves: ConnectorCurve[] = [];

  const place = (slotNum: number, leftX: number, availW: number) => {
    const slot = bySlot.get(slotNum);
    if (!slot || !slot.animal) return;

    const rowFromTop = maxGen - slot.generation;
    const x = leftX + (availW - CARD_W) / 2;
    const y = startY + rowFromTop * (CARD_H + LEVEL_GAP_Y);

    nodes.push({
      key: `slot-${slot.slot}`,
      animal: slot.animal,
      role: getSlotRoleLabel(slot.slot, slot.relation, slot.animal.sex ?? slot.animal.gender),
      levelIndex: slot.generation,
      branch: slot.branch,
      isRepeated: Boolean(slot.repeated),
      x,
      y,
    });

    const fSlot = slotNum * 2;
    const mSlot = slotNum * 2 + 1;
    const hasF = bySlot.has(fSlot);
    const hasM = bySlot.has(mSlot);
    if (!hasF && !hasM) return;

    const childCenterX = x + CARD_W / 2;

    if (hasF && hasM) {
      const fW = measureWidth(fSlot);
      const mW = measureWidth(mSlot);
      const blockW = fW + GAP_X + mW;
      const startBlockX = leftX + (availW - blockW) / 2;
      place(fSlot, startBlockX, fW);
      place(mSlot, startBlockX + fW + GAP_X, mW);

      const fNode = nodes.find((n) => n.key === `slot-${fSlot}`);
      const mNode = nodes.find((n) => n.key === `slot-${mSlot}`);
      if (fNode) {
        curves.push({
          key: `e-${fSlot}-${slotNum}`,
          x1: fNode.x + CARD_W / 2,
          y1: fNode.y + CARD_H,
          x2: childCenterX,
          y2: y,
          relation: 'father',
        });
      }
      if (mNode) {
        curves.push({
          key: `e-${mSlot}-${slotNum}`,
          x1: mNode.x + CARD_W / 2,
          y1: mNode.y + CARD_H,
          x2: childCenterX,
          y2: y,
          relation: 'mother',
        });
      }
    } else {
      const singleSlot = hasF ? fSlot : mSlot;
      const rel: 'father' | 'mother' = hasF ? 'father' : 'mother';
      place(singleSlot, leftX, availW);
      const pNode = nodes.find((n) => n.key === `slot-${singleSlot}`);
      if (pNode) {
        curves.push({
          key: `e-${singleSlot}-${slotNum}`,
          x1: pNode.x + CARD_W / 2,
          y1: pNode.y + CARD_H,
          x2: childCenterX,
          y2: y,
          relation: rel,
        });
      }
    }
  };

  place(1, PAD_X, totalW - PAD_X * 2);
  const height = startY + (maxGen + 1) * CARD_H + maxGen * LEVEL_GAP_Y + PAD_Y;
  return { nodes, curves, width: totalW, height };
}

export function layoutDescendantTree(
  hierarchy: DescendantHierarchyResult,
  depthLimit: number,
  rootId: number,
  startY = PAD_Y,
): TreeLayoutResult {
  const generations = hierarchy.generations.slice(0, Math.max(1, depthLimit + 1));
  if (generations.length === 0) {
    return { nodes: [], curves: [], width: CARD_W + PAD_X * 2, height: CARD_H + PAD_Y * 2 };
  }

  const maxRowLen = Math.max(...generations.map((g) => g.length));
  const totalW = Math.max(CARD_W, maxRowLen * CARD_W + Math.max(0, maxRowLen - 1) * GAP_X) + PAD_X * 2;
  const nodes: PositionedNode[] = [];
  const posById = new Map<number, PositionedNode>();

  generations.forEach((gen, genIdx) => {
    const rowW = gen.length * CARD_W + Math.max(0, gen.length - 1) * GAP_X;
    const rowStartX = (totalW - rowW) / 2;
    const y = startY + genIdx * (CARD_H + LEVEL_GAP_Y);

    gen.forEach((animal, idx) => {
      const id = getAnimalNodeId(animal) ?? idx;
      const pNode: PositionedNode = {
        key: `desc-${genIdx}-${id}`,
        animal,
        role:
          genIdx === 0
            ? 'Ejemplar principal'
            : getGenerationLabel(genIdx, 'descendants')?.replace(/s$/, '') || `Gen ${genIdx}`,
        levelIndex: genIdx,
        branch: id === rootId ? 'root' : undefined,
        x: rowStartX + idx * (CARD_W + GAP_X),
        y,
      };
      nodes.push(pNode);
      if (!posById.has(id)) posById.set(id, pNode);
    });
  });

  const curves: ConnectorCurve[] = [];
  for (const link of hierarchy.links) {
    const parent = posById.get(link.fromId);
    const child = posById.get(link.toId);
    if (!parent || !child) continue;
    curves.push({
      key: `dl-${link.fromId}-${link.toId}-${link.relation}`,
      x1: parent.x + CARD_W / 2,
      y1: parent.y + CARD_H,
      x2: child.x + CARD_W / 2,
      y2: child.y,
      relation: link.relation,
    });
  }

  const height = startY + generations.length * CARD_H + Math.max(0, generations.length - 1) * LEVEL_GAP_Y + PAD_Y;
  return { nodes, curves, width: totalW, height };
}

export function layoutFullGenealogyTree(
  ancestorSlots: PedigreeSlot[],
  descendantHierarchy: DescendantHierarchyResult,
  depthShown: number,
  rootId: number,
): TreeLayoutResult {
  const anc = layoutAncestorTree(ancestorSlots);
  const rootNodeInAnc = anc.nodes.find((n) => n.key === 'slot-1');
  const descOnlyGens = descendantHierarchy.generations.slice(1, depthShown + 1);
  if (descOnlyGens.length === 0) return anc;

  const descLayout = layoutDescendantTree(
    descendantHierarchy,
    depthShown,
    rootId,
    rootNodeInAnc ? rootNodeInAnc.y : PAD_Y,
  );
  const width = Math.max(anc.width, descLayout.width);
  const ancShiftX = (width - anc.width) / 2;
  const descShiftX = (width - descLayout.width) / 2;

  const nodes: PositionedNode[] = [
    ...anc.nodes.map((n) => ({ ...n, x: n.x + ancShiftX })),
    ...descLayout.nodes
      .filter((n) => n.levelIndex > 0)
      .map((n) => ({ ...n, x: n.x + descShiftX })),
  ];

  const curves: ConnectorCurve[] = [
    ...anc.curves.map((c) => ({
      ...c,
      x1: c.x1 + ancShiftX,
      x2: c.x2 + ancShiftX,
    })),
    ...descLayout.curves.map((c) => {
      const isFromRoot = rootNodeInAnc && Math.abs(c.y1 - (rootNodeInAnc.y + CARD_H)) < 2;
      return {
        ...c,
        x1: isFromRoot && rootNodeInAnc ? rootNodeInAnc.x + ancShiftX + CARD_W / 2 : c.x1 + descShiftX,
        x2: c.x2 + descShiftX,
      };
    }),
  ];

  return { nodes, curves, width, height: Math.max(anc.height, descLayout.height) };
}
