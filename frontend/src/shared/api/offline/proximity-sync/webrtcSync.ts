import { offlineQueue, type QueuedOperation } from '../offlineQueue';
import {
  VLMSP_WEBRTC_CONFIG,
  type DiscoveredPeer,
  type ProximityRuntimeContext,
} from './types';

interface DiscoveryMessage {
  type?: string;
  deviceId: string;
  deviceName?: string;
  timestamp?: number;
}

/** Anuncia presencia local por BroadcastChannel para descubrimiento Wi-Fi. */
export async function scanWebRTC(ctx: ProximityRuntimeContext): Promise<void> {
  if (!ctx.discoveryChannel) return;
  ctx.notifyStatusUpdate('Escaneando red local (Wi-Fi)...', 'info');
  ctx.discoveryChannel.postMessage({
    type: 'PEER_ADVERTISEMENT',
    deviceId: ctx.deviceId,
    deviceName: ctx.deviceName,
    timestamp: Date.now(),
  });
}

export async function discoverWebRTCPeer(
  ctx: ProximityRuntimeContext,
): Promise<DiscoveredPeer | null> {
  return new Promise((resolve) => {
    if (!ctx.discoveryChannel) {
      resolve(null);
      return;
    }

    const timeout = setTimeout(() => {
      resolve(null);
    }, 5000);

    const handleDiscovery = (event: MessageEvent<DiscoveryMessage>) => {
      const msg = event.data;
      if (msg.type === 'PEER_ADVERTISEMENT' && msg.deviceId !== ctx.deviceId) {
        clearTimeout(timeout);
        resolve(handleWebRTCPeerDiscovery(ctx, msg));
      }
    };

    ctx.discoveryChannel.addEventListener('message', handleDiscovery, { once: true });
    ctx.discoveryChannel.postMessage({
      type: 'PEER_DISCOVERY_REQUEST',
      deviceId: ctx.deviceId,
      timestamp: Date.now(),
    });
  });
}

export function handleWebRTCPeerDiscovery(
  ctx: ProximityRuntimeContext,
  msg: DiscoveryMessage,
): DiscoveredPeer {
  const peerId = `webrtc-${msg.deviceId}`;
  const peer: DiscoveredPeer = {
    id: peerId,
    name: msg.deviceName || peerId,
    deviceId: msg.deviceId,
    lastSeen: new Date(),
    connectionType: 'webrtc',
    isConnected: false,
    pendingSync: 0,
  };

  if (!ctx.discoveredPeers.has(peerId)) {
    ctx.discoveredPeers.set(peerId, peer);
    ctx.notifyPeerDiscovered(peer);
    ctx.notifyStatusUpdate(`Nodo detectado: ${peer.name}`, 'success');
  } else {
    ctx.discoveredPeers.get(peerId)!.lastSeen = new Date();
  }
  return peer;
}

/** Intercambia operaciones pendientes sobre un DataChannel WebRTC. */
export async function syncWithWebRTCPeer(
  ctx: ProximityRuntimeContext,
  peer: DiscoveredPeer,
): Promise<boolean> {
  if (!ctx.signalChannel) return false;

  const pc = new RTCPeerConnection(VLMSP_WEBRTC_CONFIG);
  ctx.activeConnections.set(peer.id, pc);

  try {
    ctx.notifyStatusUpdate(`Sincronizando con ${peer.name}...`, 'info');
    ctx.syncState.isSyncing = true;
    ctx.notifySyncStateChange();

    const dataChannel = pc.createDataChannel('villaluz-sync', { ordered: true });
    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);

    ctx.signalChannel.postMessage({
      type: 'WEBRTC_OFFER',
      from: ctx.deviceId,
      to: peer.deviceId,
      offer: pc.localDescription,
    });

    const answer = await new Promise<RTCSessionDescriptionInit>((resolve, reject) => {
      const timeout = setTimeout(
        () => reject(new Error('Timeout esperando respuesta WebRTC')),
        10000,
      );
      const handleAnswer = (event: MessageEvent) => {
        const msg = event.data;
        if (
          msg.type === 'WEBRTC_ANSWER' &&
          msg.to === ctx.deviceId &&
          msg.from === peer.deviceId
        ) {
          clearTimeout(timeout);
          ctx.signalChannel?.removeEventListener('message', handleAnswer);
          resolve(msg.answer);
        }
      };
      ctx.signalChannel?.addEventListener('message', handleAnswer);
    });

    await pc.setRemoteDescription(answer);

    await new Promise<void>((resolve, reject) => {
      const timeout = setTimeout(
        () => reject(new Error('Timeout abriendo DataChannel')),
        10000,
      );
      dataChannel.onopen = () => {
        clearTimeout(timeout);
        resolve();
      };
    });

    peer.isConnected = true;
    const pendingOps = await offlineQueue.getPendingOperations();
    dataChannel.send(
      JSON.stringify({
        type: 'PENDING_OPS',
        deviceId: ctx.deviceId,
        timestamp: Date.now(),
        operations: pendingOps,
      }),
    );

    const response = await new Promise<{ type?: string; operations?: QueuedOperation[] }>(
      (resolve, reject) => {
        const timeout = setTimeout(
          () => reject(new Error('Timeout recibiendo datos')),
          15000,
        );
        dataChannel.onmessage = (event) => {
          clearTimeout(timeout);
          resolve(JSON.parse(event.data));
        };
      },
    );

    if (response.type === 'PENDING_OPS' && Array.isArray(response.operations)) {
      let opsReceived = 0;
      for (const op of response.operations) {
        const exists = await offlineQueue.hasOperation(op.id);
        if (!exists) {
          await offlineQueue.addOperation({
            ...op,
            source: 'mesh-webrtc',
            receivedFrom: peer.id,
            receivedAt: new Date().toISOString(),
          });
          opsReceived++;
        }
      }

      ctx.syncState.lastSyncAt = new Date();
      ctx.syncState.messagesSent += pendingOps.length;
      ctx.syncState.messagesReceived += opsReceived;
      ctx.notifySyncComplete({ peerId: peer.id, opsSynced: opsReceived });
      ctx.notifyStatusUpdate(
        `Sincronización exitosa: ${opsReceived} recibidas`,
        'success',
      );
      console.log(
        `[VLMSP] Sincronización WebRTC completada con ${peer.name}: ${opsReceived} ops recibidas`,
      );
    }

    dataChannel.close();
    return true;
  } catch (error) {
    console.error('[VLMSP] Error sincronizando vía WebRTC:', error);
    ctx.notifyStatusUpdate('Fallo en sincronización WebRTC', 'error');
    return false;
  } finally {
    ctx.syncState.isSyncing = false;
    peer.isConnected = false;
    ctx.activeConnections.delete(peer.id);
    ctx.notifySyncStateChange();
    pc.close();
  }
}

export function stopWebRTCConnections(
  activeConnections: Map<string, BluetoothRemoteGATTServer | RTCPeerConnection>,
): void {
  activeConnections.forEach((conn) => {
    if (typeof RTCPeerConnection !== 'undefined' && conn instanceof RTCPeerConnection) {
      conn.close();
    }
  });
  activeConnections.clear();
}
