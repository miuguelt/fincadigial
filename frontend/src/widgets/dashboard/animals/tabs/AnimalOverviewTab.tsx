import React from 'react';
import {
  Scale,
  Calendar,
  ClipboardList,
  MapPin,
  Heart,
  Activity,
  Plus,
} from 'lucide-react';
import { cn } from '@/shared/ui/cn';
import { Badge } from '@/shared/ui/badge';
import { CollapsibleCard } from '@/shared/ui/common/CollapsibleCard';
import { LivestockTagWidget } from '../LivestockTagWidget';
import { AlertsSection } from '../AlertsSection';
import { AnimalOverviewCharts } from '../components/AnimalOverviewCharts';

function DetailField({
  label,
  value,
  children,
}: {
  label: string;
  value?: any;
  children?: React.ReactNode;
}) {
  return (
    <div className="space-y-1 p-3 rounded-xl bg-background/70 dark:bg-card/40 border border-border/50 transition-all hover:border-border/90">
      <div className="text-[11px] uppercase tracking-wider font-bold text-muted-foreground">
        {label}
      </div>
      {children || (
        <div className="text-sm font-bold text-foreground fit-clamp">
          {value ?? '-'}
        </div>
      )}
    </div>
  );
}

function HeroKpiCard({
  label,
  value,
  sub,
  icon,
  accent = 'emerald',
  action,
}: {
  label: string;
  value: React.ReactNode;
  sub?: React.ReactNode;
  icon: React.ReactNode;
  accent?: 'emerald' | 'blue' | 'amber' | 'purple';
  action?: React.ReactNode;
}) {
  const accentStyles: Record<string, { bg: string; ring: string }> = {
    emerald: {
      bg: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
      ring: 'hover:border-emerald-500/40',
    },
    blue: {
      bg: 'bg-blue-500/10 text-blue-600 dark:text-blue-400',
      ring: 'hover:border-blue-500/40',
    },
    amber: {
      bg: 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
      ring: 'hover:border-amber-500/40',
    },
    purple: {
      bg: 'bg-purple-500/10 text-purple-600 dark:text-purple-400',
      ring: 'hover:border-purple-500/40',
    },
  };
  const cfg = accentStyles[accent] || accentStyles.emerald;

  return (
    <div
      className={cn(
        'relative overflow-hidden rounded-xl border border-border/60 dark:border-white/10 bg-card/80 dark:bg-card/40 p-3.5 transition-all duration-200 hover:shadow-md hover:-translate-y-0.5',
        cfg.ring
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
          {label}
        </span>
        <div className="flex items-center gap-1.5 shrink-0">
          {action}
          <div className={cn('h-7 w-7 rounded-lg flex items-center justify-center shrink-0', cfg.bg)}>
            {icon}
          </div>
        </div>
      </div>
      <div
        className="mt-1 text-lg font-black text-foreground tabular-nums tracking-tight fit-clamp"
        title={typeof value === 'string' || typeof value === 'number' ? String(value) : undefined}
      >
        {value}
      </div>
      {sub && (
        <div className="text-[11px] text-muted-foreground font-medium mt-0.5 fit-clamp">
          {sub}
        </div>
      )}
    </div>
  );
}

interface AnimalOverviewTabProps {
  animal: any;
  breedLabel: string;
  fatherLabel: string;
  motherLabel: string;
  currentPotreroName: string;
  bentoDaysInField: number | null;
  controls: any[];
  vaccinations?: any[];
  treatments?: any[];
  diseases: any[];
  fields?: any[];
  healthAlerts: any[];
  bentoGdpStats: any;
  activeDiseasesCount?: number;
  curedDiseasesCount?: number;
  onFatherClick?: (id: number) => void;
  onMotherClick?: (id: number) => void;
  formatDate: (dateStr: string) => string;
  /** Acceso rápido para registrar un nuevo control de peso desde el resumen. */
  onRegisterWeight?: () => void;
}

export const AnimalOverviewTab: React.FC<AnimalOverviewTabProps> = ({
  animal,
  breedLabel,
  fatherLabel,
  motherLabel,
  currentPotreroName,
  bentoDaysInField,
  controls,
  diseases,
  healthAlerts,
  bentoGdpStats,
  onFatherClick,
  onMotherClick,
  formatDate,
  onRegisterWeight,
}) => {
  const gender = animal.sex || animal.gender;
  const status = animal.status || 'Vivo';
  const displayWeight = animal.weight ? `${animal.weight} kg` : '-';
  const ageMonths = animal.age_in_months ?? '-';
  const ageDays = animal.age_in_days ?? '-';
  const birthDate = animal.birth_date ? formatDate(animal.birth_date) : '-';
  const stageLabel =
    animal.is_adult === true ? 'Adulto' : animal.is_adult === false ? 'Cría / Joven' : 'Sin etapa';

  const latestControlDate = React.useMemo(() => {
    if (!controls || controls.length === 0) return '-';
    const sorted = [...controls]
      .filter((c) => c.checkup_date)
      .sort((a, b) => new Date(b.checkup_date).getTime() - new Date(a.checkup_date).getTime());
    return sorted.length > 0 ? formatDate(sorted[0].checkup_date) : '-';
  }, [controls, formatDate]);

  // Variación de peso entre los dos últimos controles
  const lastWeightDelta = React.useMemo(() => {
    const sorted = [...(controls || [])]
      .filter((c) => c.weight && c.checkup_date)
      .sort((a, b) => new Date(b.checkup_date).getTime() - new Date(a.checkup_date).getTime());
    if (sorted.length >= 2) {
      const delta = Number(sorted[0].weight) - Number(sorted[1].weight);
      if (delta !== 0) {
        return `${delta > 0 ? '+' : ''}${delta.toFixed(1)} kg`;
      }
    }
    return null;
  }, [controls]);

  const fatherId = Number(animal.idFather || animal.father_id);
  const motherId = Number(animal.idMother || animal.mother_id);

  return (
    <div className="space-y-4">
      {/* 1. 4 KPIs esenciales en el primer pantallazo */}
      <div data-testid="overview-hero-kpis" className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <HeroKpiCard
          label="Peso Actual"
          value={displayWeight}
          sub={
            <span>
              {latestControlDate !== '-' ? `Reg. ${latestControlDate}` : 'Sin pesaje'}
              {lastWeightDelta && (
                <span
                  className={
                    lastWeightDelta.startsWith('+')
                      ? 'text-emerald-600 dark:text-emerald-400 font-bold ml-1'
                      : 'text-amber-600 dark:text-amber-400 font-bold ml-1'
                  }
                >
                  · {lastWeightDelta}
                </span>
              )}
            </span>
          }
          icon={<Scale className="h-4 w-4" />}
          accent="emerald"
          action={
            onRegisterWeight ? (
              <button
                type="button"
                onClick={onRegisterWeight}
                title="Registrar nuevo control de peso"
                className="inline-flex items-center gap-1 h-7 px-2 rounded-lg bg-primary/10 text-primary hover:bg-primary/20 text-[11px] font-bold transition-all duration-150 active:scale-95"
              >
                <Plus className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Pesar</span>
              </button>
            ) : undefined
          }
        />

        <HeroKpiCard
          label="Edad y Etapa"
          value={ageMonths !== '-' ? `${ageMonths} meses` : stageLabel}
          sub={`${stageLabel}${birthDate !== '-' ? ` · Nac. ${birthDate}` : ''}`}
          icon={<Calendar className="h-4 w-4" />}
          accent="blue"
        />

        <HeroKpiCard
          label="Potrero Actual"
          value={currentPotreroName}
          sub={
            bentoDaysInField !== null
              ? `${bentoDaysInField} ${bentoDaysInField === 1 ? 'día' : 'días'} de permanencia`
              : 'Sin rotación reciente'
          }
          icon={<MapPin className="h-4 w-4" />}
          accent="amber"
        />

        <HeroKpiCard
          label="Último Control / GDP"
          value={bentoGdpStats ? `${Number(bentoGdpStats.gdp) >= 0 ? '+' : ''}${bentoGdpStats.gdp} kg/d` : latestControlDate}
          sub={
            bentoGdpStats
              ? `Ctrl. ${latestControlDate} · ${controls.length} controles`
              : controls.length > 0
              ? `${controls.length} ${controls.length === 1 ? 'control' : 'controles'}`
              : 'Sin controles registrados'
          }
          icon={<ClipboardList className="h-4 w-4" />}
          accent="purple"
        />
      </div>

      {/* 2. Bento de 2 gráficos Recharts siempre visibles (incluso con 1 solo registro) */}
      <AnimalOverviewCharts
        animal={animal}
        breedLabel={breedLabel}
        controls={controls}
        diseases={diseases}
      />

      {/* 3. Bloque compacto de Genealogía (Padre / Madre) */}
      <div
        data-testid="overview-genealogy-block"
        className="grid grid-cols-1 sm:grid-cols-2 gap-3"
      >
        <div
          onClick={onFatherClick && fatherId > 0 ? () => onFatherClick(fatherId) : undefined}
          className={cn(
            'rounded-xl border border-blue-500/20 bg-blue-500/5 dark:bg-blue-950/20 p-3.5 flex items-center justify-between gap-3 transition-all',
            fatherId > 0 && onFatherClick ? 'cursor-pointer hover:border-blue-500/40 hover:shadow-sm' : ''
          )}
          role={fatherId > 0 && onFatherClick ? 'button' : undefined}
          tabIndex={fatherId > 0 && onFatherClick ? 0 : undefined}
          onKeyDown={
            fatherId > 0 && onFatherClick
              ? (e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onFatherClick(fatherId);
                  }
                }
              : undefined
          }
        >
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-blue-700 dark:text-blue-400">
              <Activity className="h-3.5 w-3.5 shrink-0" />
              <span>Padre</span>
            </div>
            <p className="mt-1 text-sm font-black text-foreground fit-clamp">
              {fatherLabel === '-' ? 'N/A' : fatherLabel}
            </p>
          </div>
          {fatherId > 0 && onFatherClick && (
            <span className="text-[11px] font-semibold text-blue-700 dark:text-blue-300 underline shrink-0">
              Ver Ficha
            </span>
          )}
        </div>

        <div
          onClick={onMotherClick && motherId > 0 ? () => onMotherClick(motherId) : undefined}
          className={cn(
            'rounded-xl border border-pink-500/20 bg-pink-500/5 dark:bg-pink-950/20 p-3.5 flex items-center justify-between gap-3 transition-all',
            motherId > 0 && onMotherClick ? 'cursor-pointer hover:border-pink-500/40 hover:shadow-sm' : ''
          )}
          role={motherId > 0 && onMotherClick ? 'button' : undefined}
          tabIndex={motherId > 0 && onMotherClick ? 0 : undefined}
          onKeyDown={
            motherId > 0 && onMotherClick
              ? (e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onMotherClick(motherId);
                  }
                }
              : undefined
          }
        >
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-pink-700 dark:text-pink-400">
              <Heart className="h-3.5 w-3.5 shrink-0" />
              <span>Madre</span>
            </div>
            <p className="mt-1 text-sm font-black text-foreground fit-clamp">
              {motherLabel === '-' ? 'N/A' : motherLabel}
            </p>
          </div>
          {motherId > 0 && onMotherClick && (
            <span className="text-[11px] font-semibold text-pink-700 dark:text-pink-300 underline shrink-0">
              Ver Ficha
            </span>
          )}
        </div>
      </div>

      {/* Alertas Veterinarias */}
      <AlertsSection animalId={animal.id} healthAlerts={healthAlerts} />

      {/* Información Básica y Trazabilidad ICA */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <CollapsibleCard
          title="Ficha y Datos Generales"
          defaultCollapsed={false}
          accent="blue"
        >
          <div className="grid grid-cols-2 gap-3">
            <DetailField label="ID Base de Datos" value={`#${animal.id}`} />
            <DetailField label="Número de Chapa / Registro" value={animal.record || '-'} />
            <DetailField label="Raza Ganadera" value={breedLabel} />
            <DetailField label="Sexo">
              <Badge
                variant="secondary"
                className={cn(
                  'text-xs font-semibold',
                  gender === 'Macho'
                    ? 'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300'
                    : gender === 'Hembra'
                    ? 'bg-pink-100 text-pink-800 dark:bg-pink-950 dark:text-pink-300'
                    : 'bg-purple-100 text-purple-800 dark:bg-purple-950 dark:text-purple-300'
                )}
              >
                {gender || '-'}
              </Badge>
            </DetailField>
            <DetailField label="Estado Actual">
              <Badge
                variant="outline"
                className={cn(
                  'text-xs font-semibold',
                  status === 'Vivo'
                    ? 'bg-green-50 text-green-700 border-green-200 dark:bg-green-950 dark:text-green-400'
                    : status === 'Enfermo'
                    ? 'bg-red-50 text-red-700 border-red-200 dark:bg-red-950 dark:text-red-400'
                    : 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950 dark:text-blue-400'
                )}
              >
                {status}
              </Badge>
            </DetailField>
            <DetailField label="Fecha Nacimiento" value={birthDate} />
            <DetailField label="Edad en Días" value={ageDays !== '-' ? `${ageDays} días` : '-'} />
            <DetailField label="Lote Ganadero" value={animal.lot_name || animal.lot || '-'} />
          </div>
        </CollapsibleCard>

        <CollapsibleCard
          title="Trazabilidad y Movimientos ICA"
          defaultCollapsed={false}
          accent="emerald"
        >
          <div className="grid grid-cols-2 gap-3">
            <DetailField label="Fecha de Ingreso a Finca" value={animal.entry_date ? formatDate(animal.entry_date) : '-'} />
            <DetailField label="Fecha de Compra" value={animal.purchase_date ? formatDate(animal.purchase_date) : '-'} />
            <DetailField label="Fecha de Salida" value={animal.exit_date ? formatDate(animal.exit_date) : '-'} />
            <DetailField label="Fecha de Venta" value={animal.sale_date ? formatDate(animal.sale_date) : '-'} />
            <div className="col-span-2">
              <DetailField label="Motivo de Salida / Novedad" value={animal.exit_reason || 'Sin novedad de salida registrada'} />
            </div>
          </div>
        </CollapsibleCard>
      </div>

      {/* Identificación Digital QR & NFC */}
      <CollapsibleCard
        title="Identificación Digital Inteligente (QR y NFC)"
        defaultCollapsed={true}
        accent="purple"
      >
        <LivestockTagWidget animal={animal} />
      </CollapsibleCard>

      {/* Notas / Observaciones */}
      {animal.notes && (
        <CollapsibleCard
          title="Notas de Campo y Observaciones"
          defaultCollapsed={true}
          accent="slate"
        >
          <p className="text-sm text-foreground/80 leading-relaxed whitespace-pre-wrap p-2 rounded-xl bg-background/50 border border-border/40">
            {animal.notes}
          </p>
        </CollapsibleCard>
      )}
    </div>
  );
};
