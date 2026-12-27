export {
  validateAndFilterDependencies,
  type DependencyCheckResult,
} from '../dependencyCheck.types';

export function formatMoreText(count: number, shown: number): string {
  return count > shown ? ` y ${count - shown} más` : '';
}

export function formatDatedIdSample(
  item: Record<string, any>,
  dateField: string
): string {
  const rawDate = item[dateField];
  const date = rawDate ? new Date(rawDate).toLocaleDateString('es-CO') : 'Sin fecha';
  return `${date} (ID ${item.id})`;
}

export function filterActiveItems(items: any[], type: string): any[] {
  if (!Array.isArray(items)) return [];

  const activeItems = items.filter((item) => {
    if (item.deleted_at) return false;
    if (item.status === 'deleted' || item.status === 'inactive') return false;
    return true;
  });

  if (items.length !== activeItems.length) {
    console.log(
      `[checkAnimalDependencies] 🧹 Filtrados ${items.length - activeItems.length} items eliminados (soft-deleted) de tipo ${type}`
    );
  }

  return activeItems;
}
