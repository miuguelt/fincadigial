import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getIndexedDBCache, setIndexedDBCache } from './indexedDBCache';

describe('indexedDBCache resiliencia offline y Lie-Fi', () => {
  const store = new Map<string, any>();

  beforeEach(() => {
    store.clear();
    const fakeIdb = {
      open: vi.fn(() => {
        const req: any = {
          onupgradeneeded: null,
          onsuccess: null,
          onerror: null,
          result: {
            objectStoreNames: { contains: () => true },
            createObjectStore: vi.fn(() => ({ createIndex: vi.fn() })),
            close: vi.fn(),
            transaction: () => ({
              objectStore: () => ({
                put: (entry: any) => {
                  store.set(entry.key, entry);
                  const r: any = {};
                  queueMicrotask(() => r.onsuccess?.());
                  return r;
                },
                get: (key: string) => {
                  const r: any = { result: store.get(key) };
                  queueMicrotask(() => r.onsuccess?.());
                  return r;
                },
                delete: (key: string) => {
                  store.delete(key);
                  const r: any = {};
                  queueMicrotask(() => r.onsuccess?.());
                  return r;
                },
              }),
            }),
          },
        };
        queueMicrotask(() => req.onsuccess?.());
        return req;
      }),
    };
    vi.stubGlobal('indexedDB', fakeIdb);
    Object.defineProperty(navigator, 'onLine', {
      configurable: true,
      get: () => true,
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('conserva datos vencidos por TTL en línea para respaldo ante señal débil (Lie-Fi)', async () => {
    const now = Date.now();
    vi.spyOn(Date, 'now').mockReturnValue(now - 30_000);
    await setIndexedDBCache('http-cache:test', { items: [1, 2] }, 10_000);

    vi.spyOn(Date, 'now').mockReturnValue(now);
    const normalOnline = await getIndexedDBCache('http-cache:test', { allowStaleWhenOffline: true });
    expect(normalOnline).toBeNull();

    const staleFallback = await getIndexedDBCache('http-cache:test', {
      allowStaleWhenOffline: true,
      forceStale: true,
    });
    expect(staleFallback).toEqual({ items: [1, 2] });
  });
});
