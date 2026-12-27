import {
  BadgeCheck,
  Building2,
  CalendarClock,
  Hash,
  IdCard,
  Layers,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
} from "lucide-react";
import type React from "react";
import { Badge } from "@/shared/ui/badge";
import { cn } from "@/shared/ui/cn";
import type { UserWithProfile } from "../../types";
import { localFormatDateTime } from "./helpers";

interface PrimaryFincaInfo {
  finca_name?: string;
  name?: string;
  finca_type?: string | null;
  type?: string | null;
}

interface UserContactTabProps {
  item: UserWithProfile;
  primaryFinca?: PrimaryFincaInfo;
  fincasCount: number;
  activeFincasCount: number;
  isActive: boolean;
  access?: { label: string; color: string } | null;
  accountAgeDays: number | null;
  fincaAgeDays: number | null;
}

export const UserContactTab: React.FC<UserContactTabProps> = ({
  item,
  primaryFinca,
  fincasCount,
  activeFincasCount,
  isActive,
  access,
  accountAgeDays,
  fincaAgeDays,
}) => (
  <div className="bg-card border border-border/40 p-6 rounded-[2.5rem] shadow-sm space-y-4">
    <h3 className="text-xs font-black uppercase tracking-widest text-muted-foreground flex items-center gap-2 mb-4 border-b border-border/30 pb-3">
      <IdCard size={16} className="text-primary" aria-hidden="true" />{" "}
      Información Personal y de Contacto
    </h3>

    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
      <div className="rounded-2xl border border-border/40 bg-muted/20 p-4 hover:bg-muted/30 hover:border-border/60 transition-all duration-200 group">
        <div className="flex items-center gap-2 text-muted-foreground group-hover:text-primary transition-colors">
          <IdCard size={14} aria-hidden="true" />
          <span className="text-[11px] font-black uppercase tracking-widest">
            Cédula / Identificación
          </span>
        </div>
        <p className="text-base font-mono font-black text-foreground mt-2">
          {item.identification}
        </p>
      </div>

      <div className="rounded-2xl border border-border/40 bg-muted/20 p-4 hover:bg-muted/30 hover:border-border/60 transition-all duration-200 group">
        <div className="flex items-center gap-2 text-muted-foreground group-hover:text-primary transition-colors">
          <Mail size={14} aria-hidden="true" />
          <span className="text-[11px] font-black uppercase tracking-widest">
            Correo Electrónico
          </span>
        </div>
        <p
          className="text-sm font-semibold text-foreground fit-clamp mt-2"
          title={item.email}
        >
          {item.email}
        </p>
      </div>

      <div className="rounded-2xl border border-border/40 bg-muted/20 p-4 hover:bg-muted/30 hover:border-border/60 transition-all duration-200 group">
        <div className="flex items-center gap-2 text-muted-foreground group-hover:text-primary transition-colors">
          <Phone size={14} aria-hidden="true" />
          <span className="text-[11px] font-black uppercase tracking-widest">
            Teléfono de Contacto
          </span>
        </div>
        <p className="text-base font-bold text-foreground mt-2">
          {item.phone || "No registrado"}
        </p>
      </div>

      <div className="rounded-2xl border border-border/40 bg-muted/20 p-4 hover:bg-muted/30 hover:border-border/60 transition-all duration-200 group">
        <div className="flex items-center gap-2 text-muted-foreground group-hover:text-primary transition-colors">
          <MapPin size={14} aria-hidden="true" />
          <span className="text-[11px] font-black uppercase tracking-widest">
            Dirección / Vereda
          </span>
        </div>
        <p
          className="text-sm font-bold text-foreground mt-2 fit-clamp"
          title={item.address || "No registrada"}
        >
          {item.address || "No registrada"}
        </p>
      </div>

      <div className="rounded-2xl border border-border/40 bg-muted/20 p-4 hover:bg-muted/30 hover:border-border/60 transition-all duration-200 group">
        <div className="flex items-center gap-2 text-muted-foreground group-hover:text-primary transition-colors">
          <Building2 size={14} aria-hidden="true" />
          <span className="text-[11px] font-black uppercase tracking-widest">
            Finca Principal
          </span>
        </div>
        <p
          className="text-sm font-bold text-foreground mt-2 fit-clamp"
          title={
            primaryFinca?.finca_name || primaryFinca?.name || "Sin finca asignada"
          }
        >
          {primaryFinca?.finca_name || primaryFinca?.name || "Sin finca asignada"}
        </p>
        <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mt-0.5">
          {primaryFinca?.finca_type || primaryFinca?.type || "Sin tipo"}
        </p>
      </div>

      <div className="rounded-2xl border border-border/40 bg-muted/20 p-4 hover:bg-muted/30 hover:border-border/60 transition-all duration-200 group">
        <div className="flex items-center gap-2 text-muted-foreground group-hover:text-primary transition-colors">
          <Layers size={14} aria-hidden="true" />
          <span className="text-[11px] font-black uppercase tracking-widest">
            Predios Vinculados
          </span>
        </div>
        <p className="text-base font-black text-foreground mt-2">
          {fincasCount}
          {item.is_multi_finca && (
            <span className="ml-2 text-[11px] font-black uppercase tracking-widest text-primary">
              Multi-finca
            </span>
          )}
        </p>
        <p className="text-[11px] font-semibold text-muted-foreground mt-1">
          {activeFincasCount} activas · {fincasCount - activeFincasCount} inactivas
        </p>
      </div>

      <div className="rounded-2xl border border-border/40 bg-muted/20 p-4 hover:bg-muted/30 hover:border-border/60 transition-all duration-200 group">
        <div className="flex items-center gap-2 text-muted-foreground group-hover:text-primary transition-colors">
          <CalendarClock size={14} aria-hidden="true" />
          <span className="text-[11px] font-black uppercase tracking-widest">
            Última Actualización
          </span>
        </div>
        <p className="text-sm font-bold text-foreground mt-2">
          {localFormatDateTime(item.updated_at)}
        </p>
      </div>

      <div className="rounded-2xl border border-border/40 bg-muted/20 p-4 hover:bg-muted/30 hover:border-border/60 transition-all duration-200 group">
        <div className="flex items-center gap-2 text-muted-foreground group-hover:text-primary transition-colors">
          <Hash size={14} aria-hidden="true" />
          <span className="text-[11px] font-black uppercase tracking-widest">
            Identificador Interno
          </span>
        </div>
        <p className="text-sm font-mono font-bold text-foreground mt-2">
          #{item.id}
        </p>
      </div>
    </div>

    <div className="rounded-2xl border border-border/40 bg-muted/20 p-4 mt-2">
      <div className="flex items-center gap-2 text-muted-foreground">
        <ShieldCheck size={14} aria-hidden="true" />
        <span className="text-[11px] font-black uppercase tracking-widest">
          Estado y Permisos
        </span>
      </div>
      <div className="flex flex-wrap gap-2 mt-3">
        <Badge
          variant="outline"
          className={cn(
            "font-black uppercase py-0.5 px-3 rounded-full border text-[11px]",
            access?.color,
          )}
        >
          Acceso: {access?.label || item.approval_status || "Sin estado"}
        </Badge>
        <Badge
          variant="secondary"
          className="font-black uppercase py-0.5 px-3 rounded-full text-[11px]"
        >
          Cuenta creada: {localFormatDateTime(item.created_at).split(",")[0]}
        </Badge>
        <Badge
          variant="outline"
          className={cn(
            "font-black uppercase py-0.5 px-3 rounded-full border text-[11px] gap-1",
            isActive
              ? "bg-emerald-500/10 text-emerald-700 border-emerald-500/25"
              : "bg-slate-500/10 text-slate-600 border-slate-500/25",
          )}
        >
          <BadgeCheck size={11} aria-hidden="true" />
          {isActive ? "Cuenta activa" : "Cuenta inactiva"}
        </Badge>
        {accountAgeDays !== null && (
          <Badge
            variant="secondary"
            className="font-black uppercase py-0.5 px-3 rounded-full text-[11px]"
          >
            {accountAgeDays} días desde el registro
          </Badge>
        )}
        {fincaAgeDays !== null && (
          <Badge
            variant="secondary"
            className="font-black uppercase py-0.5 px-3 rounded-full text-[11px]"
          >
            {fincaAgeDays} días desde la primera membresía
          </Badge>
        )}
      </div>
    </div>
  </div>
);
