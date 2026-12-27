import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockSendChat = vi.fn().mockResolvedValue(undefined);
const mockAddOperation = vi.fn().mockResolvedValue(undefined);
const mockSyncQueue = vi.fn().mockResolvedValue(undefined);
const mockLanDiscover = vi.fn().mockResolvedValue([]);
const mockLanSend = vi.fn().mockResolvedValue({ accepted: true });
const mockLanPull = vi.fn().mockResolvedValue({ data: { operations: [], next_cursor: 42 } });
const mockBuildPacket = vi.fn().mockResolvedValue({
  deviceId: 'dev-test-0001',
  fincaId: 7,
  operations: [{ operation_id: 'op-1' }],
});

vi.mock('./OfflineChatService', () => ({
  OfflineChatService: {
    send: (...args: unknown[]) => mockSendChat(...args),
  },
}));

vi.mock('./offlineQueue', () => ({
  offlineQueue: {
    addOperation: (...args: unknown[]) => mockAddOperation(...args),
    syncQueue: (...args: unknown[]) => mockSyncQueue(...args),
    getPendingOperations: vi.fn().mockResolvedValue([]),
    hasOperation: vi.fn().mockResolvedValue(false),
  },
}));

vi.mock('./transports/LanNodeTransport', () => ({
  LanNodeTransport: class {
    constructor(public endpoint?: string) {}
    discover = (...args: unknown[]) => mockLanDiscover(...args);
    send = (...args: unknown[]) => mockLanSend(...args);
    pull = (...args: unknown[]) => mockLanPull(...args);
  },
}));

vi.mock('./ruralSync.service', () => ({
  ruralSyncService: {
    buildPacket: (...args: unknown[]) => mockBuildPacket(...args),
  },
}));

vi.mock('./transports/WebRtcLanSignaling', () => ({
  lanSignaling: {
    getPeers: vi.fn().mockResolvedValue([]),
  },
}));

import {
  ProximitySyncService,
  proximitySync,
  type DiscoveredPeer,
} from './ProximitySyncService';

describe('ProximitySyncService (fachada modular)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  it('expone el singleton, estado inicial y suscripciones con desuscripción', async () => {
    expect(proximitySync).toBeInstanceOf(ProximitySyncService);

    const service = new ProximitySyncService();
    const state = service.getSyncState();
    expect(state).toEqual({
      lastSyncAt: null,
      messagesSent: 0,
      messagesReceived: 0,
      conflictsResolved: 0,
      isSyncing: false,
    });
    expect(service.getDiscoveredPeers()).toEqual([]);
    expect(service.getPresenceMap().size).toBe(0);

    const statusSpy = vi.fn();
    const unsubscribe = service.onStatusUpdate(statusSpy);
    await service.initialize();
    expect(statusSpy).toHaveBeenCalledTimes(1);

    unsubscribe();
    await service.initialize();
    expect(statusSpy).toHaveBeenCalledTimes(1);
  });

  it('retorna false en sendMessageToPeer y syncWithPeer para peers desconocidos', async () => {
    const service = new ProximitySyncService();
    expect(await service.sendMessageToPeer('no-existe', 'hola')).toBe(false);
    expect(await service.syncWithPeer('no-existe')).toBe(false);
  });

  it('enruta mensajes de peers con userId a OfflineChatService cuando hay sesión', async () => {
    localStorage.setItem(
      'auth:user',
      JSON.stringify({ user: { id: 10, fullname: 'Operario Campo' } }),
    );
    const service = new ProximitySyncService();
    const peer: DiscoveredPeer = {
      id: 'device-peer-22',
      name: 'Tablet Potrero',
      userId: 22,
      deviceId: 'peer-22',
      lastSeen: new Date(),
      connectionType: 'mdns',
      isConnected: true,
      pendingSync: 0,
    };

    (service as unknown as { discoveredPeers: Map<string, DiscoveredPeer> }).discoveredPeers.set(
      peer.id,
      peer,
    );

    expect(service.getPresenceMap().get(22)).toEqual({
      name: 'Tablet Potrero',
      isNearby: true,
    });

    const sent = await service.sendMessageToPeer(peer.id, 'Revisar bebedero', 'alert');
    expect(sent).toBe(true);
    expect(mockSendChat).toHaveBeenCalledWith(
      10,
      'Operario Campo',
      22,
      '[🚨 ALERTA] Revisar bebedero',
    );
  });

  it('sincroniza peers LAN aislando el cursor por fincaId y dispositivo', async () => {
    localStorage.setItem('villaluz_finca_id', '7');
    const service = new ProximitySyncService();
    const peer: DiscoveredPeer = {
      id: 'lan-node-1',
      name: 'Nodo Corral',
      deviceId: 'lan-node-1',
      lastSeen: new Date(),
      connectionType: 'mdns',
      isConnected: false,
      pendingSync: 1,
      endpoint: 'http://192.168.1.50:8092',
    };
    (service as unknown as { discoveredPeers: Map<string, DiscoveredPeer> }).discoveredPeers.set(
      peer.id,
      peer,
    );

    const completeSpy = vi.fn();
    service.onSyncComplete(completeSpy);

    const ok = await service.syncWithPeer(peer.id);
    expect(ok).toBe(true);
    expect(mockBuildPacket).toHaveBeenCalledWith(7);
    expect(mockLanPull).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'lan-node-1', kind: 'lan' }),
      'dev-test-0001',
      7,
      0,
    );
    expect(
      localStorage.getItem('villaluz_lan_cursor:http://192.168.1.50:8092:7:dev-test-0001'),
    ).toBe('42');
    expect(mockSyncQueue).toHaveBeenCalledTimes(1);
    expect(completeSpy).toHaveBeenCalledWith({ peerId: 'lan-node-1', opsSynced: 1 });
  });
});
