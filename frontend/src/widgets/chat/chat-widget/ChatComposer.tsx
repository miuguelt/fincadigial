import React, { useRef, useState } from 'react';
import {
  FileText,
  Image as ImageIcon,
  Loader2,
  MapPin,
  Paperclip,
  Radio,
  Send,
  Video,
  X,
} from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { cn } from '@/shared/ui/cn';
import { Input } from '@/shared/ui/input';
import type { PendingAttachment } from './types';

interface ChatComposerProps {
  sending: boolean;
  uploading: boolean;
  isLiveTracking: boolean;
  isGettingLocation: boolean;
  showLocationOptions: boolean;
  onToggleLocationOptions: () => void;
  onCloseLocationOptions: () => void;
  onStopLiveLocation: () => void;
  onSendCurrentLocation: () => void;
  onToggleLiveLocation: () => void;
  onSendMessage: (
    text: string,
    pendingFile: PendingAttachment | null,
    clearPendingFile: () => void
  ) => Promise<void>;
}

export const ChatComposer: React.FC<ChatComposerProps> = ({
  sending,
  uploading,
  isLiveTracking,
  isGettingLocation,
  showLocationOptions,
  onToggleLocationOptions,
  onCloseLocationOptions,
  onStopLiveLocation,
  onSendCurrentLocation,
  onToggleLiveLocation,
  onSendMessage,
}) => {
  const [newMessage, setNewMessage] = useState('');
  const [pendingFile, setPendingFile] = useState<PendingAttachment | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    let type = 'file';
    if (file.type.startsWith('image/')) type = 'image';
    else if (file.type.startsWith('video/')) type = 'video';
    else if (file.type.startsWith('audio/')) type = 'audio';

    setPendingFile({ file, type, name: file.name });
    e.target.value = '';
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const text = newMessage.trim();
    if (!text && !pendingFile) return;
    setNewMessage('');
    void onSendMessage(text, pendingFile, () => setPendingFile(null));
  };

  return (
    <>
      {pendingFile && (
        <div className="px-3 py-2 bg-muted/60 border-t border-border/40 flex items-center justify-between shrink-0 text-xs">
          <div className="flex items-center gap-2 min-w-0">
            {pendingFile.type === 'image' ? (
              <ImageIcon size={16} className="text-primary shrink-0" />
            ) : pendingFile.type === 'video' ? (
              <Video size={16} className="text-primary shrink-0" />
            ) : (
              <FileText size={16} className="text-primary shrink-0" />
            )}
            <span className="fit-clamp font-medium">{pendingFile.name}</span>
          </div>
          <button
            type="button"
            aria-label="Quitar archivo adjunto"
            onClick={() => setPendingFile(null)}
            className="p-1 text-muted-foreground hover:text-destructive rounded transition-colors"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {isLiveTracking && (
        <div className="px-3 py-2 bg-emerald-500/15 border-t border-emerald-500/30 flex items-center justify-between text-xs shrink-0">
          <div className="flex items-center gap-2 text-emerald-400 font-semibold">
            <span className="relative flex h-2.5 w-2.5">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500" />
            </span>
            <span>Compartiendo ubicación GPS en tiempo real</span>
          </div>
          <button
            type="button"
            onClick={onStopLiveLocation}
            className="px-2.5 py-1 rounded-md bg-emerald-500/25 hover:bg-emerald-500/35 text-emerald-200 font-bold text-[11px] transition-colors"
          >
            Detener
          </button>
        </div>
      )}

      {showLocationOptions && (
        <div className="p-2.5 bg-card/95 border-t border-white/10 flex flex-col gap-1.5 text-xs shrink-0 backdrop-blur-md">
          <div className="flex items-center justify-between px-1">
            <p className="font-bold text-[11px] text-muted-foreground uppercase tracking-wider">
              Ubicación GPS Móvil
            </p>
            <button
              type="button"
              aria-label="Cerrar opciones de ubicación"
              onClick={onCloseLocationOptions}
              className="p-1 text-muted-foreground hover:text-foreground rounded"
            >
              <X size={14} />
            </button>
          </div>
          <button
            type="button"
            disabled={isGettingLocation}
            onClick={onSendCurrentLocation}
            className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl hover:bg-white/5 text-foreground text-left transition-colors font-medium min-h-[44px]"
          >
            {isGettingLocation ? (
              <Loader2 size={18} className="animate-spin text-primary shrink-0" />
            ) : (
              <MapPin size={18} className="text-primary shrink-0" />
            )}
            <div className="flex-1 min-w-0">
              <p className="font-semibold text-xs">Enviar ubicación actual</p>
              <p className="text-[11px] text-muted-foreground">
                Punto GPS único con coordenadas del predio
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={onToggleLiveLocation}
            className={cn(
              'w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-left transition-colors font-medium min-h-[44px]',
              isLiveTracking
                ? 'bg-rose-500/10 hover:bg-rose-500/20 text-rose-400'
                : 'hover:bg-white/5 text-foreground'
            )}
          >
            <Radio
              size={18}
              className={
                isLiveTracking
                  ? 'text-rose-400 animate-pulse shrink-0'
                  : 'text-emerald-400 shrink-0'
              }
            />
            <div className="flex-1 min-w-0">
              <p className="font-semibold text-xs">
                {isLiveTracking ? 'Detener transmisión en vivo' : 'Compartir en tiempo real'}
              </p>
              <p className="text-[11px] text-muted-foreground">
                {isLiveTracking
                  ? 'Finalizar actualización continua'
                  : 'Transmite coordenadas automáticamente mientras te mueves'}
              </p>
            </div>
          </button>
        </div>
      )}

      <div className="p-3 bg-background/40 backdrop-blur-xl border-t border-white/5 shrink-0">
        <form onSubmit={handleSubmit} className="flex items-center gap-2">
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleFileSelect}
            className="hidden"
            accept="image/*,video/*,audio/*,.pdf,.doc,.docx,.xls,.xlsx,.txt,.csv,.ppt,.pptx"
          />

          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => fileInputRef.current?.click()}
            className="h-11 w-11 shrink-0 rounded-xl text-muted-foreground hover:text-primary hover:bg-white/5"
            title="Adjuntar documento, imagen o video"
            aria-label="Adjuntar documento, imagen o video"
          >
            <Paperclip size={18} />
          </Button>

          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={onToggleLocationOptions}
            className={cn(
              'h-11 w-11 shrink-0 rounded-xl transition-all',
              isLiveTracking
                ? 'text-emerald-400 bg-emerald-500/15 animate-pulse border border-emerald-500/30'
                : showLocationOptions
                  ? 'text-primary bg-white/10'
                  : 'text-muted-foreground hover:text-primary hover:bg-white/5'
            )}
            title="Enviar o compartir ubicación GPS"
            aria-label="Enviar o compartir ubicación GPS"
          >
            <MapPin size={18} />
          </Button>

          <Input
            placeholder="Escribe un mensaje..."
            aria-label="Escribe un mensaje"
            value={newMessage}
            onChange={(e) => setNewMessage(e.target.value)}
            className="flex-1 h-11 bg-background border-white/5 focus-visible:ring-primary rounded-xl text-sm"
            autoFocus
          />
          <Button
            type="submit"
            size="icon"
            aria-label="Enviar mensaje"
            disabled={(!newMessage.trim() && !pendingFile) || sending || uploading}
            className="bg-primary hover:bg-primary/90 h-11 w-11 shrink-0 rounded-xl shadow-md transition-all active:scale-95 disabled:opacity-50"
          >
            {sending || uploading ? (
              <Loader2 size={18} className="animate-spin" />
            ) : (
              <Send size={18} className={newMessage.trim() ? 'ml-1' : ''} />
            )}
          </Button>
        </form>
      </div>
    </>
  );
};
