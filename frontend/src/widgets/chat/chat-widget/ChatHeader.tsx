import React from 'react';
import { ChevronLeft, MessageCircle, X } from 'lucide-react';
import type { ChatContact } from '@/entities/user/api/chat.service';
import { Avatar, AvatarFallback } from '@/shared/ui/common/Avatar';

interface ChatHeaderProps {
  selectedContact: ChatContact | null;
  onBack: () => void;
  onClose: () => void;
}

export const ChatHeader: React.FC<ChatHeaderProps> = ({
  selectedContact,
  onBack,
  onClose,
}) => (
  <div className="relative px-5 py-4 border-b border-white/5 bg-gradient-to-br from-primary/20 to-transparent flex items-center justify-between shrink-0">
    <div className="flex items-center gap-3">
      {selectedContact ? (
        <>
          <button
            type="button"
            onClick={onBack}
            aria-label="Volver a contactos"
            className="h-8 w-8 rounded-full bg-background/50 hover:bg-background/80 flex items-center justify-center transition-colors border border-white/5"
          >
            <ChevronLeft size={18} className="text-foreground" />
          </button>
          <div className="flex items-center gap-2.5">
            <Avatar className="h-9 w-9 border border-primary/20 shadow-sm">
              <AvatarFallback className="bg-primary/20 text-primary text-xs font-bold">
                {selectedContact.fullname.substring(0, 2).toUpperCase()}
              </AvatarFallback>
            </Avatar>
            <div className="leading-tight">
              <p className="text-sm font-bold text-foreground fit-clamp">
                {selectedContact.fullname}
              </p>
              <p className="text-[11px] text-muted-foreground uppercase tracking-wider font-semibold">
                {selectedContact.role}
              </p>
            </div>
          </div>
        </>
      ) : (
        <div className="flex items-center gap-2.5">
          <div className="h-9 w-9 rounded-full bg-primary/20 flex items-center justify-center text-primary border border-primary/30">
            <MessageCircle size={18} />
          </div>
          <div>
            <p className="text-sm font-bold text-foreground">Comunicaciones</p>
            <p className="text-[11px] text-muted-foreground uppercase tracking-wider font-semibold">
              Chat Interno
            </p>
          </div>
        </div>
      )}
    </div>
    <button
      type="button"
      onClick={onClose}
      aria-label="Cerrar ventana de chat"
      className="h-8 w-8 rounded-full hover:bg-white/10 flex items-center justify-center transition-colors text-muted-foreground hover:text-foreground"
    >
      <X size={18} />
    </button>
  </div>
);
