import React from "react";
import type {
  AnimalTreeEdgeExamples,
  AnimalTreeGraph,
  AnimalTreeSummary,
} from "@/entities/animal/model/tree.types";
import type { AnimalGenealogy } from "@/entities/animal/model/treeGenealogy";
import { UnifiedGenealogyModal } from "./genealogy";

interface GeneticTreeModalProps {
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
  dependencyInfo?: Pick<AnimalGenealogy, "has_parents" | "father_id" | "mother_id"> | null;
  treeError?: string | null;
  onEditAnimal?: (animal: any) => void;
  onNavigateToAnimal?: (animal: any) => void;
  onOpenDescendantsTreeForAnimal?: (animal: any) => void;
}

const GeneticTreeModal: React.FC<GeneticTreeModalProps> = ({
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
  onOpenDescendantsTreeForAnimal,
}) => (
  <UnifiedGenealogyModal
    isOpen={isOpen}
    onClose={onClose}
    initialTab="ancestors"
    animal={animal}
    levels={levels}
    graph={graph}
    ancestorsGraph={graph}
    counts={counts}
    onLoadMore={onLoadMore}
    loadingMore={loadingMore}
    treeError={treeError}
    onEditAnimal={onEditAnimal}
    onNavigateToAnimal={onNavigateToAnimal}
    onOpenDescendantsTreeForAnimal={onOpenDescendantsTreeForAnimal}
  />
);

export default GeneticTreeModal;
