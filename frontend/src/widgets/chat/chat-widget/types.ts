import type { ChatMessage } from '@/entities/user/api/chat.service';
import type { ChatMessage as OfflineMessage } from '@/shared/api/offline/OfflineChatService';

export interface ChatWidgetProps {
  hideToggleButton?: boolean;
}

export interface PendingAttachment {
  file: File;
  type: string;
  name: string;
}

export const toWidgetMessage = (message: OfflineMessage): ChatMessage => ({
  id: message.id,
  finca_id: 0,
  sender_id: message.senderId,
  sender_name: message.senderName || 'Usuario',
  recipient_id: message.recipientId,
  recipient_name: '',
  message: message.content,
  is_read: message.status === 'synced',
  client_message_id: message.clientMessageId,
  read_at: message.readAt,
  status: message.status,
  attachment_url: message.attachmentUrl,
  attachment_type: message.attachmentType,
  attachment_name: message.attachmentName,
  created_at: message.createdAt,
});
