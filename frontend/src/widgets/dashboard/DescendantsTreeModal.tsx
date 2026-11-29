import React from "react";
import type {
  AnimalTreeEdgeExamples,
  AnimalTreeGraph,
  AnimalTreeSummary,
} from "@/entities/animal/model/tree.types";
import type { AnimalGenealogy } from "@/entities/animal/model/treeGenealogy";
import { UnifiedGenealogyModal } from "./genealogy";

interface DescendantsTreeModalProps {
  isOpen: boolean;
  onClose: () => void;
  animal: any | null;
  levels: any[][];
  graph?: AnimalTreeGraph | null;
  counts?: { nodes: number; edges: number };
  onLoadMore?: () => void | Promise<void>;
  loadingMore?: boolean;
  summary?: AnimalTreeSummary;
  edgeExamples?: AnimalTreeEdgeExamples;
  dependencyInfo?: Pick<
    AnimalGenealogy,
    "has_children" | "children_as_father" | "children_as_mother" | "total_children"
  > | null;
  treeError?: string | null;
  onEditAnimal?: (animal: any) => void;
  onNavigateToAnimal?: (animal: any) => void;
  onOpenAncestorsTreeForAnimal?: (animal: any) => void;
}

const DescendantsTreeModal: React.FC<DescendantsTreeModalProps> = ({
  isOpen,
  onClose,
  animal,
  levels,
  graph,
  counts,
  onLoadMore,
  loadingMore,
  treeError,
  onEditAnimal,
  onNavigateToAnimal,
  onOpenAncestorsTreeForAnimal,
}) => (
  <UnifiedGenealogyModal
    isOpen={isOpen}
    onClose={onClose}
    initialTab="descendants"
    animal={animal}
    levels={levels}
    graph={graph}
    descendantsGraph={graph}
    counts={counts}
    onLoadMore={onLoadMore}
    loadingMore={loadingMore}
    treeError={treeError}
    onEditAnimal={onEditAnimal}
    onNavigateToAnimal={onNavigateToAnimal}
    onOpenAncestorsTreeForAnimal={onOpenAncestorsTreeForAnimal}
  />
);

export default DescendantsTreeModal;
