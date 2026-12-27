// Tipos globales de Web Bluetooth para TypeScript y contratos del protocolo VLMSP v1.0.1.

declare global {
  interface Navigator {
    bluetooth: {
      requestDevice(options: {
        filters?: Array<{ services?: string[] }>;
        optionalServices?: string[];
      }): Promise<BluetoothDevice>;
    };
  }

  interface BluetoothDevice {
    id: string;
    name: string | null;
    gatt?: BluetoothRemoteGATTServer;
    watchingAdvertisements: boolean;
  }

  interface BluetoothRemoteGATTServer {
    connect(): Promise<BluetoothRemoteGATTServer>;
    disconnect(): void;
    getPrimaryService(uuid: string): Promise<BluetoothRemoteGATTService>;
  }

  interface BluetoothRemoteGATTService {
    getCharacteristic(uuid: string): Promise<BluetoothRemoteGATTCharacteristic>;
  }

  interface BluetoothRemoteGATTCharacteristic {
    readValue(): Promise<DataView>;
    writeValue(value: BufferSource): Promise<void>;
  }
}

// UUIDs de 128 bits (8-4-4-4-12) del servicio GATT Villa Luz (Bluetooth Low Energy).
export const VLMSP_SERVICE_UUID = 'f14ca000-4c4c-a111-c0de-1f1ca0000000';
export const VLMSP_CHARACTERISTIC_MSG_OUT = 'f14ca001-4c4c-a111-c0de-1f1ca0000000';
export const VLMSP_CHARACTERISTIC_MSG_IN = 'f14ca002-4c4c-a111-c0de-1f1ca0000000';
export const VLMSP_CHARACTERISTIC_SYNC_STATE = 'f14ca003-4c4c-a111-c0de-1f1ca0000000';
export const VLMSP_CHARACTERISTIC_HEARTBEAT = 'f14ca004-4c4c-a111-c0de-1f1ca0000000';

// Configuración WebRTC para respaldo en redes Wi-Fi.
export const VLMSP_WEBRTC_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
  iceCandidatePoolSize: 10,
};

export interface SyncMessage {
  type: 'PENDING_OPS' | 'ACK' | 'HEARTBEAT' | 'PEER_INFO' | 'BULK_DATA';
  timestamp: number;
  deviceId: string;
  deviceName: string;
  payload: unknown;
  messageId: string;
}

export interface DiscoveredPeer {
  id: string;
  name: string;
  /** Usuario de la app tras el dispositivo; ausente si aún no se identificó. */
  userId?: number;
  deviceId: string;
  lastSeen: Date;
  connectionType: 'bluetooth' | 'webrtc' | 'mdns';
  signalStrength?: number;
  isConnected: boolean;
  pendingSync: number;
  endpoint?: string;
  rssi?: number;
}

export interface SyncState {
  lastSyncAt: Date | null;
  messagesSent: number;
  messagesReceived: number;
  conflictsResolved: number;
  isSyncing: boolean;
}

export type ProximityStatusType = 'info' | 'success' | 'warning' | 'error';

export interface ProximityMessagePayload {
  from: string;
  content: string;
  type: 'chat' | 'alert';
}

export interface SyncCompletePayload {
  peerId: string;
  opsSynced: number;
}

export interface ProximityRuntimeContext {
  deviceId: string;
  deviceName: string;
  discoveredPeers: Map<string, DiscoveredPeer>;
  activeConnections: Map<string, BluetoothRemoteGATTServer | RTCPeerConnection>;
  syncState: SyncState;
  discoveryChannel: BroadcastChannel | null;
  signalChannel: BroadcastChannel | null;
  notifyStatusUpdate: (msg: string, type?: ProximityStatusType) => void;
  notifySyncStateChange: () => void;
  notifyPeerDiscovered: (peer: DiscoveredPeer) => void;
  notifySyncComplete: (result: SyncCompletePayload) => void;
  syncWithPeer: (peerId: string) => Promise<boolean>;
}
