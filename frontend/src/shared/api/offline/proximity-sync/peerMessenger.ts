import { OfflineChatService } from '../OfflineChatService';
import type { DiscoveredPeer, ProximityRuntimeContext } from './types';

/** Envía un mensaje usando la bandeja durable o el canal local de señalización. */
export async function sendMessageToPeer(
  ctx: ProximityRuntimeContext,
  peerId: string,
  content: string,
  type: 'chat' | 'alert' = 'chat',
): Promise<boolean> {
  const peer: DiscoveredPeer | undefined = ctx.discoveredPeers.get(peerId);
  if (!peer) return false;

  console.log(`[VLMSP] Enviando mensaje a ${peer.name}: ${content}`);

  // Si conocemos el usuario destino, encolamos en OfflineChatService para
  // garantizar entrega durable y retransmisión cuando vuelva conectividad.
  if (peer.userId) {
    try {
      const storedUser = localStorage.getItem('auth:user');
      const parsedUser = storedUser ? JSON.parse(storedUser) : null;
      const senderId = Number(parsedUser?.user?.id ?? 0);
      const senderName = parsedUser?.user?.fullname || ctx.deviceName;
      if (senderId > 0) {
        await OfflineChatService.send(
          senderId,
          senderName,
          peer.userId,
          type === 'alert' ? `[🚨 ALERTA] ${content}` : content,
        );
        return true;
      }
    } catch {
      // Mantiene el fallback local si no hay sesión autenticada disponible.
    }
  }

  if (ctx.signalChannel) {
    ctx.signalChannel.postMessage({
      type: 'MESH_MESSAGE',
      from: ctx.deviceId,
      to: peer.deviceId,
      payload: { content, type },
    });
    return true;
  }

  return false;
}
