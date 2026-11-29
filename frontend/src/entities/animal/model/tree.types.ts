export type TreeRelation = 'father' | 'mother';

export type PedigreeBranch = 'root' | 'paternal' | 'maternal';

export interface AnimalTreeBreed {
  id: number;
  name: string;
}

export interface AnimalTreeNode {
  id: number;
  idAnimal?: number;
  animal_id?: number;
  record?: string;
  name?: string | null;
  birth_date?: string | null;
  sex?: string | null; // "Macho" | "Hembra" | otros
  gender?: string | null;
  breeds_id?: number | null;
  breed_id?: number | null;
  breed?: AnimalTreeBreed | string | null;
  breed_name?: string | null;
  status?: string | null;
  primary_image_url?: string | null;
  images?: Array<{ url?: string } | string>;
  idFather?: number | null;
  father_id?: number | null;
  idMother?: number | null;
  mother_id?: number | null;
  idFatherFather?: number | null;
  idFatherMother?: number | null;
  idMotherFather?: number | null;
  idMotherMother?: number | null;
}

export interface PedigreeSlot {
  slot: number;
  animal_id: number;
  generation: number;
  branch: PedigreeBranch;
  relation: 'root' | TreeRelation;
  parent_slot?: number | null;
  repeated?: boolean;
  animal?: AnimalTreeNode;
}

export interface AnimalTreeMetrics {
  completeness_pct: number | null;
  unique_count: number;
  total_slots_filled: number;
  total_slots_expected: number;
  inbreeding_coefficient: number;
  repeated_ancestor_ids: number[];
  has_consanguinity: boolean;
  cycle_detected?: boolean;
}

export interface AnimalTreeEdge {
  from: number; // origen de la relación (p.ej., padre/madre)
  to: number;   // destino de la relación (p.ej., hijo)
  relation: TreeRelation;
}

// Campos adicionales provistos por el backend para resúmenes y ejemplos
export interface AnimalTreeSummary {
  text?: string; // texto preformateado para mostrar directamente en UI
  sex: { Macho: number; Hembra: number; Unknown: number };
  species: Record<string, number>; // species_id -> cantidad, o "Unknown"
  relations: { father: number; mother: number };
}

export interface AnimalTreeEdgeExample {
  from: number;
  to: number;
  relation: TreeRelation; // 'father' | 'mother'
}

export interface AnimalTreeEdgeExamples {
  bySex: { Macho: AnimalTreeEdgeExample[]; Hembra: AnimalTreeEdgeExample[]; Unknown: AnimalTreeEdgeExample[] };
  bySpecies: Record<string, AnimalTreeEdgeExample[]>; // species_id -> ejemplos
}

export interface AnimalTreeGraph {
  rootId: number;
  nodes: Record<number, AnimalTreeNode>;
  edges: AnimalTreeEdge[];
  depth: number; // profundidad alcanzada por el backend al generar el grafo
  counts: { nodes: number; edges: number };
  generated_at: number; // timestamp UNIX
  type?: 'ancestors' | 'descendants';
  summary?: AnimalTreeSummary;
  edge_examples?: AnimalTreeEdgeExamples;
  pedigree_slots?: Record<string, PedigreeSlot> | PedigreeSlot[];
  metrics?: AnimalTreeMetrics;
  has_more?: boolean;
  truncated?: boolean;
}

export interface TreeQueryParams {
  animal_id: number;
  max_depth?: number; // default 5
  fields?: string;    // lista separada por comas (id,record,sex,...)
  cache_bust?: number;
}

export interface TreeLoadMoreOptions {
  increment?: number; // niveles adicionales a cargar
  fields?: string;    // campos a solicitar en la expansión
}

export const DEFAULT_TREE_FIELDS =
  'id,record,name,birth_date,sex,status,breeds_id,breed,primary_image_url,idFather,idMother,idFatherFather,idFatherMother,idMotherFather,idMotherMother';
