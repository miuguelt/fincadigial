import { renderHook, act } from '@testing-library/react';
import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import { useOfflineSync } from '@/shared/hooks/useOfflineSync';
import { offlineQueue } from '@/shared/api/offline/offlineQueue';
import * as sessionModule from '@/shared/api/client/session';

vi.mock('@/shared/api/client/session', () => ({
  hasClientSession: vi.fn(),
}));

describe('useOfflineSync', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.clearAllMocks();
    vi.spyOn(offlineQueue, 'getPendingCount').mockResolvedValue(0);
    vi.spyOn(offlineQueue, 'getStatusCounts').mockResolvedValue({
      pending: 0,
      failed: 0,
      syncing: false,
    });
    vi.spyOn(offlineQueue, 'resetStuckOperations').mockResolvedValue(0);
    vi.spyOn(offlineQueue, 'syncQueue').mockResolvedValue(undefined);
    vi.spyOn(offlineQueue, 'onSyncResult').mockReturnValue(() => {});
    window.history.pushState({}, '', '/dashboard');
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('no debe ejecutar resetStuckOperations ni syncQueue cuando no hay sesión autenticada', async () => {
    vi.mocked(sessionModule.hasClientSession).mockReturnValue(false);

    const { result } = renderHook(() => useOfflineSync());

    await act(async () => {
      await result.current.syncNow();
    });

    window.dispatchEvent(new Event('online'));
    window.dispatchEvent(new Event('focus'));
    document.dispatchEvent(new Event('visibilitychange'));

    await act(async () => {
      vi.advanceTimersByTime(600);
    });

    expect(offlineQueue.resetStuckOperations).not.toHaveBeenCalled();
    expect(offlineQueue.syncQueue).not.toHaveBeenCalled();
  });

  it('no debe sincronizar en la ruta pública /login aunque exista sesión previa', async () => {
    vi.mocked(sessionModule.hasClientSession).mockReturnValue(true);
    window.history.pushState({}, '', '/login');

    const { result } = renderHook(() => useOfflineSync());

    await act(async () => {
      await result.current.syncNow();
    });

    window.dispatchEvent(new Event('focus'));
    await act(async () => {
      vi.advanceTimersByTime(500);
    });

    expect(offlineQueue.resetStuckOperations).not.toHaveBeenCalled();
    expect(offlineQueue.syncQueue).not.toHaveBeenCalled();
  });

  it('debe sincronizar con sesión activa y aplicar debounce entre focus y visibilitychange', async () => {
    vi.mocked(sessionModule.hasClientSession).mockReturnValue(true);
    Object.defineProperty(document, 'visibilityState', {
      configurable: true,
      get: () => 'visible',
    });

    renderHook(() => useOfflineSync());

    // Disparar focus y visibilitychange seguidos debe consolidarse en una sola llamada
    window.dispatchEvent(new Event('focus'));
    document.dispatchEvent(new Event('visibilitychange'));

    await act(async () => {
      vi.advanceTimersByTime(350);
    });

    expect(offlineQueue.resetStuckOperations).toHaveBeenCalledTimes(1);
    expect(offlineQueue.syncQueue).toHaveBeenCalledTimes(1);
  });
});
