import React from 'react';
import { Compass, Download, FileText, MapPin, Navigation } from 'lucide-react';
import type { ChatMessage } from '@/entities/user/api/chat.service';
import { cn } from '@/shared/ui/cn';

interface ChatAttachmentProps {
  message: ChatMessage;
}

export const ChatAttachment: React.FC<ChatAttachmentProps> = ({ message: msg }) => {
  if (!msg.attachment_url) return null;
  const type = msg.attachment_type || 'file';

  if (type === 'location' || type === 'live_location') {
    const isLive = type === 'live_location';
    const match = (msg.attachment_url || '').match(/q=([+-]?\d+\.?\d*),([+-]?\d+\.?\d*)/);
    const lat = match?.[1] || '';
    const lng = match?.[2] || '';
    const wazeUrl = lat && lng ? `https://waze.com/ul?ll=${lat},${lng}&navigate=yes` : null;

    return (
      <div className="my-1.5 p-3 rounded-xl bg-background/90 border border-border/60 text-foreground text-xs shadow-sm space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div
              className={cn(
                'p-2 rounded-lg flex items-center justify-center shrink-0',
                isLive ? 'bg-emerald-500/20 text-emerald-400' : 'bg-primary/20 text-primary'
              )}
            >
              <MapPin size={18} />
            </div>
            <div>
              <p className="font-bold text-xs">
                {isLive ? 'Ubicación en tiempo real' : 'Ubicación GPS'}
              </p>
              {lat && lng ? (
                <p className="text-[11px] text-muted-foreground font-mono">
                  {Number(lat).toFixed(5)}, {Number(lng).toFixed(5)}
                </p>
              ) : (
                <p className="text-[11px] text-muted-foreground">
                  {msg.attachment_name || 'Coordenadas del predio'}
                </p>
              )}
            </div>
          </div>
          {isLive && (
            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-black uppercase tracking-wider bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
              <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
              En vivo
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 pt-1 border-t border-border/30">
          <a
            href={msg.attachment_url}
            target="_blank"
            rel="noopener noreferrer"
            className="flex-1 inline-flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg bg-primary/10 hover:bg-primary/20 text-primary font-bold text-[11px] transition-colors border border-primary/20 min-h-[36px]"
          >
            <Navigation size={13} />
            Google Maps
          </a>
          {wazeUrl && (
            <a
              href={wazeUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex-1 inline-flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg bg-sky-500/10 hover:bg-sky-500/20 text-sky-400 font-bold text-[11px] transition-colors border border-sky-500/20 min-h-[36px]"
            >
              <Compass size={13} />
              Waze
            </a>
          )}
        </div>
      </div>
    );
  }

  if (type === 'image') {
    return (
      <a
        href={msg.attachment_url}
        target="_blank"
        rel="noopener noreferrer"
        className="block my-1 rounded-lg overflow-hidden border border-border/40 hover:opacity-90 transition-opacity"
      >
        <img
          src={msg.attachment_url}
          alt={msg.attachment_name || 'Imagen adjunta'}
          loading="lazy"
          decoding="async"
          className="max-h-48 max-w-full rounded object-cover"
        />
      </a>
    );
  }

  if (type === 'video') {
    return (
      <div className="my-1 rounded-lg overflow-hidden border border-border/40 bg-black/40">
        <video
          src={msg.attachment_url}
          preload="none"
          controls
          className="max-h-48 max-w-full rounded"
        />
      </div>
    );
  }

  return (
    <a
      href={msg.attachment_url}
      target="_blank"
      rel="noopener noreferrer"
      download={msg.attachment_name || 'archivo'}
      className="my-1.5 flex items-center gap-2 p-2.5 rounded-lg bg-background/80 hover:bg-background border border-border/60 text-foreground text-xs transition-colors"
    >
      <FileText className="h-5 w-5 text-primary shrink-0" />
      <div className="flex-1 min-w-0">
        <p className="fit-clamp font-semibold text-xs">{msg.attachment_name || 'Documento'}</p>
        <span className="text-[11px] text-muted-foreground uppercase">Descargar archivo</span>
      </div>
      <Download size={14} className="text-muted-foreground shrink-0" />
    </a>
  );
};
