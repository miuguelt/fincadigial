import React, { useMemo } from 'react';
import {
  ResponsiveContainer,
  ComposedChart,
  Area,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  BarChart,
  Bar,
  Cell,
} from 'recharts';
import { TrendingUp, Shield, CheckCircle2, AlertTriangle } from 'lucide-react';
import { Badge } from '@/shared/ui/badge';
import { cn } from '@/shared/ui/cn';
import {
  computeGrowthCurveData,
  computeHealthScoreBreakdown,
} from '../utils/animalOverviewMetrics';

interface AnimalOverviewChartsProps {
  animal: any;
  breedLabel: string;
  controls: any[];
  diseases: any[];
}

/**
 * Bento de 2 gráficos con Recharts siempre visibles en el primer pantallazo:
 * 1) Curva de peso/crecimiento con banda de referencia esperada por edad/raza.
 * 2) Score de Salud y Bienestar desglosado por criterios sobre 100.
 */
export const AnimalOverviewCharts: React.FC<AnimalOverviewChartsProps> = ({
  animal,
  breedLabel,
  controls,
  diseases,
}) => {
  const growthData = useMemo(
    () => computeGrowthCurveData(controls, animal, breedLabel),
    [controls, animal, breedLabel]
  );

  const healthBreakdown = useMemo(
    () => computeHealthScoreBreakdown(diseases, controls, animal),
    [diseases, controls, animal]
  );

  const weightRecordsCount = useMemo(
    () => (controls || []).filter((c) => Number(c?.weight) > 0 && c?.checkup_date).length,
    [controls]
  );

  const scoreTone =
    healthBreakdown.statusLevel === 'optimal'
      ? {
          text: 'text-emerald-600 dark:text-emerald-400',
          badge: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
          border: 'border-emerald-500/25',
        }
      : healthBreakdown.statusLevel === 'warning'
      ? {
          text: 'text-amber-600 dark:text-amber-400',
          badge: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30',
          border: 'border-amber-500/25',
        }
      : {
          text: 'text-rose-600 dark:text-rose-400',
          badge: 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30',
          border: 'border-rose-500/25',
        };

  return (
    <div
      data-testid="overview-charts-bento"
      className="grid grid-cols-1 lg:grid-cols-2 gap-4"
    >
      {/* Gráfico A: Curva de peso vs referencia esperada */}
      <div
        data-testid="growth-reference-chart-card"
        className="rounded-2xl border border-border/70 dark:border-white/10 bg-card/80 dark:bg-card/40 p-4 sm:p-5 shadow-sm space-y-3"
      >
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="h-8 w-8 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <TrendingUp className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-foreground">
                Curva de Peso vs. Referencia
              </h3>
              <p className="text-[11px] text-muted-foreground font-medium">
                Banda esperada según edad y raza ({breedLabel || 'Estándar'})
              </p>
            </div>
          </div>
          <Badge
            variant="outline"
            className="text-[11px] font-bold rounded-full border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
          >
            {weightRecordsCount > 0
              ? `${weightRecordsCount} ${weightRecordsCount === 1 ? 'pesaje' : 'pesajes'}`
              : 'Referencia inicial'}
          </Badge>
        </div>

        <div className="h-[210px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={growthData} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" />
              <XAxis
                dataKey="label"
                tick={{ fontSize: 11 }}
                tickLine={false}
                axisLine={false}
              />
              <YAxis
                tick={{ fontSize: 11 }}
                tickLine={false}
                axisLine={false}
                unit=" kg"
              />
              <Tooltip
                formatter={(value: any, name: any) => {
                  const labels: Record<string, string> = {
                    actualWeight: 'Peso registrado',
                    expectedTarget: 'Meta esperada',
                    expectedMax: 'Límite superior',
                    expectedMin: 'Límite inferior',
                  };
                  return [`${value} kg`, labels[String(name)] || String(name)];
                }}
              />
              <Area
                type="monotone"
                dataKey="expectedMax"
                stroke="none"
                fill="#10b981"
                fillOpacity={0.12}
                name="expectedMax"
              />
              <Line
                type="monotone"
                dataKey="expectedTarget"
                stroke="#64748b"
                strokeDasharray="5 5"
                strokeWidth={2}
                dot={false}
                name="expectedTarget"
              />
              <Line
                type="monotone"
                dataKey="actualWeight"
                stroke="#059669"
                strokeWidth={3}
                connectNulls={false}
                dot={{ r: 5, fill: '#059669', stroke: '#ffffff', strokeWidth: 2 }}
                activeDot={{ r: 7 }}
                name="actualWeight"
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Gráfico B: Score de Salud y Bienestar desglosado */}
      <div
        data-testid="health-score-chart-card"
        className={cn(
          'rounded-2xl border bg-card/80 dark:bg-card/40 p-4 sm:p-5 shadow-sm space-y-3',
          scoreTone.border
        )}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className={cn('h-8 w-8 rounded-xl flex items-center justify-center shrink-0', scoreTone.badge)}>
              <Shield className={cn('h-4 w-4', scoreTone.text)} />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-xs font-bold uppercase tracking-wider text-foreground">
                  Score de Salud y Bienestar
                </h3>
                <Badge variant="outline" className={cn('text-[11px] font-bold rounded-full', scoreTone.badge)}>
                  {healthBreakdown.statusLabel}
                </Badge>
              </div>
              <p className="text-[11px] text-muted-foreground font-medium">
                Desglose preventivo por criterios sobre 100 puntos
              </p>
            </div>
          </div>

          <div className="flex items-baseline gap-1 shrink-0">
            <span className={cn('text-2xl font-black tabular-nums', scoreTone.text)}>
              {healthBreakdown.totalScore}
            </span>
            <span className="text-xs font-semibold text-muted-foreground">/ 100</span>
          </div>
        </div>

        <div className="h-[145px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={healthBreakdown.criteria}
              layout="vertical"
              margin={{ top: 4, right: 16, left: 4, bottom: 0 }}
            >
              <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="rgba(148,163,184,0.2)" />
              <XAxis type="number" domain={[0, 40]} hide />
              <YAxis
                type="category"
                dataKey="shortLabel"
                width={64}
                tick={{ fontSize: 11, fontWeight: 600 }}
                tickLine={false}
                axisLine={false}
              />
              <Tooltip
                formatter={(_value: any, _name: any, item: any) => [
                  `${item?.payload?.score ?? 0} / ${item?.payload?.maxScore ?? 0} pts`,
                  item?.payload?.label || 'Criterio',
                ]}
              />
              <Bar dataKey="score" radius={[0, 6, 6, 0]} barSize={16}>
                {healthBreakdown.criteria.map((entry) => (
                  <Cell
                    key={entry.key}
                    fill={entry.ok ? '#10b981' : entry.score > 0 ? '#f59e0b' : '#ef4444'}
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
          {healthBreakdown.criteria.map((c) => (
            <div
              key={c.key}
              className={cn(
                'flex items-center justify-between gap-1.5 px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold',
                c.ok
                  ? 'border-emerald-500/20 bg-emerald-500/5 text-emerald-800 dark:text-emerald-300'
                  : 'border-amber-500/20 bg-amber-500/5 text-amber-800 dark:text-amber-300'
              )}
            >
              <span className="inline-flex items-center gap-1.5 min-w-0">
                {c.ok ? (
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
                ) : (
                  <AlertTriangle className="h-3.5 w-3.5 text-amber-500 shrink-0" />
                )}
                <span className="leading-tight">{c.label}</span>
              </span>
              <span className="tabular-nums shrink-0">
                {c.score}/{c.maxScore}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
