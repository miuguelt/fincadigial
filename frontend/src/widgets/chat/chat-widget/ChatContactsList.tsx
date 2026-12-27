import React, { useMemo, useState } from 'react';
import { Search, User as UserIcon, Wifi } from 'lucide-react';
import type { ChatContact } from '@/entities/user/api/chat.service';
import { proximitySync } from '@/shared/api/offline/ProximitySyncService';
import { Avatar, AvatarFallback } from '@/shared/ui/common/Avatar';
import { Button } from '@/shared/ui/button';
import { cn } from '@/shared/ui/cn';
import { Input } from '@/shared/ui/input';
import { ScrollArea } from '@/shared/ui/scroll-area';
import { FieldNodePanel, FieldNodeToggle, type useFieldNode } from '../FieldNodeSettings';

interface ChatContactsListProps {
  contacts: ChatContact[];
  fieldNode: ReturnType<typeof useFieldNode>;
  onSelectContact: (contact: ChatContact) => void;
  showToast: (message: string, type?: 'success' | 'error' | 'info' | 'warning') => void;
}

export const ChatContactsList: React.FC<ChatContactsListProps> = ({
  contacts,
  fieldNode,
  onSelectContact,
  showToast,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [isSyncing, setIsSyncing] = useState(false);
  const [showNodeSettings, setShowNodeSettings] = useState(false);

  const filteredContacts = useMemo(
    () =>
      contacts.filter(
        (c) =>
          c.fullname.toLowerCase().includes(searchQuery.toLowerCase()) ||
          c.role.toLowerCase().includes(searchQuery.toLowerCase())
      ),
    [contacts, searchQuery]
  );

  const handleProximitySync = async () => {
    if (!('bluetooth' in navigator)) {
      showToast('Tu navegador o dispositivo no soporta sincronización por Bluetooth.', 'error');
      return;
    }

    try {
      setIsSyncing(true);
      showToast('Selecciona un dispositivo cercano...', 'info');
      const peer = await proximitySync.discoverPeers();
      if (peer) {
        showToast(`Conectando con ${peer.name}...`, 'info');
      } else {
        showToast('Asegúrate de que el otro dispositivo tenga Bluetooth activado.', 'warning');
      }
    } catch (error: any) {
      if (error.name === 'NotFoundError' || error.message?.includes('cancelled')) return;
      showToast(error.message || 'Error en sincronización por proximidad.', 'error');
    } finally {
      setIsSyncing(false);
    }
  };

  return (
    <>
      <div className="p-4 space-y-3 shrink-0">
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <Search
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground"
              size={16}
            />
            <Input
              placeholder="Buscar compañero..."
              aria-label="Buscar compañero"
              className="pl-10 h-10 bg-background/60 border-white/5 focus-visible:ring-primary rounded-xl text-sm"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
          <Button
            type="button"
            variant="outline"
            size="icon"
            title="Sincronizar por proximidad (Bluetooth)"
            aria-label="Sincronizar por proximidad (Bluetooth)"
            onClick={handleProximitySync}
            disabled={isSyncing}
            className={cn(
              'h-10 w-10 shrink-0 rounded-xl border-white/5 bg-background/60',
              isSyncing
                ? 'text-primary border-primary/30'
                : 'text-muted-foreground hover:text-primary'
            )}
          >
            <Wifi size={18} className={cn(isSyncing && 'animate-pulse')} />
          </Button>
          <FieldNodeToggle
            status={fieldNode.probe.status}
            open={showNodeSettings}
            onToggle={() => setShowNodeSettings((value) => !value)}
          />
        </div>

        {showNodeSettings && <FieldNodePanel node={fieldNode} />}
      </div>

      <ScrollArea className="flex-1">
        <div className="px-3 pb-4 space-y-1">
          {filteredContacts.length > 0 ? (
            filteredContacts.map((contact) => (
              <button
                key={contact.id}
                type="button"
                onClick={() => onSelectContact(contact)}
                className="w-full flex items-center gap-3.5 p-3 rounded-lg hover:bg-white/5 transition-all text-left group"
              >
                <div className="relative">
                  <Avatar className="h-11 w-11 border border-border/50">
                    <AvatarFallback className="bg-primary/10 text-primary font-bold">
                      {contact.fullname.substring(0, 2).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  <div className="absolute -bottom-0.5 -right-0.5 h-3.5 w-3.5 bg-emerald-500 border-2 border-card rounded-full" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-bold text-foreground fit-clamp">
                      {contact.fullname}
                    </p>
                    {contact.unread_count ? (
                      <span className="bg-primary text-primary-foreground text-[11px] font-black px-1.5 py-0.5 rounded-full min-w-[20px] text-center shadow-sm">
                        {contact.unread_count}
                      </span>
                    ) : null}
                  </div>
                  <p className="text-[11px] text-muted-foreground fit-clamp mt-0.5">
                    {contact.role}
                  </p>
                </div>
              </button>
            ))
          ) : (
            <div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
              <div className="h-16 w-16 rounded-full bg-white/5 flex items-center justify-center mb-3">
                <UserIcon size={32} strokeWidth={1.5} className="opacity-50" />
              </div>
              <p className="text-sm font-medium">No se encontraron contactos</p>
            </div>
          )}
        </div>
      </ScrollArea>
    </>
  );
};
