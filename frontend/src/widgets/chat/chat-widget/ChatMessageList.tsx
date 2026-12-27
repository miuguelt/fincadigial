import React from 'react';
import { format } from 'date-fns';
import { Check, CheckCheck, Clock3, Loader2, MessageCircle } from 'lucide-react';
import type { ChatContact, ChatMessage } from '@/entities/user/api/chat.service';
import { cn } from '@/shared/ui/cn';
import { ChatAttachment } from './ChatAttachment';

interface ChatMessageListProps {
  scrollRef: React.RefObject<HTMLDivElement>;
  onScroll: () => void;
  loading: boolean;
  loadingOlder: boolean;
  messages: ChatMessage[];
  currentUserId: number;
  selectedContact: ChatContact;
}

export const ChatMessageList: React.FC<ChatMessageListProps> = ({
  scrollRef,
  onScroll,
  loading,
  loadingOlder,
  messages,
  currentUserId,
  selectedContact,
}) => (
  <div
    ref={scrollRef}
    onScroll={onScroll}
    role="log"
    aria-live="polite"
    aria-label={`Conversación con ${selectedContact.fullname}`}
    className="flex-1 overflow-y-auto p-4 space-y-4 scroll-smooth"
  >
    {loadingOlder && (
      <div className="flex items-center justify-center py-2 gap-2 text-xs text-muted-foreground animate-in fade-in duration-200">
        <Loader2 size={14} className="animate-spin text-primary" />
        <span>Cargando mensajes anteriores...</span>
      </div>
    )}
    {loading ? (
      <div className="flex justify-center py-8" aria-label="Cargando mensajes">
        <div className="h-8 w-8 rounded-full border-2 border-primary/20 border-t-primary animate-spin" />
      </div>
    ) : messages.length === 0 ? (
      <div className="flex flex-col items-center justify-center py-12 text-center">
        <div className="h-12 w-12 rounded-full bg-primary/10 text-primary flex items-center justify-center mb-3">
          <MessageCircle size={24} />
        </div>
        <p className="text-xs text-muted-foreground">
          Inicia la conversación con
          <br />
          <strong className="text-foreground">{selectedContact.fullname.split(' ')[0]}</strong>
        </p>
      </div>
    ) : (
      messages.map((msg, idx) => {
        const isMe = Number(msg.sender_id) === currentUserId;
        return (
          <div key={msg.id || idx} className={`flex ${isMe ? 'justify-end' : 'justify-start'}`}>
            <div
              className={cn(
                'max-w-[85%] rounded-lg px-4 py-2.5 text-sm shadow-sm relative group',
                isMe
                  ? 'bg-primary text-white rounded-br-sm'
                  : 'bg-background/80 border border-white/5 text-foreground rounded-bl-sm'
              )}
            >
              <ChatAttachment message={msg} />
              {msg.message && (
                <p className="leading-relaxed whitespace-pre-wrap break-words">{msg.message}</p>
              )}
              <div
                className={cn(
                  'text-[11px] mt-1.5 font-medium flex items-center gap-1',
                  isMe ? 'text-white/70 justify-end' : 'text-muted-foreground justify-start'
                )}
              >
                {format(new Date(msg.created_at), 'HH:mm')}
                {isMe && msg.status === 'pending' && <Clock3 size={11} aria-label="Pendiente" />}
                {isMe && msg.status === 'delivered' && <Check size={11} aria-label="Entregado" />}
                {isMe && (msg.status === 'synced' || msg.is_read) && (
                  <CheckCheck size={11} aria-label="Leído" />
                )}
              </div>
            </div>
          </div>
        );
      })
    )}
  </div>
);
