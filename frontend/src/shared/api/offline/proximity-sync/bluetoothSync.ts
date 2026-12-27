import { offlineQueue, type QueuedOperation } from '../offlineQueue';
import {
  VLMSP_CHARACTERISTIC_HEARTBEAT,
  VLMSP_CHARACTERISTIC_MSG_IN,
  VLMSP_CHARACTERISTIC_MSG_OUT,
  VLMSP_CHARACTERISTIC_SYNC_STATE,
  VLMSP_SERVICE_UUID,
  type DiscoveredPeer,
  type ProximityRuntimeContext,
} from './types';

/** Escaneo Bluetooth Low Energy (solo bajo interacción explícita del usuario). */
export async function scanBluetooth(ctx: ProximityRuntimeContext): Promise<void> {
  if (!('bluetooth' in navigator)) {
    console.log('[VLMSP] Web Bluetooth no disponible');
    return;
  }
  try {
    const device = await navigator.bluetooth.requestDevice({
      filters: [{ services: [VLMSP_SERVICE_UUID] }],
      optionalServices: [VLMSP_SERVICE_UUID],
    });
    if (device) {
      await handleBluetoothDevice(ctx, device);
    }
  } catch (error: unknown) {
    if ((error as { name?: string })?.name !== 'NotFoundError') {
      console.error('[VLMSP] Error escaneando Bluetooth:', error);
    }
  }
}

/** Descubrimiento interactivo de un peer Bluetooth con características VLMSP. */
export async function discoverBluetoothPeer(
  ctx: ProximityRuntimeContext,
): Promise<DiscoveredPeer | null> {
  if (!('bluetooth' in navigator)) return null;
  try {
    const device = await navigator.bluetooth.requestDevice({
      filters: [{ services: [VLMSP_SERVICE_UUID] }],
      optionalServices: [
        VLMSP_SERVICE_UUID,
        VLMSP_CHARACTERISTIC_MSG_OUT,
        VLMSP_CHARACTERISTIC_MSG_IN,
        VLMSP_CHARACTERISTIC_SYNC_STATE,
        VLMSP_CHARACTERISTIC_HEARTBEAT,
      ],
    });
    if (device) {
      return await handleBluetoothDevice(ctx, device);
    }
  } catch (error: unknown) {
    if ((error as { name?: string })?.name === 'NotFoundError') {
      console.log('[VLMSP] No se encontraron dispositivos Bluetooth cercanos');
    } else {
      console.error('[VLMSP] Error descubriendo peer Bluetooth:', error);
    }
  }
  return null;
}

export async function handleBluetoothDevice(
  ctx: ProximityRuntimeContext,
  device: BluetoothDevice,
): Promise<DiscoveredPeer> {
  const peerId = `bt-${device.id}`;
  const peer: DiscoveredPeer = {
    id: peerId,
    name: device.name || 'Dispositivo Desconocido',
    deviceId: device.id,
    lastSeen: new Date(),
    connectionType: 'bluetooth',
    signalStrength: device.watchingAdvertisements ? 0 : undefined,
    isConnected: false,
    pendingSync: 0,
  };
  ctx.discoveredPeers.set(peerId, peer);
  ctx.notifyPeerDiscovered(peer);
  await syncWithBluetoothPeer(ctx, peer, device);
  return peer;
}

/** Intercambia operaciones pendientes por GATT con un dispositivo cercano. */
export async function syncWithBluetoothPeer(
  ctx: ProximityRuntimeContext,
  peer: DiscoveredPeer,
  existingDevice?: BluetoothDevice,
): Promise<boolean> {
  let device = existingDevice;
  let server: BluetoothRemoteGATTServer | undefined;

  try {
    if (!device) {
      device = await navigator.bluetooth.requestDevice({
        filters: [{ services: [VLMSP_SERVICE_UUID] }],
        optionalServices: [VLMSP_SERVICE_UUID],
      });
    }
    if (!device) return false;

    server = await device.gatt?.connect();
    if (!server) {
      console.error('[VLMSP] No se pudo conectar al servidor GATT');
      return false;
    }

    ctx.activeConnections.set(peer.id, server);
    peer.isConnected = true;
    ctx.syncState.isSyncing = true;

    const service = await server.getPrimaryService(VLMSP_SERVICE_UUID);
    const msgOutChar = await service.getCharacteristic(VLMSP_CHARACTERISTIC_MSG_OUT);
    const msgInChar = await service.getCharacteristic(VLMSP_CHARACTERISTIC_MSG_IN);
    const syncStateChar = await service.getCharacteristic(
      VLMSP_CHARACTERISTIC_SYNC_STATE,
    );

    const pendingOps = await offlineQueue.getPendingOperations();
    const peerData = await msgOutChar.readValue();
    const peerOps: QueuedOperation[] = JSON.parse(
      new TextDecoder().decode(peerData),
    );

    await msgInChar.writeValue(
      new TextEncoder().encode(JSON.stringify(pendingOps)),
    );

    let opsReceived = 0;
    for (const op of peerOps) {
      const exists = await offlineQueue.hasOperation(op.id);
      if (!exists) {
        await offlineQueue.addOperation({
          ...op,
          source: 'mesh',
          receivedFrom: peer.id,
          receivedAt: new Date().toISOString(),
        });
        opsReceived++;
      }
    }

    await syncStateChar.writeValue(
      new TextEncoder().encode(
        JSON.stringify({
          deviceId: ctx.deviceId,
          timestamp: Date.now(),
          opsReceived,
          opsSent: pendingOps.length,
        }),
      ),
    );

    ctx.syncState.lastSyncAt = new Date();
    ctx.syncState.messagesSent += pendingOps.length;
    ctx.syncState.messagesReceived += opsReceived;
    peer.pendingSync = 0;
    peer.lastSeen = new Date();

    ctx.notifySyncComplete({ peerId: peer.id, opsSynced: opsReceived });
    console.log(
      `[VLMSP] Sincronización Bluetooth completada con ${peer.name}: ${opsReceived} ops recibidas, ${pendingOps.length} enviadas`,
    );
    return true;
  } catch (error) {
    console.error('[VLMSP] Error durante sincronización Bluetooth:', error);
    return false;
  } finally {
    ctx.syncState.isSyncing = false;
    peer.isConnected = false;
    ctx.activeConnections.delete(peer.id);
    if (server) {
      try {
        server.disconnect();
      } catch {
        /* El servidor Bluetooth ya pudo haberse desconectado. */
      }
    }
  }
}
