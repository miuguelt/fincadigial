import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, MapPinned, Milk, Scale } from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { SkeletonCard } from '@/shared/ui/skeleton';
import {
  useOperationalOverviewData,
  type OperationalOverviewData,
} from './useOperationalOverviewData';

export interface HerdOperationalChartsProps {
  /** Datos inyectados opcionalmente (útil en pruebas o vistas pre-cargadas). */
  data?: Partial<OperationalOverviewData>;
}

const tooltipStyle: React.CSSProperties = {
  background: 'var(--card)',
  border: '1px solid var(--border)',
  borderRadius: '0.75rem',
  fontSize: '12px',
  color: 'var(--foreground)',
};

const EMPTY_OPERATIONAL_DATA: OperationalOverviewData = {
  milkPoints: [],
  milkTotalLiters: 0,
  milkAvgDailyLiters: 0,
  pasturePoints: [],
  totalFields: 0,
  occupiedFields: 0,
  fieldUtilizationPct: null,
  weightTrends: [],
  gdpSummary: {
    averageDailyGainKg: null,
    bestDailyGainKg: null,
    animalsAnalyzed: 0,
    periodLabel: null,
  },
  isLoading: false,
};

function LiveHerdOperationalCharts() {
  const liveData = useOperationalOverviewData();
  return <HerdOperationalChartsView resolved={liveData} showSkeleton={liveData.isLoading} />;
}

/**
 * Gráficos Operativos del Ganado en Bento Grid:
 * 1) Producción de leche semanal
 * 2) Ocupación y capacidad de potreros
 * 3) Ganancia diaria de peso (GDP) y evolución de peso promedio
 */
export function HerdOperationalCharts({ data }: HerdOperationalChartsProps) {
  if (!data) {
    return <LiveHerdOperationalCharts />;
  }

  const resolved: OperationalOverviewData = {
    ...EMPTY_OPERATIONAL_DATA,
    ...data,
    gdpSummary: data.gdpSummary ?? EMPTY_OPERATIONAL_DATA.gdpSummary,
  };

  return <HerdOperationalChartsView resolved={resolved} showSkeleton={false} />;
}

function HerdOperationalChartsView({
  resolved,
  showSkeleton,
}: {
  resolved: OperationalOverviewData;
  showSkeleton: boolean;
}) {
  const navigate = useNavigate();

  if (showSkeleton) {
    return (
      <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        <SkeletonCard className="h-[280px]" />
        <SkeletonCard className="h-[280px]" />
        <SkeletonCard className="h-[280px]" />
      </div>
    );
  }

  const hasMilkData = resolved.milkPoints.some((p) => p.liters > 0 || p.records > 0);
  const hasPastureData = resolved.pasturePoints.length > 0;
  const hasWeightTrends = resolved.weightTrends.length > 0;
  const hasGdpData = resolved.gdpSummary.averageDailyGainKg !== null || hasWeightTrends;

  return (
    <div className="mt-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold text-foreground sm:text-base">
            Gráficos Operativos del Ganado
          </h3>
          <p className="text-xs text-muted-foreground">
            Ordeño semanal, ocupación de potreros y ganancia diaria de peso (GDP)
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {/* 1. Producción de Leche */}
        <article className="flex min-w-0 flex-col justify-between overflow-hidden rounded-2xl border border-border bg-card p-4 shadow-sm sm:p-5">
          <div>
            <div className="mb-3 flex items-start justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sky-500/10 text-sky-600 dark:text-sky-400">
                  <Milk className="h-4 w-4" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <h4 className="fit-clamp text-sm font-bold text-foreground">Producción de leche</h4>
                  <p className="text-xs text-muted-foreground">Últimos 7 días</p>
                </div>
              </div>
              {hasMilkData && (
                <Badge variant="outline" className="shrink-0 tabular-nums">
                  {resolved.milkAvgDailyLiters.toLocaleString('es-CO')} L/día
                </Badge>
              )}
            </div>

            {hasMilkData ? (
              <div className="h-[190px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={resolved.milkPoints} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                    <defs>
                      <linearGradient id="milkOverviewGradient" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#0284c7" stopOpacity={0.35} />
                        <stop offset="95%" stopColor="#0284c7" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border)" />
                    <XAxis dataKey="label" tickLine={false} axisLine={false} fontSize={11} stroke="var(--muted-foreground)" />
                    <YAxis tickLine={false} axisLine={false} fontSize={11} width={44} stroke="var(--muted-foreground)" />
                    <Tooltip
                      contentStyle={tooltipStyle}
                      formatter={(value: number) => [`${Number(value).toLocaleString('es-CO')} L`, 'Litros ordeñados']}
                    />
                    <Area
                      type="monotone"
                      dataKey="liters"
                      stroke="#0284c7"
                      strokeWidth={2.5}
                      fillOpacity={1}
                      fill="url(#milkOverviewGradient)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="flex min-h-[190px] flex-col items-center justify-center gap-2 rounded-xl bg-muted/30 px-4 py-5 text-center">
                <Milk className="h-7 w-7 text-muted-foreground/60" aria-hidden="true" />
                <p className="text-sm font-semibold text-foreground">Sin registros de ordeño recientes</p>
                <p className="text-xs text-muted-foreground">
                  Registra los ordeños diarios para ver la curva semanal de litros.
                </p>
              </div>
            )}
          </div>

          <div className="mt-3 flex items-center justify-between border-t border-border/60 pt-3">
            <span className="text-xs text-muted-foreground tabular-nums">
              {hasMilkData
                ? `Total semana: ${resolved.milkTotalLiters.toLocaleString('es-CO')} L`
                : 'Módulo de ordeño'}
            </span>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => navigate('/admin/milk-production')}
              className="min-h-[44px] gap-1.5 px-3 text-xs font-bold text-primary"
            >
              Ver leche
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Button>
          </div>
        </article>

        {/* 2. Ocupación y Rotación de Potreros */}
        <article className="flex min-w-0 flex-col justify-between overflow-hidden rounded-2xl border border-border bg-card p-4 shadow-sm sm:p-5">
          <div>
            <div className="mb-3 flex items-start justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                  <MapPinned className="h-4 w-4" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <h4 className="fit-clamp text-sm font-bold text-foreground">Ocupación de potreros</h4>
                  <p className="text-xs text-muted-foreground">Animales por potrero activo</p>
                </div>
              </div>
              {resolved.fieldUtilizationPct !== null && (
                <Badge variant="outline" className="shrink-0 tabular-nums">
                  {resolved.fieldUtilizationPct.toLocaleString('es-CO')}% uso
                </Badge>
              )}
            </div>

            {hasPastureData ? (
              <div className="h-[190px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={resolved.pasturePoints} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border)" />
                    <XAxis dataKey="name" tickLine={false} axisLine={false} fontSize={11} stroke="var(--muted-foreground)" />
                    <YAxis allowDecimals={false} tickLine={false} axisLine={false} fontSize={11} width={44} stroke="var(--muted-foreground)" />
                    <Tooltip
                      contentStyle={tooltipStyle}
                      formatter={(value: number, name: string) => [
                        `${Number(value).toLocaleString('es-CO')}`,
                        name === 'animals' ? 'Animales actuales' : 'Capacidad máxima',
                      ]}
                    />
                    <Bar key="bar-animals" dataKey="animals" name="animals" fill="#10b981" radius={[6, 6, 0, 0]} maxBarSize={28} isAnimationActive={false} />
                    <Bar key="bar-capacity" dataKey="capacity" name="capacity" fill="#cbd5e1" radius={[6, 6, 0, 0]} maxBarSize={28} isAnimationActive={false} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="flex min-h-[190px] flex-col items-center justify-center gap-2 rounded-xl bg-muted/30 px-4 py-5 text-center">
                <MapPinned className="h-7 w-7 text-muted-foreground/60" aria-hidden="true" />
                <p className="text-sm font-semibold text-foreground">Sin potreros registrados</p>
                <p className="text-xs text-muted-foreground">
                  Configura los potreros de la finca para monitorear carga y rotación.
                </p>
              </div>
            )}
          </div>

          <div className="mt-3 flex items-center justify-between border-t border-border/60 pt-3">
            <span className="text-xs text-muted-foreground tabular-nums">
              {hasPastureData
                ? `${resolved.occupiedFields} de ${resolved.totalFields} ocupados`
                : 'Rotación de lotes'}
            </span>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => navigate('/admin/animals?vista=potreros')}
              className="min-h-[44px] gap-1.5 px-3 text-xs font-bold text-primary"
            >
              Ver potreros
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Button>
          </div>
        </article>

        {/* 3. Ganancia Diaria de Peso (GDP) y Controles */}
        <article className="flex min-w-0 flex-col justify-between overflow-hidden rounded-2xl border border-border bg-card p-4 shadow-sm sm:p-5 md:col-span-2 xl:col-span-1">
          <div>
            <div className="mb-3 flex items-start justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400">
                  <Scale className="h-4 w-4" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <h4 className="fit-clamp text-sm font-bold text-foreground">Ganancia diaria de peso</h4>
                  <p className="text-xs text-muted-foreground">
                    {resolved.gdpSummary.periodLabel ?? 'Controles recientes del ganado'}
                  </p>
                </div>
              </div>
              {resolved.gdpSummary.averageDailyGainKg !== null && (
                <Badge variant="outline" className="shrink-0 tabular-nums">
                  {resolved.gdpSummary.averageDailyGainKg.toLocaleString('es-CO', {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 3,
                  })}{' '}
                  kg/día
                </Badge>
              )}
            </div>

            {hasGdpData && (
              <div className="mb-3 grid grid-cols-2 gap-2">
                <div className="rounded-xl bg-muted/40 px-3 py-2">
                  <p className="text-[11px] font-medium text-muted-foreground">GDP promedio</p>
                  <p className="text-sm font-black text-foreground tabular-nums">
                    {resolved.gdpSummary.averageDailyGainKg !== null
                      ? `${resolved.gdpSummary.averageDailyGainKg.toLocaleString('es-CO', { maximumFractionDigits: 3 })} kg/día`
                      : '—'}
                  </p>
                </div>
                <div className="rounded-xl bg-muted/40 px-3 py-2">
                  <p className="text-[11px] font-medium text-muted-foreground">Mejor GDP</p>
                  <p className="text-sm font-black text-emerald-600 dark:text-emerald-400 tabular-nums">
                    {resolved.gdpSummary.bestDailyGainKg !== null
                      ? `${resolved.gdpSummary.bestDailyGainKg.toLocaleString('es-CO', { maximumFractionDigits: 3 })} kg/día`
                      : '—'}
                  </p>
                </div>
              </div>
            )}

            {hasWeightTrends ? (
              <div className="h-[130px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={resolved.weightTrends} margin={{ top: 6, right: 8, left: 0, bottom: 0 }}>
                    <defs>
                      <linearGradient id="weightTrendGradient" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#d97706" stopOpacity={0.35} />
                        <stop offset="95%" stopColor="#d97706" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border)" />
                    <XAxis dataKey="period" tickLine={false} axisLine={false} fontSize={11} stroke="var(--muted-foreground)" />
                    <YAxis tickLine={false} axisLine={false} fontSize={11} width={44} stroke="var(--muted-foreground)" />
                    <Tooltip
                      contentStyle={tooltipStyle}
                      formatter={(value: number) => [`${Number(value).toLocaleString('es-CO')} kg`, 'Peso promedio']}
                    />
                    <Area
                      type="monotone"
                      dataKey="avgWeight"
                      stroke="#d97706"
                      strokeWidth={2.5}
                      fillOpacity={1}
                      fill="url(#weightTrendGradient)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="flex min-h-[130px] flex-col items-center justify-center gap-2 rounded-xl bg-muted/30 px-4 py-4 text-center">
                <Scale className="h-6 w-6 text-muted-foreground/60" aria-hidden="true" />
                <p className="text-sm font-semibold text-foreground">Sin controles de peso suficientes</p>
                <p className="text-xs text-muted-foreground">
                  Registra pesajes periódicos para calcular la evolución y GDP del ganado.
                </p>
              </div>
            )}
          </div>

          <div className="mt-3 flex items-center justify-between border-t border-border/60 pt-3">
            <span className="text-xs text-muted-foreground tabular-nums">
              {resolved.gdpSummary.animalsAnalyzed > 0
                ? `${resolved.gdpSummary.animalsAnalyzed.toLocaleString('es-CO')} animales analizados`
                : 'Inventario y pesajes'}
            </span>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => navigate('/admin/animals')}
              className="min-h-[44px] gap-1.5 px-3 text-xs font-bold text-primary"
            >
              Ver ganado
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Button>
          </div>
        </article>
      </div>
    </div>
  );
}

export default HerdOperationalCharts;
