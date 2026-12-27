import { MessageSquare, ZoomIn } from "lucide-react";
import type React from "react";
import { openFloatingChat } from "@/features/chat/model/floatingChat";
import { Badge } from "@/shared/ui/badge";
import { Button } from "@/shared/ui/button";
import { cn } from "@/shared/ui/cn";
import { UserAvatarUpload } from "@/widgets/dashboard/users/UserAvatarUpload";
import type { UserWithProfile } from "../../types";

interface PrimaryFincaInfo {
  finca_name?: string;
  name?: string;
}

interface UserDetailHeroProps {
  item: UserWithProfile;
  isActive: boolean;
  access?: { label: string; color: string } | null;
  primaryFinca?: PrimaryFincaInfo;
  chat: { enabled: boolean; reason: string };
  onPreviewImage?: (url: string, title: string) => void;
  onStartChat?: (user: UserWithProfile) => void;
  onAvatarUpdated?: (userId: number, avatarUrl: string | null) => void;
}

export const UserDetailHero: React.FC<UserDetailHeroProps> = ({
  item,
  isActive,
  access,
  primaryFinca,
  chat,
  onPreviewImage,
  onStartChat,
  onAvatarUpdated,
}) => (
  <div className="relative overflow-hidden rounded-2xl border border-border/50 bg-gradient-to-br from-card via-card to-primary/5 p-4 sm:p-5 shadow-lg shrink-0">
    <div className="absolute -right-24 -top-24 h-64 w-64 rounded-full bg-primary/5 blur-3xl pointer-events-none" />
    <div className="relative z-10 flex flex-col md:flex-row items-center md:items-start justify-between gap-6">
      <div className="flex flex-col sm:flex-row items-center gap-5 text-center sm:text-left">
        <div className="shrink-0 relative group/avatar">
          <UserAvatarUpload
            userId={item.id!}
            currentAvatarUrl={item.avatar_url}
            firstName={item.fullname?.split(" ")[0]}
            lastName={item.fullname?.split(" ")[1]}
            size="xl"
            onUpdate={(url) => onAvatarUpdated?.(Number(item.id), url)}
          />
          {item.avatar_url && onPreviewImage && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onPreviewImage(item.avatar_url!, item.fullname || "Usuario");
              }}
              className="absolute bottom-1 right-1 p-2 bg-background border-2 border-border rounded-full shadow-lg text-muted-foreground hover:text-primary transition-colors hover:scale-110 z-20"
              title="Ver foto de perfil"
              aria-label="Ver foto de perfil"
            >
              <ZoomIn size={16} aria-hidden="true" />
            </button>
          )}
        </div>
        <div className="space-y-2">
          <div>
            <h2 className="text-2xl sm:text-3xl font-black tracking-tight text-foreground leading-tight">
              {item.fullname}
            </h2>
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 mt-1.5">
              <Badge
                variant="outline"
                className="text-[11px] font-black uppercase py-0.5 px-3 border-primary/20 text-primary bg-primary/5 rounded-full"
              >
                {item.role}
              </Badge>
              <div
                className={cn(
                  "flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-[11px] font-bold uppercase",
                  isActive
                    ? "bg-emerald-500/10 text-emerald-600 border-emerald-500/20"
                    : "bg-muted text-muted-foreground border-border",
                )}
              >
                <div
                  className={cn(
                    "h-1.5 w-1.5 rounded-full",
                    isActive
                      ? "bg-emerald-500 animate-pulse"
                      : "bg-muted-foreground",
                  )}
                />
                {isActive ? "Cuenta activa" : "Cuenta inactiva"}
              </div>
              {access && (
                <Badge
                  variant="outline"
                  className={cn(
                    "rounded-full border px-2.5 py-0.5 text-[11px] font-bold uppercase",
                    access.color,
                  )}
                >
                  Acceso {access.label}
                </Badge>
              )}
            </div>
            <p className="text-xs font-medium text-muted-foreground">
              {item.email || "Sin correo registrado"}
              {primaryFinca && (
                <>
                  {" "}
                  · {primaryFinca.finca_name || primaryFinca.name || "Sin finca principal"}
                </>
              )}
            </p>
          </div>
        </div>
      </div>
      <div className="flex flex-wrap gap-2 shrink-0">
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={!chat.enabled}
          title={chat.reason}
          aria-label={chat.reason}
          onClick={(e) => {
            e.stopPropagation();
            if (!chat.enabled) return;
            if (onStartChat) onStartChat(item);
            else
              openFloatingChat({
                id: Number(item.id),
                fullname: item.fullname,
                role: item.role,
              });
          }}
          className="h-10 rounded-2xl font-bold bg-primary/5 text-primary border-primary/20 hover:bg-primary/10 transition-all duration-300 disabled:cursor-not-allowed disabled:opacity-45"
        >
          <MessageSquare size={16} className="mr-2" aria-hidden="true" /> Enviar Mensaje
        </Button>
      </div>
    </div>
  </div>
);
