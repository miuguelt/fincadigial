import type { DependencyCheckResult } from '../dependencyCheck.types';

interface CacheEntry {
  result: DependencyCheckResult;
  timestamp: number;
}

class DependencyCache {
  private cache = new Map<string, CacheEntry>();
  private readonly TTL = 60000; // 60 segundos para animales

  private getKey(entityType: string, entityId: number): string {
    return `${entityType}:${entityId}`;
  }

  get(entityType: string, entityId: number): DependencyCheckResult | null {
    const key = this.getKey(entityType, entityId);
    const entry = this.cache.get(key);
    if (!entry) return null;

    if (Date.now() - entry.timestamp > this.TTL) {
      this.cache.delete(key);
      return null;
    }

    return entry.result;
  }

  set(entityType: string, entityId: number, result: DependencyCheckResult): void {
    const key = this.getKey(entityType, entityId);
    this.cache.set(key, {
      result,
      timestamp: Date.now(),
    });
  }

  clear(): void {
    this.cache.clear();
  }

  clearEntity(entityType: string, entityId: number): void {
    const key = this.getKey(entityType, entityId);
    this.cache.delete(key);
  }

  size(): number {
    return this.cache.size;
  }
}

export const dependencyCache = new DependencyCache();

/**
 * Limpia la caché de dependencias para un animal específico.
 * Útil para animales recién creados para evitar dependencias falsas.
 */
export function clearAnimalDependencyCache(animalId: number): void {
  console.log(`[clearAnimalDependencyCache] Limpiando caché para animal ID: ${animalId}`);
  dependencyCache.clearEntity('animal', animalId);
}

/**
 * Limpia toda la caché de dependencias.
 */
export function clearDependencyCache(): void {
  dependencyCache.clear();
}
