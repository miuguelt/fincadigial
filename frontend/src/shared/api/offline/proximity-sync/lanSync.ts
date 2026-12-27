import { offlineQueue, type QueuedOperation } from '../offlineQueue';
import { lanSignaling } from '../transports/WebRtcLanSignaling';
import type { DiscoveredPeer, ProximityRuntimeContext } from './types';

interface PulledLanOperation {
  operation_id?: string;
  id?: string | number;
  created_at_device?: string;
  created_at?: string;
  operation?: string;
  url?: string;
  entity_type?: string;
  entity_id?: string;
  payload?: unknown;
  base_version?: number;
  logical_clock?: number;
  priority?: number;
  origin_device_id?: string;
}

const METHOD_BY_OPERATION: Record<string, QueuedOperation['method']> = {
  create: 'POST',
  update: 'PUT',
  patch: 'PATCH',
  delete: 'DELETE',
};

/** Descubre nodos LAN (store-and-forward) y dispositivos de la misma finca. */
export async function scanLanNodes(ctx: ProximityRuntimeContext): Promise<void> {
  try {
    const { LanNodeTransport } = await import('../transports/LanNodeTransport');
    const lan = new LanNodeTransport();
    const peers = await lan.discover();

    for (const peer of peers) {
      if (!ctx.discoveredPeers.has(peer.id)) {
        const discoveredPeer: DiscoveredPeer = {
          id: peer.id,
          name: peer.name,
          deviceId: peer.id,
          lastSeen: new Date(peer.lastSeenAt || Date.now()),
          connectionType: 'mdns',
          isConnected: false,
          pendingSync: 0,
          endpoint: peer.endpoint,
        };
        ctx.discoveredPeers.set(peer.id, discoveredPeer);
        ctx.notifyPeerDiscovered(discoveredPeer);
        ctx.notifyStatusUpdate(`Nodo LAN detectado: ${peer.name}`, 'success');
      }
      const knownPeer = ctx.discoveredPeers.get(peer.id);
      if (knownPeer && !knownPeer.isConnected) {
        knownPeer.lastSeen = new Date();
        void ctx.syncWithPeer(knownPeer.id);
      }
    }
    await scanNearbyAppDevices(ctx);
  } catch (error) {
    console.warn('[VLMSP] Error escaneando nodos LAN:', error);
  }
}

/** Descubre otros teléfonos o equipos con la app abierta en la misma finca. */
export async function scanNearbyAppDevices(
  ctx: ProximityRuntimeContext,
): Promise<void> {
  const fincaId = Number(localStorage.getItem('villaluz_finca_id')) || 0;
  if (!fincaId) return;
  const peers = await lanSignaling.getPeers(fincaId, ctx.deviceId);
  for (const peer of peers) {
    const id = `device-${peer.device_id}`;
    const existing = ctx.discoveredPeers.get(id);
    if (existing) {
      existing.lastSeen = new Date(
        Date.now() - Math.max(0, peer.seconds_ago) * 1000,
      );
      existing.userId = peer.user_id ?? undefined;
      continue;
    }
    const discovered: DiscoveredPeer = {
      id,
      name: peer.name || 'Equipo cercano',
      userId: peer.user_id ?? undefined,
      deviceId: peer.device_id,
      lastSeen: new Date(Date.now() - Math.max(0, peer.seconds_ago) * 1000),
      connectionType: 'mdns',
      isConnected: false,
      pendingSync: 0,
    };
    ctx.discoveredPeers.set(id, discovered);
    ctx.notifyPeerDiscovered(discovered);
    ctx.notifyStatusUpdate(`Equipo cercano detectado: ${discovered.name}`, 'success');
    void ctx.syncWithPeer(id);
  }
}

/** Sincroniza push/pull contra un nodo LAN aislando el cursor por finca y dispositivo. */
export async function syncWithLanPeer(
  ctx: ProximityRuntimeContext,
  peer: DiscoveredPeer,
): Promise<boolean> {
  try {
    const { LanNodeTransport } = await import('../transports/LanNodeTransport');
    const { ruralSyncService } = await import('../ruralSync.service');
    const transport = new LanNodeTransport(peer.endpoint);
    const fincaId = Number(localStorage.getItem('villaluz_finca_id')) || undefined;
    const packet = await ruralSyncService.buildPacket(fincaId);
    const target = {
      id: peer.id,
      name: peer.name,
      kind: 'lan' as const,
      endpoint: peer.endpoint,
    };
    const result = await transport.send(target, packet);

    const cursorKey = `villaluz_lan_cursor:${peer.endpoint || peer.id}:${fincaId || 0}:${packet.deviceId}`;
    const lastCursor = Number(localStorage.getItem(cursorKey) || 0);
    const pullPayload = (await transport.pull(
      target,
      packet.deviceId,
      fincaId,
      lastCursor,
    )) as { data?: { operations?: PulledLanOperation[]; next_cursor?: number }; operations?: PulledLanOperation[]; next_cursor?: number } | null;

    const pullBody = pullPayload?.data ?? pullPayload ?? {};
    const pulledOperations = Array.isArray(pullBody.operations)
      ? pullBody.operations
      : [];

    for (const operation of pulledOperations) {
      await offlineQueue.addOperation({
        id: String(operation.operation_id || operation.id),
        timestamp:
          Date.parse(operation.created_at_device || operation.created_at || '') ||
          Date.now(),
        method: METHOD_BY_OPERATION[operation.operation || ''] || 'POST',
        url:
          operation.url ||
          `/${String(operation.entity_type || '').replace(/_/g, '-')}`,
        data: operation.payload,
        retries: 0,
        maxRetries: 3,
        status: 'pending',
        entityType: operation.entity_type,
        entityId: operation.entity_id,
        operation: operation.operation,
        payload: operation.payload,
        baseVersion: operation.base_version,
        logicalClock: operation.logical_clock,
        priority: operation.priority,
        originDeviceId: operation.origin_device_id,
        receivedFrom: peer.id,
      } as QueuedOperation & { receivedFrom?: string });
    }

    if (pullBody.next_cursor !== undefined) {
      localStorage.setItem(cursorKey, String(pullBody.next_cursor));
    }

    await offlineQueue.syncQueue();
    if (result.accepted) {
      peer.lastSeen = new Date();
      peer.isConnected = true;
      peer.pendingSync = 0;
      ctx.syncState.lastSyncAt = new Date();
      ctx.syncState.messagesSent += packet.operations.length;
      ctx.syncState.messagesReceived += pulledOperations.length;
      ctx.notifySyncComplete({
        peerId: peer.id,
        opsSynced: packet.operations.length + pulledOperations.length,
      });
    }
    peer.isConnected = false;
    return result.accepted;
  } catch (error) {
    console.warn('[VLMSP] LAN sync failed:', error);
    peer.isConnected = false;
    return false;
  }
}
