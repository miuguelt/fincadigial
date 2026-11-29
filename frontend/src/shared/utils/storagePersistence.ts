/**
 * Utilidad para asegurar que el almacenamiento local (IndexedDB) sea persistente
 * y no sea purgado por el navegador (especialmente en iOS/Safari).
 */

export async function initStoragePersistence(): Promise<boolean> {
  if (typeof navigator === 'undefined' || !navigator.storage || !navigator.storage.persist) {
    return false;
  }

  try {
    // 1. Verificar si ya es persistente
    const isPersisted = await navigator.storage.persisted();
    if (isPersisted) {
      return true;
    }

    // 2. Solicitar persistencia
    // Esto suele requerir que el sitio esté instalado como PWA o tenga interacción del usuario
    const persisted = await navigator.storage.persist();

    // 3. Consultar estimación de cuota para validar acceso al API sin ruido en consola
    if (navigator.storage.estimate) {
      await navigator.storage.estimate();
    }

    return persisted;
  } catch (err) {
    console.error('[Storage] Error al inicializar persistencia:', err);
    return false;
  }
}
