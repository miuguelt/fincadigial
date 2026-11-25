import { useState } from 'react';
import {
  Activity,
  BarChart3,
  ChevronDown,
  ChevronUp,
  Scale,
  Users,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Button } from '@/shared/ui/button';
import { cn } from '@/shared/ui/cn';
import type { AnimalInventorySummary } from '../utils/animalSummary';

interface AnimalsSummaryPanelProps {
  summary: AnimalInventorySummary;
  defaultExpanded?: boolean;
}

export function AnimalsSummaryPanel({
  summary,
  defaultExpanded = true,
}: AnimalsSummaryPanelProps) {
  const [expanded, setExpanded] = useState(defaultExpanded);

  const hasAnimals = summary.total > 0;
  const sickTotal = summary.quickFilterCounts.sick;

  return (
    <section
      aria-label="Resumen del inventario ganadero"
      className="rounded-2xl border border-border/60 bg-card/70 shadow-sm backdrop-blur-sm"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5">
        <div className="flex min-w-0 flex-wrap items-center gap-2 sm:gap-3">
          <div className="flex items-center gap-2">
            <BarChart3 className="h-4 w-4 text-primary shrink-0" />
            <h2 className="text-sm font-bold tracking-tight text-foreground">
              Resumen del inventario
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <span className="inline-flex items-center gap-1 rounded-full bg-muted/70 px-2.5 py-0.5 font-semibold text-foreground tabular-nums">
              {summary.total} {summary.total === 1 ? 'animal' : 'animales'}
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2.5 py-0.5 font-semibold text-emerald-700 dark:text-emerald-300 tabular-nums">
              Peso prom.:{' '}
              {summary.averageWeightKg != null
                ? `${summary.averageWeightKg} kg`
                : 'Sin peso'}
            </span>
            {sickTotal > 0 && (
              <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/10 px-2.5 py-0.5 font-semibold text-rose-700 dark:text-rose-300 tabular-nums">
                {sickTotal} con alerta sanitaria
              </span>
            )}
          </div>
        </div>

        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => setExpanded((prev) => !prev)}
          aria-expanded={expanded}
          aria-controls="animals-summary-panel-body"
          className="h-11 min-h-[44px] rounded-xl px-3 text-xs font-semibold text-muted-foreground hover:text-foreground gap-1.5"
        >
          <span>{expanded ? 'Ocultar resumen' : 'Mostrar resumen'}</span>
          {expanded ? (
            <ChevronUp className="h-4 w-4 shrink-0" />
          ) : (
            <ChevronDown className="h-4 w-4 shrink-0" />
          )}
        </Button>
      </div>

      {expanded && (
        <div
          id="animals-summary-panel-body"
          className="border-t border-border/50 p-3 sm:p-4"
        >
          {!hasAnimals ? (
            <div className="rounded-xl border border-dashed border-border/60 bg-muted/20 px-4 py-6 text-center text-xs text-muted-foreground">
              No hay animales cargados para calcular indicadores de sanidad, etapa o peso promedio.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              {/* KPIs del inventario */}
              <div className="flex flex-col justify-between gap-3 rounded-xl border border-border/50 bg-background/60 p-3.5">
                <div className="flex items-center gap-2 text-xs font-semibold text-muted-foreground">
                  <Scale className="h-4 w-4 text-primary shrink-0" />
                  <span>Peso e inventario visible</span>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div className="rounded-lg bg-muted/40 p-2.5">
                    <p className="text-[11px] font-medium text-muted-foreground">
                      Peso promedio
                    </p>
                    <p className="mt-0.5 text-lg font-black tabular-nums text-foreground">
                      {summary.averageWeightKg != null
                        ? `${summary.averageWeightKg} kg`
                        : '—'}
                    </p>
                    <p className="text-[11px] text-muted-foreground tabular-nums">
                      {summary.weighedCount} de {summary.total} con peso
                    </p>
                  </div>

                  <div className="rounded-lg bg-muted/40 p-2.5">
                    <p className="text-[11px] font-medium text-muted-foreground">
                      Composición por sexo
                    </p>
                    <p className="mt-0.5 text-sm font-bold tabular-nums text-foreground">
                      {summary.sexCounts.female} H · {summary.sexCounts.male} M
                    </p>
                    <p className="text-[11px] text-muted-foreground tabular-nums">
                      {summary.quickFilterCounts.no_paddock} sin potrero
                    </p>
                  </div>
                </div>
              </div>

              {/* Distribución por estado sanitario */}
              <div className="flex flex-col gap-2 rounded-xl border border-border/50 bg-background/60 p-3.5">
                <div className="flex items-center gap-2 text-xs font-semibold text-muted-foreground">
                  <Activity className="h-4 w-4 text-emerald-500 shrink-0" />
                  <span>Estado sanitario</span>
                </div>

                <div className="h-[120px] w-full min-w-0">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={summary.healthDistribution}
                      layout="vertical"
                      margin={{ top: 2, right: 12, left: 0, bottom: 2 }}
                    >
                      <XAxis type="number" hide allowDecimals={false} />
                      <YAxis
                        type="category"
                        dataKey="label"
                        width={118}
                        tick={{ fontSize: 11, fill: 'currentColor' }}
                        tickLine={false}
                        axisLine={false}
                      />
                      <Tooltip
                        cursor={{ fill: 'rgba(148, 163, 184, 0.12)' }}
                        formatter={(value: any) => [`${value} animales`, 'Cantidad']}
                      />
                      <Bar dataKey="count" radius={[0, 6, 6, 0]} barSize={16}>
                        {summary.healthDistribution.map((entry) => (
                          <Cell key={entry.key} fill={entry.color} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>

                <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
                  {summary.healthDistribution.map((item) => (
                    <span key={item.key} className="inline-flex items-center gap-1 tabular-nums">
                      <span
                        className="h-2 w-2 rounded-full shrink-0"
                        style={{ backgroundColor: item.color }}
                      />
                      <span>{item.label}:</span>
                      <strong className="text-foreground">{item.count}</strong>
                    </span>
                  ))}
                </div>
              </div>

              {/* Distribución por sexo y etapa */}
              <div className="flex flex-col gap-2 rounded-xl border border-border/50 bg-background/60 p-3.5">
                <div className="flex items-center gap-2 text-xs font-semibold text-muted-foreground">
                  <Users className="h-4 w-4 text-sky-500 shrink-0" />
                  <span>Etapa productiva</span>
                </div>

                <div className="h-[120px] w-full min-w-0">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={summary.stageDistribution}
                      margin={{ top: 4, right: 8, left: -18, bottom: 0 }}
                    >
                      <XAxis
                        dataKey="label"
                        tick={{ fontSize: 10, fill: 'currentColor' }}
                        tickLine={false}
                        axisLine={false}
                      />
                      <YAxis
                        allowDecimals={false}
                        tick={{ fontSize: 10, fill: 'currentColor' }}
                        tickLine={false}
                        axisLine={false}
                      />
                      <Tooltip
                        cursor={{ fill: 'rgba(148, 163, 184, 0.12)' }}
                        formatter={(value: any) => [`${value} animales`, 'Cantidad']}
                      />
                      <Bar dataKey="count" radius={[6, 6, 0, 0]} barSize={22}>
                        {summary.stageDistribution.map((entry) => (
                          <Cell key={entry.key} fill={entry.color} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>

                <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
                  {summary.stageDistribution.map((item) => (
                    <span
                      key={item.key}
                      className={cn('inline-flex items-center gap-1 tabular-nums')}
                    >
                      <span
                        className="h-2 w-2 rounded-full shrink-0"
                        style={{ backgroundColor: item.color }}
                      />
                      <span>{item.label}:</span>
                      <strong className="text-foreground">{item.count}</strong>
                    </span>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
