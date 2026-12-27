// =============================================================================
// VILLA LUZ MESH SYNC PROTOCOL (VLMSP) v1.0.1
// Fachada de orquestación P2P. La lógica cohesiva vive en ./proximity-sync/.
// =============================================================================

import { buildDeviceName, resolveOrCreateDeviceId } from './proximity-sync/deviceIdentity';
import { discoverBluetoothPeer, scanBluetooth, syncWithBluetoothPeer } from './proximity-sync/bluetoothSync';
import { ProximityEventHub } from './proximity-sync/events';
import { scanLanNodes, syncWithLanPeer } from './proximity-sync/lanSync';
import { sendMessageToPeer } from './proximity-sync/peerMessenger';
import type {
  DiscoveredPeer,
  ProximityMessagePayload,
  ProximityRuntimeContext,
  ProximityStatusType,
  SyncCompletePayload,
  SyncMessage,
  SyncState,
} from './proximity-sync/types';
import {
  discoverWebRTCPeer,
  handleWebRTCPeerDiscovery,
  scanWebRTC,
  stopWebRTCConnections,
  syncWithWebRTCPeer,
} from './proximity-sync/webrtcSync';

export class ProximitySyncService {
  private isScanning = false;
  private discoveredPeers = new Map<string, DiscoveredPeer>();
  private activeConnections = new Map<string, BluetoothRemoteGATTServer | RTCPeerConnection>();
  private syncState: SyncState = {
    lastSyncAt: null,
    messagesSent: 0,
    messagesReceived: 0,
    conflictsResolved: 0,
    isSyncing: false,
  };
  private deviceId: string;
  private deviceName: string;
  private events = new ProximityEventHub();
  private discoveryChannel: BroadcastChannel | null = null;
  private signalChannel: BroadcastChannel | null = null;
  private passiveScanTimer: ReturnType<typeof setInterval> | null = null;

  constructor() {
    this.deviceId = resolveOrCreateDeviceId();
    this.deviceName = buildDeviceName(this.deviceId);

    if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
      this.discoveryChannel = new BroadcastChannel('villaluz-mesh-discovery');
      this.signalChannel = new BroadcastChannel('villaluz-mesh-signal');
      this.setupChannels();
    }

    this.startHeartbeat();
    console.log(`[VLMSP] Servicio inicializado - Device: ${this.deviceName} (${this.deviceId})`);
  }

  private getRuntimeContext(): ProximityRuntimeContext {
    return {
      deviceId: this.deviceId,
      deviceName: this.deviceName,
      discoveredPeers: this.discoveredPeers,
      activeConnections: this.activeConnections,
      syncState: this.syncState,
      discoveryChannel: this.discoveryChannel,
      signalChannel: this.signalChannel,
      notifyStatusUpdate: (msg, type = 'info') => this.events.notifyStatusUpdate(msg, type),
      notifySyncStateChange: () => this.events.notifySyncStateChange(this.syncState),
      notifyPeerDiscovered: (peer) => this.events.notifyPeerDiscovered(peer),
      notifySyncComplete: (result) => this.events.notifySyncComplete(result),
      syncWithPeer: (peerId) => this.syncWithPeer(peerId),
    };
  }

  async initialize(): Promise<void> {
    console.log('[VLMSP] Inicializando componentes adicionales...');
    this.events.notifyStatusUpdate(`Inicializado como ${this.deviceName}`, 'info');
  }

  private setupChannels(): void {
    if (!this.discoveryChannel || !this.signalChannel) return;

    this.discoveryChannel.onmessage = (event) => {
      const msg = event.data;
      if (msg.type === 'PEER_ADVERTISEMENT' && msg.deviceId !== this.deviceId) {
        handleWebRTCPeerDiscovery(this.getRuntimeContext(), msg);
      } else if (msg.type === 'PEER_DISCOVERY_REQUEST' && msg.deviceId !== this.deviceId) {
        this.discoveryChannel?.postMessage({
          type: 'PEER_ADVERTISEMENT',
          deviceId: this.deviceId,
          deviceName: this.deviceName,
          timestamp: Date.now(),
        });
      }
    };

    this.signalChannel.onmessage = (event) => {
      const msg = event.data;
      if (msg.to !== this.deviceId) return;

      if (msg.type === 'MESH_MESSAGE') {
        this.events.notifyMessageReceived({
          from: msg.from,
          content: msg.payload.content,
          type: msg.payload.type,
        });
        this.events.notifyStatusUpdate(
          `Mensaje de ${msg.from}`,
          msg.payload.type === 'alert' ? 'warning' : 'info',
        );
      }
    };
  }

  // ── Suscripciones públicas ────────────────────────────────────────────────

  onSyncStateChange(callback: (state: SyncState) => void) {
    return this.events.onSyncStateChange(callback);
  }

  onStatusUpdate(callback: (msg: string, type: ProximityStatusType) => void) {
    return this.events.onStatusUpdate(callback);
  }

  onMessageReceived(callback: (msg: ProximityMessagePayload) => void) {
    return this.events.onMessageReceived(callback);
  }

  onPeerDiscovered(callback: (peer: DiscoveredPeer) => void) {
    return this.events.onPeerDiscovered(callback);
  }

  onPeerLost(callback: (peerId: string) => void) {
    return this.events.onPeerLost(callback);
  }

  onSyncComplete(callback: (result: SyncCompletePayload) => void) {
    return this.events.onSyncComplete(callback);
  }

  // ── Mensajería y estado ───────────────────────────────────────────────────

  async sendMessageToPeer(
    peerId: string,
    content: string,
    type: 'chat' | 'alert' = 'chat',
  ): Promise<boolean> {
    return sendMessageToPeer(this.getRuntimeContext(), peerId, content, type);
  }

  getDiscoveredPeers(): DiscoveredPeer[] {
    return Array.from(this.discoveredPeers.values());
  }

  getPresenceMap(): Map<number, { name: string; isNearby: boolean }> {
    const presence = new Map<number, { name: string; isNearby: boolean }>();
    for (const peer of this.discoveredPeers.values()) {
      if (!peer.userId) continue;
      presence.set(peer.userId, { name: peer.name, isNearby: peer.isConnected });
    }
    return presence;
  }

  getSyncState(): SyncState {
    return { ...this.syncState };
  }

  // ── Descubrimiento y sincronización ───────────────────────────────────────

  /** Descubrimiento silencioso en segundo plano (sin abrir selector Bluetooth). */
  async startAutomaticDiscovery(): Promise<void> {
    await this.startDiscoveryLoop(false);
  }

  /** Escaneo continuo; Bluetooth se habilita solo bajo acción explícita del usuario. */
  async startPassiveScanning(): Promise<void> {
    await this.startDiscoveryLoop(true);
  }

  private async startDiscoveryLoop(includeBluetooth: boolean): Promise<void> {
    if (this.isScanning) return;
    this.isScanning = true;
    console.log('[VLMSP] Iniciando escaneo pasivo continuo...');

    const ctx = this.getRuntimeContext();
    await scanLanNodes(ctx);
    if (includeBluetooth) await scanBluetooth(ctx);
    await scanWebRTC(ctx);

    this.passiveScanTimer = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      scanLanNodes(this.getRuntimeContext()).catch(() => {});
    }, 30_000);
  }

  stopPassiveScanning(): void {
    this.isScanning = false;
    if (this.passiveScanTimer) {
      clearInterval(this.passiveScanTimer);
      this.passiveScanTimer = null;
    }
    console.log('[VLMSP] Escaneo pasivo detenido');
  }

  async discoverPeers(): Promise<DiscoveredPeer | null> {
    const ctx = this.getRuntimeContext();
    const btPeer = await discoverBluetoothPeer(ctx);
    if (btPeer) return btPeer;
    return discoverWebRTCPeer(ctx);
  }

  async syncWithPeer(peerId: string): Promise<boolean> {
    const peer = this.discoveredPeers.get(peerId);
    if (!peer) {
      console.error(`[VLMSP] Peer ${peerId} no encontrado`);
      return false;
    }

    const ctx = this.getRuntimeContext();
    if (peer.connectionType === 'bluetooth') return syncWithBluetoothPeer(ctx, peer);
    if (peer.connectionType === 'webrtc') return syncWithWebRTCPeer(ctx, peer);
    if (peer.connectionType === 'mdns') return syncWithLanPeer(ctx, peer);
    return false;
  }

  async startAdvertising(): Promise<void> {
    console.log(`[VLMSP] Anunciando presencia como ${this.deviceName}`);
    if (!this.signalChannel) return;
    this.events.notifyStatusUpdate('Anunciando presencia en red local', 'info');
  }

  async stopAdvertising(): Promise<void> {
    console.log('[VLMSP] Deteniendo anuncio de presencia');
    stopWebRTCConnections(this.activeConnections);
  }

  // ── Mantenimiento de peers ────────────────────────────────────────────────

  private startHeartbeat(): void {
    setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      const now = Date.now();
      this.discoveredPeers.forEach((peer, id) => {
        if (now - peer.lastSeen.getTime() > 120_000) {
          this.discoveredPeers.delete(id);
          this.events.notifyPeerLost(id);
        }
      });
      this.cleanupStalePeers();
    }, 30_000);
  }

  private cleanupStalePeers(): void {
    const now = Date.now();
    this.discoveredPeers.forEach((peer, id) => {
      if (now - peer.lastSeen.getTime() > 300_000) {
        this.discoveredPeers.delete(id);
        this.events.notifyPeerLost(id);
        console.log(`[VLMSP] Peer ${peer.name} eliminado por inactividad`);
      }
    });
  }
}

export const proximitySync = new ProximitySyncService();

export type { DiscoveredPeer, SyncState, SyncMessage };
