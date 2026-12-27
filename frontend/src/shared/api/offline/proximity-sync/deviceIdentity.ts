const DEVICE_ID_STORAGE_KEY = 'villaluz_device_id';

/** Obtiene o genera un identificador estable de dispositivo persistido en localStorage. */
export function resolveOrCreateDeviceId(): string {
  try {
    const existing = localStorage.getItem(DEVICE_ID_STORAGE_KEY);
    if (existing) return existing;
    const generated = `dev-${
      crypto.randomUUID?.() ||
      `${Date.now().toString(36)}-${Math.random().toString(36).substring(2, 9)}`
    }`;
    localStorage.setItem(DEVICE_ID_STORAGE_KEY, generated);
    return generated;
  } catch {
    return `dev-${Date.now().toString(36)}-${Math.random().toString(36).substring(2, 9)}`;
  }
}

/** Construye el nombre visible del nodo local en la red de proximidad. */
export function buildDeviceName(deviceId: string): string {
  return `VillaLuz-${deviceId.slice(-4)}`;
}
