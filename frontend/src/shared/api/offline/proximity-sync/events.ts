import type {
  DiscoveredPeer,
  ProximityMessagePayload,
  ProximityStatusType,
  SyncCompletePayload,
  SyncState,
} from './types';

/** Centraliza suscripciones y notificaciones seguras de eventos VLMSP. */
export class ProximityEventHub {
  private onPeerDiscoveredCallbacks = new Set<(peer: DiscoveredPeer) => void>();
  private onPeerLostCallbacks = new Set<(peerId: string) => void>();
  private onSyncCompleteCallbacks = new Set<(result: SyncCompletePayload) => void>();
  private onSyncStateChangeCallbacks = new Set<(state: SyncState) => void>();
  private onStatusUpdateCallbacks = new Set<
    (msg: string, type: ProximityStatusType) => void
  >();
  private onMessageReceivedCallbacks = new Set<
    (msg: ProximityMessagePayload) => void
  >();

  onSyncStateChange(callback: (state: SyncState) => void): () => boolean {
    this.onSyncStateChangeCallbacks.add(callback);
    return () => this.onSyncStateChangeCallbacks.delete(callback);
  }

  onStatusUpdate(
    callback: (msg: string, type: ProximityStatusType) => void,
  ): () => boolean {
    this.onStatusUpdateCallbacks.add(callback);
    return () => this.onStatusUpdateCallbacks.delete(callback);
  }

  onMessageReceived(
    callback: (msg: ProximityMessagePayload) => void,
  ): () => boolean {
    this.onMessageReceivedCallbacks.add(callback);
    return () => this.onMessageReceivedCallbacks.delete(callback);
  }

  onPeerDiscovered(callback: (peer: DiscoveredPeer) => void): () => boolean {
    this.onPeerDiscoveredCallbacks.add(callback);
    return () => this.onPeerDiscoveredCallbacks.delete(callback);
  }

  onPeerLost(callback: (peerId: string) => void): () => boolean {
    this.onPeerLostCallbacks.add(callback);
    return () => this.onPeerLostCallbacks.delete(callback);
  }

  onSyncComplete(
    callback: (result: SyncCompletePayload) => void,
  ): () => boolean {
    this.onSyncCompleteCallbacks.add(callback);
    return () => this.onSyncCompleteCallbacks.delete(callback);
  }

  notifyStatusUpdate(msg: string, type: ProximityStatusType = 'info'): void {
    this.onStatusUpdateCallbacks.forEach((cb) => {
      try {
        cb(msg, type);
      } catch (error) {
        console.error(error);
      }
    });
  }

  notifySyncStateChange(state: SyncState): void {
    this.onSyncStateChangeCallbacks.forEach((cb) => {
      try {
        cb({ ...state });
      } catch (error) {
        console.error(error);
      }
    });
  }

  notifyMessageReceived(payload: ProximityMessagePayload): void {
    this.onMessageReceivedCallbacks.forEach((cb) => {
      try {
        cb(payload);
      } catch (error) {
        console.error(error);
      }
    });
  }

  notifyPeerDiscovered(peer: DiscoveredPeer): void {
    this.onPeerDiscoveredCallbacks.forEach((cb) => {
      try {
        cb(peer);
      } catch (error) {
        console.error(error);
      }
    });
  }

  notifyPeerLost(peerId: string): void {
    this.onPeerLostCallbacks.forEach((cb) => {
      try {
        cb(peerId);
      } catch (error) {
        console.error(error);
      }
    });
  }

  notifySyncComplete(result: SyncCompletePayload): void {
    this.onSyncCompleteCallbacks.forEach((cb) => {
      try {
        cb(result);
      } catch (error) {
        console.error(error);
      }
    });
  }
}
