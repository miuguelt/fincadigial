import {
  Activity,
  AlertTriangle,
  Calendar,
  CheckCircle2,
  HeartPulse,
  Info,
  Stethoscope,
  TrendingUp,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Progress } from '@/shared/ui/progress';
import type { DiseaseAnalytics } from './types';

interface DiseaseStatsTabProps {
  diseaseName: string;
  analytics: DiseaseAnalytics;
}

export function DiseaseStatsTab({ diseaseName, analytics }: DiseaseStatsTabProps) {
  return (
    <div className="space-y-5 animate-in fade-in-50 duration-300">
      {/* Bento Grid de KPIs Epidemiológicos */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="rounded-xl border border-border/40 bg-card/40 p-4 shadow-sm backdrop-blur-md hover:border-border/80 transition-all duration-300 group">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-black text-muted-foreground uppercase tracking-wider">
              Total Casos
            </span>
            <div className="p-2 rounded-lg bg-blue-500/10 text-blue-600 dark:text-blue-400 group-hover:scale-110 transition-transform">
              <Activity className="h-4 w-4" aria-hidden="true" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-extrabold tracking-tight text-foreground">
              {analytics.total}
            </span>
            <span className="text-xs text-muted-foreground">diagnósticos</span>
          </div>
          <p className="mt-1 text-[11px] text-muted-foreground/80 font-medium">
            {analytics.uniqueAnimals}{' '}
            {analytics.uniqueAnimals === 1 ? 'res única afectada' : 'reses únicas afectadas'}
          </p>
        </div>

        <div className="rounded-xl border border-red-500/20 bg-red-500/5 p-4 shadow-sm backdrop-blur-md hover:border-red-500/40 transition-all duration-300 group">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-black text-red-600/80 dark:text-red-400/80 uppercase tracking-wider">
              Casos Activos
            </span>
            <div className="p-2 rounded-lg bg-red-500/15 text-red-600 dark:text-red-400 group-hover:scale-110 transition-transform">
              <HeartPulse className="h-4 w-4 animate-pulse" aria-hidden="true" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-extrabold tracking-tight text-red-600 dark:text-red-400">
              {analytics.activeTotal}
            </span>
            <span className="text-xs text-muted-foreground">enfermos</span>
          </div>
          <p className="mt-1 text-[11px] text-muted-foreground/80 font-medium">
            {analytics.inTreatment} en tratamiento, {analytics.active} activos
          </p>
        </div>

        <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-4 shadow-sm backdrop-blur-md hover:border-emerald-500/40 transition-all duration-300 group">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-black text-emerald-600/80 dark:text-emerald-400/80 uppercase tracking-wider">
              Sanados / De Alta
            </span>
            <div className="p-2 rounded-lg bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 group-hover:scale-110 transition-transform">
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-extrabold tracking-tight text-emerald-600 dark:text-emerald-400">
              {analytics.recoveryRate}%
            </span>
            <span className="text-xs text-muted-foreground">({analytics.recovered} reses)</span>
          </div>
          <div className="mt-2">
            <Progress
              value={analytics.recoveryRate}
              className="h-1.5 bg-emerald-500/10"
              indicatorClassName="bg-emerald-500"
            />
          </div>
        </div>

        <div className="rounded-xl border border-amber-500/20 bg-amber-500/5 p-4 shadow-sm backdrop-blur-md hover:border-amber-500/40 transition-all duration-300 group">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-black text-amber-600/80 dark:text-amber-400/80 uppercase tracking-wider">
              Casos Crónicos
            </span>
            <div className="p-2 rounded-lg bg-amber-500/15 text-amber-600 dark:text-amber-400 group-hover:scale-110 transition-transform">
              <AlertTriangle className="h-4 w-4" aria-hidden="true" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-extrabold tracking-tight text-amber-600 dark:text-amber-400">
              {analytics.critical}
            </span>
            <span className="text-xs text-muted-foreground">crónicos</span>
          </div>
          <p className="mt-1 text-[11px] text-muted-foreground/80 font-medium">
            {analytics.critical > 0
              ? 'Requiere seguimiento intensivo'
              : 'Sin casos graves reportados'}
          </p>
        </div>
      </div>

      {/* Gráficos de Evolución y Distribución */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 rounded-2xl border border-border/40 bg-card/30 p-5 backdrop-blur-md shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <div className="p-1.5 rounded-lg bg-primary/10 text-primary">
                <TrendingUp className="h-4 w-4" aria-hidden="true" />
              </div>
              <h4 className="text-sm font-black tracking-tight text-foreground uppercase">
                Evolución Mensual de Diagnósticos
              </h4>
            </div>
            <span className="text-[11px] font-semibold text-muted-foreground">
              Últimos periodos registrados
            </span>
          </div>

          {analytics.timelineData.length > 0 ? (
            <div className="h-[230px] w-full" role="img" aria-label="Evolución Mensual de Diagnósticos">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={analytics.timelineData}
                  margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
                >
                  <defs>
                    <linearGradient id="diseaseAreaGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#ef4444" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#ef4444" stopOpacity={0.0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(150,150,150,0.1)" />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 11, fill: 'currentColor' }}
                    tickLine={false}
                    axisLine={{ stroke: 'rgba(150,150,150,0.2)' }}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fontSize: 11, fill: 'currentColor' }}
                    tickLine={false}
                    axisLine={false}
                  />
                  <RechartsTooltip
                    contentStyle={{
                      backgroundColor: 'rgba(23, 23, 23, 0.92)',
                      backdropFilter: 'blur(10px)',
                      borderRadius: '12px',
                      border: '1px solid rgba(255,255,255,0.1)',
                      color: '#fff',
                      fontSize: '12px',
                      fontWeight: 'bold',
                      boxShadow: '0 8px 30px rgba(0,0,0,0.25)',
                    }}
                    formatter={(value: any) => [`${value} casos`, 'Diagnosticados']}
                    labelFormatter={(label) => `Periodo: ${label}`}
                  />
                  <Area
                    type="monotone"
                    dataKey="casos"
                    name="Casos"
                    stroke="#ef4444"
                    strokeWidth={2.5}
                    fillOpacity={1}
                    fill="url(#diseaseAreaGrad)"
                    dot={{ r: 4, fill: '#ef4444', strokeWidth: 1.5, stroke: '#fff' }}
                    activeDot={{ r: 6 }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center h-[230px] border border-dashed rounded-xl border-border/50 text-center p-4">
              <Calendar className="h-8 w-8 text-muted-foreground/40 mb-2" aria-hidden="true" />
              <p className="text-xs font-semibold text-muted-foreground">
                Aún no hay suficiente historial temporal registrado para esta enfermedad.
              </p>
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-border/40 bg-card/30 p-5 backdrop-blur-md shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 mb-3">
              <div className="p-1.5 rounded-lg bg-emerald-500/10 text-emerald-600">
                <Activity className="h-4 w-4" aria-hidden="true" />
              </div>
              <h4 className="text-sm font-black tracking-tight text-foreground uppercase">
                Estado de Salud
              </h4>
            </div>

            {analytics.total > 0 ? (
              <div className="h-[150px] w-full relative" role="img" aria-label="Distribución de Estado de Salud">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={analytics.pieData}
                      innerRadius={42}
                      outerRadius={65}
                      paddingAngle={3}
                      dataKey="value"
                    >
                      {analytics.pieData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                    <RechartsTooltip
                      contentStyle={{
                        backgroundColor: 'rgba(23, 23, 23, 0.92)',
                        backdropFilter: 'blur(10px)',
                        borderRadius: '10px',
                        border: '1px solid rgba(255,255,255,0.1)',
                        color: '#fff',
                        fontSize: '11px',
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
                <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                  <span className="text-xl font-extrabold">{analytics.total}</span>
                  <span className="text-[11px] text-muted-foreground uppercase font-bold">Total</span>
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center h-[150px] border border-dashed rounded-xl border-border/50 text-center p-2">
                <Info className="h-6 w-6 text-muted-foreground/40 mb-1" aria-hidden="true" />
                <p className="text-[11px] text-muted-foreground">Sin datos de estado</p>
              </div>
            )}
          </div>

          <div className="mt-3 space-y-1.5 text-xs">
            {analytics.pieData.map((item) => (
              <div key={item.name} className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: item.color }} />
                  <span className="text-muted-foreground font-medium">{item.name}</span>
                </div>
                <span className="font-bold text-foreground">{item.value}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Recomendación Veterinaria Determinista */}
      <div className="rounded-2xl border border-primary/20 bg-primary/5 p-4 sm:p-5 backdrop-blur-md">
        <div className="flex items-start gap-3">
          <div className="p-2 rounded-xl bg-primary/10 text-primary shrink-0 mt-0.5">
            <Stethoscope className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="space-y-1">
            <h5 className="text-xs font-black uppercase tracking-wider text-primary">
              Directriz Zootécnica y Sanitaria para la Finca
            </h5>
            <p className="text-xs text-foreground/90 leading-relaxed">
              {analytics.activeTotal === 0
                ? `El ganado se encuentra actualmente libre de casos activos de ${diseaseName}. Se recomienda continuar con los protocolos periódicos de desinfección en comederos y mantener la vigilancia en potreros de rotación.`
                : `Hay ${analytics.activeTotal} ${analytics.activeTotal === 1 ? 'res en estado activo u observación' : 'reses en estado activo u observación'}. Es indispensable mantener los animales en el potrero de enfermería / cuarentena, verificar la adherencia al plan de tratamientos y registrar su evolución médica periódicamente.`}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
