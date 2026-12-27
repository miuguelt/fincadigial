import { useCallback, useEffect, useRef, useState } from 'react';
import { chatService, type ChatContact, type ChatMessage } from '@/entities/user/api/chat.service';
import { OfflineChatService } from '@/shared/api/offline/OfflineChatService';
import {
  OPEN_FLOATING_CHAT_EVENT,
  consumePendingFloatingChat,
  publishFloatingChatState,
  type FloatingChatContact,
} from '@/features/chat/model/floatingChat';
import { toWidgetMessage, type PendingAttachment } from './types';

interface UseChatDataParams {
  user: { id?: number | string; fullname?: string } | null | undefined;
  isOpen: boolean;
  setIsOpen: (open: boolean) => void;
  showToast: (message: string, type?: 'success' | 'error' | 'info' | 'warning') => void;
}

export function useChatData({ user, isOpen, setIsOpen, showToast }: UseChatDataParams) {
  const [selectedContact, setSelectedContact] = useState<ChatContact | null>(null);
  const [contacts, setContacts] = useState<ChatContact[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [sending, setSending] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [hasMore, setHasMore] = useState(true);

  const scrollRef = useRef<HTMLDivElement>(null);
  const contactsRef = useRef<ChatContact[]>([]);
  useEffect(() => {
    contactsRef.current = contacts;
  }, [contacts]);

  // Único punto de entrada global para abrir conversaciones desde otras vistas
  useEffect(() => {
    const applyRequest = (requested?: FloatingChatContact) => {
      setIsOpen(true);
      if (!requested?.id) return;
      const known = contactsRef.current.find((c) => Number(c.id) === Number(requested.id));
      setSelectedContact(
        known ?? {
          id: Number(requested.id),
          fullname: requested.fullname || `Usuario ${requested.id}`,
          role: requested.role || 'Usuario',
          email: '',
          unread_count: requested.unread_count,
        }
      );
    };

    const handleOpenChat = (event: Event) => {
      consumePendingFloatingChat();
      applyRequest((event as CustomEvent<{ contact?: FloatingChatContact }>).detail?.contact);
    };

    window.addEventListener(OPEN_FLOATING_CHAT_EVENT, handleOpenChat);
    const pending = consumePendingFloatingChat();
    if (pending) applyRequest(pending.contact);
    return () => window.removeEventListener(OPEN_FLOATING_CHAT_EVENT, handleOpenChat);
  }, [setIsOpen]);

  useEffect(() => {
    publishFloatingChatState({
      open: isOpen,
      contactId: isOpen && selectedContact ? Number(selectedContact.id) : null,
    });
  }, [isOpen, selectedContact]);

  useEffect(() => {
    try {
      window.dispatchEvent(new CustomEvent('chat-unread-count-updated', { detail: { unreadCount } }));
    } catch (e) {
      console.warn('Error publicando unreadCount:', e);
    }
  }, [unreadCount]);

  const fetchContactsAndUnread = useCallback(async () => {
    if (!user) return;
    try {
      const [contactsRes, unreadRes] = await Promise.allSettled([
        chatService.getContacts(),
        chatService.getUnreadCount(),
      ]);
      const loadedContacts =
        contactsRes.status === 'fulfilled' && Array.isArray(contactsRes.value?.data)
          ? contactsRes.value.data
          : [];
      setContacts(loadedContacts);
      if (unreadRes.status === 'fulfilled' && unreadRes.value?.data?.unread_count !== undefined) {
        setUnreadCount(Number(unreadRes.value.data.unread_count));
      }
    } catch (error) {
      console.error('Error al actualizar contactos y no leídos:', error);
    }
  }, [user]);

  useEffect(() => {
    if (!user) return;
    setLoading(true);
    void fetchContactsAndUnread().finally(() => setLoading(false));
  }, [user, fetchContactsAndUnread]);

  useEffect(() => {
    const currentUserId = Number(user?.id);
    if (!Number.isFinite(currentUserId)) return;
    OfflineChatService.setCurrentUser(currentUserId);
    return OfflineChatService.subscribe(() => {
      if (!selectedContact) return;
      setMessages(
        OfflineChatService.getConversation(selectedContact.id, currentUserId).map(toWidgetMessage)
      );
    });
  }, [user?.id, selectedContact]);

  useEffect(() => {
    const onRealtime = () => {
      void fetchContactsAndUnread();
    };
    window.addEventListener('chat-realtime-updated', onRealtime);
    window.addEventListener('chat-unread-refresh', onRealtime);
    return () => {
      window.removeEventListener('chat-realtime-updated', onRealtime);
      window.removeEventListener('chat-unread-refresh', onRealtime);
    };
  }, [fetchContactsAndUnread]);

  useEffect(() => {
    if (!selectedContact || !user) return;
    const currentUserId = Number(user.id);
    if (!Number.isFinite(currentUserId)) return;

    let isMounted = true;
    setHasMore(true);

    const fetchHistory = async () => {
      setLoading(true);
      try {
        const history = await OfflineChatService.loadHistory(selectedContact.id, currentUserId, 30);
        if (isMounted) {
          setMessages(history.map(toWidgetMessage));
          setUnreadCount((prev) => Math.max(0, prev - (selectedContact.unread_count || 0)));
          setContacts((prev) =>
            prev.map((c) => (c.id === selectedContact.id ? { ...c, unread_count: 0 } : c))
          );
        }
        await OfflineChatService.markAsRead(currentUserId, selectedContact.id);
      } catch (error) {
        console.error('Error al cargar historial:', error);
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    void fetchHistory();
    return () => {
      isMounted = false;
    };
  }, [selectedContact, user]);

  useEffect(() => {
    if (scrollRef.current && !loadingOlder) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, selectedContact, loadingOlder]);

  const handleScroll = useCallback(async () => {
    const el = scrollRef.current;
    if (!el || !selectedContact || !hasMore || loadingOlder || loading) return;
    if (el.scrollTop > 40) return;

    const oldestId = Number(messages[0]?.id);
    const currentUserId = Number(user?.id);
    if (!Number.isFinite(oldestId) || oldestId <= 0 || !Number.isFinite(currentUserId)) return;

    setLoadingOlder(true);
    const prevScrollHeight = el.scrollHeight;
    const prevScrollTop = el.scrollTop;

    try {
      const res = await OfflineChatService.loadOlderMessages(
        selectedContact.id,
        oldestId,
        currentUserId,
        30
      );
      setHasMore(res.hasMore);
      requestAnimationFrame(() => {
        if (scrollRef.current) {
          scrollRef.current.scrollTop =
            prevScrollTop + (scrollRef.current.scrollHeight - prevScrollHeight);
        }
      });
    } catch (err) {
      console.error('Error al cargar mensajes anteriores:', err);
    } finally {
      setLoadingOlder(false);
    }
  }, [selectedContact, hasMore, loadingOlder, loading, messages, user?.id]);

  const sendMessage = useCallback(
    async (text: string, pendingFile: PendingAttachment | null, clearPendingFile: () => void) => {
      if ((!text && !pendingFile) || !selectedContact) return;
      setSending(true);
      let attachmentPayload: { url?: string; type?: string; name?: string } | undefined;

      try {
        const senderId = Number(user?.id);
        if (!Number.isFinite(senderId)) throw new Error('AUTH_USER_REQUIRED');

        if (pendingFile) {
          setUploading(true);
          const uploadRes = await chatService.uploadFile(pendingFile.file);
          if (uploadRes?.data) {
            attachmentPayload = {
              url: uploadRes.data.url,
              type: uploadRes.data.type,
              name: uploadRes.data.name,
            };
          }
          clearPendingFile();
          setUploading(false);
        }

        await OfflineChatService.send(
          senderId,
          String(user?.fullname || 'Usuario'),
          selectedContact.id,
          text,
          attachmentPayload
        );
      } catch (error) {
        console.error('Error al enviar mensaje:', error);
        showToast('Error al enviar mensaje o adjunto.', 'error');
      } finally {
        setSending(false);
        setUploading(false);
      }
    },
    [selectedContact, user, showToast]
  );

  return {
    selectedContact,
    setSelectedContact,
    contacts,
    messages,
    loading,
    unreadCount,
    sending,
    uploading,
    loadingOlder,
    scrollRef,
    fetchContactsAndUnread,
    handleScroll,
    sendMessage,
  };
}
