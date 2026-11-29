import { getAnimalLabel } from '@/entities/animal/lib/animalHelpers';
import type { AnimalTreeGraph, AnimalTreeNode, PedigreeBranch } from './tree.types';

/** Extrae un ID entero positivo válido de un nodo o referencia animal. */
export function getAnimalNodeId(node: Partial<AnimalTreeNode> | null | undefined): number | undefined {
  if (!node) return undefined;
  const raw = node.id ?? node.idAnimal ?? node.animal_id;
  const parsed = Number(raw);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : undefined;
}

/** Extrae el ID válido del padre desde cualquier alias soportado. */
export function getNodeFatherId(node: any): number | undefined {
  const raw = node?.idFather ?? node?.father_id ?? node?.father?.id ?? node?.father?.idAnimal;
  const parsed = Number(raw);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : undefined;
}

/** Extrae el ID válido de la madre desde cualquier alias soportado. */
export function getNodeMotherId(node: any): number | undefined {
  const raw = node?.idMother ?? node?.mother_id ?? node?.mother?.id ?? node?.mother?.idAnimal;
  const parsed = Number(raw);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : undefined;
}

/** Extrae el sexo normalizado del nodo ('Macho' | 'Hembra' | undefined). */
export function getNodeSex(node: any): 'Macho' | 'Hembra' | undefined {
  const raw = String(node?.sex ?? node?.gender ?? '').trim().toLowerCase();
  if (raw === 'macho' || raw === 'm' || raw === 'male') return 'Macho';
  if (raw === 'hembra' || raw === 'f' || raw === 'female') return 'Hembra';
  return undefined;
}

/** Obtiene el nombre legible de la raza del ejemplar. */
export function getNodeBreedName(node: any): string | null {
  if (!node) return null;
  if (typeof node.breed === 'string' && node.breed.trim()) return node.breed.trim();
  if (node.breed && typeof node.breed === 'object' && node.breed.name) return String(node.breed.name);
  if (typeof node.breed_name === 'string' && node.breed_name.trim()) return node.breed_name.trim();
  return null;
}

/** Obtiene la URL de imagen principal sin disparar consultas adicionales. */
export function getNodeImageUrl(node: any): string | null {
  if (!node) return null;
  if (typeof node.primary_image_url === 'string' && node.primary_image_url.trim()) {
    return node.primary_image_url.trim();
  }
  const first = Array.isArray(node.images) ? node.images[0] : Array.isArray(node.photos) ? node.photos[0] : null;
  if (typeof first === 'string' && first.trim()) return first.trim();
  if (first && typeof first === 'object' && typeof first.url === 'string' && first.url.trim()) {
    return first.url.trim();
  }
  return null;
}

/** Formatea el subtítulo del encabezado con registro, nombre y raza. */
export function formatAnimalSubtitle(node: any): string {
  if (!node) return 'Consulta de árbol genealógico';
  const record = getAnimalLabel(node) || 'Sin registro';
  const name = typeof node.name === 'string' && node.name.trim() && node.name.trim() !== record ? node.name.trim() : null;
  const breed = getNodeBreedName(node);
  const parts = [record];
  if (name) parts.push(name);
  if (breed) parts.push(breed);
  return parts.join(' · ');
}

/** Calcula la generación (0 = raíz) a partir de una ranura Ahnentafel. */
export function getSlotGeneration(slot: number): number {
  if (slot <= 1) return 0;
  return Math.floor(Math.log2(slot));
}

/** Determina de manera determinista la rama ('root' | 'paternal' | 'maternal') desde la ranura Ahnentafel. */
export function getSlotBranch(slot: number): PedigreeBranch {
  if (slot <= 1) return 'root';
  let cursor = slot;
  while (cursor > 3) {
    cursor = Math.floor(cursor / 2);
  }
  return cursor === 2 ? 'paternal' : 'maternal';
}

/** Etiqueta de generación en español de Colombia. */
export function getGenerationLabel(generation: number, mode: 'ancestors' | 'descendants'): string | null {
  if (generation === 0) return null;
  if (mode === 'ancestors') {
    switch (generation) {
      case 1: return 'Padres';
      case 2: return 'Abuelos';
      case 3: return 'Bisabuelos';
      case 4: return 'Tatarabuelos';
      case 5: return 'Trastatarabuelos';
      default: return `Generación ${generation}`;
    }
  }
  switch (generation) {
    case 1: return 'Crías (Hijos)';
    case 2: return 'Nietos';
    case 3: return 'Bisnietos';
    case 4: return 'Tataranietos';
    case 5: return 'Trastataranietos';
    default: return `Generación ${generation}`;
  }
}

/** Etiqueta exacta del rol genealógico a partir de ranura Ahnentafel y sexo/relación. */
export function getSlotRoleLabel(slot: number, relation: 'root' | 'father' | 'mother', sex?: string | null): string {
  if (slot <= 1 || relation === 'root') return 'Ejemplar principal';
  const gen = getSlotGeneration(slot);
  const branch = getSlotBranch(slot);
  const isFather = relation === 'father' || (relation !== 'mother' && sex === 'Macho');
  const branchMale = branch === 'paternal' ? 'paterno' : 'materno';
  const branchFemale = branch === 'paternal' ? 'paterna' : 'materna';

  if (gen === 1) return isFather ? 'Padre' : 'Madre';
  if (gen === 2) return isFather ? `Abuelo ${branchMale}` : `Abuela ${branchFemale}`;
  if (gen === 3) return isFather ? `Bisabuelo ${branchMale}` : `Bisabuela ${branchFemale}`;
  if (gen === 4) return isFather ? `Tatarabuelo ${branchMale}` : `Tatarabuela ${branchFemale}`;
  if (gen === 5) return isFather ? `Trastatarabuelo ${branchMale}` : `Trastatarabuela ${branchFemale}`;
  return isFather ? `Ancestro Gen ${gen}` : `Ancestra Gen ${gen}`;
}

/** Construye un índice de nodos normalizados desde el grafo. */
export function indexGraphNodes(graph: AnimalTreeGraph | null | undefined): Record<number, AnimalTreeNode> {
  if (!graph?.nodes) return {};
  const map: Record<number, AnimalTreeNode> = {};
  for (const [key, raw] of Object.entries(graph.nodes)) {
    const id = getAnimalNodeId(raw) ?? Number(key);
    if (Number.isInteger(id) && id > 0) {
      map[id] = { ...raw, id };
    }
  }
  return map;
}
