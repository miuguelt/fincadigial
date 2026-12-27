import { BarChart2, Loader2, TrendingUp } from "lucide-react";
import type React from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { UserActivityOverview } from "../UserActivityOverview";

interface DistributionItem {
  name: string;
  cantidad: number;
  fill: string;
}

interface TrendItem {
  date: string;
  acciones: number;
}

interface UserPerformanceTabProps {
  fincaCount: number;
  totalActivities: number;
  recentEventsCount: number | null;
  distinctAnimalsCount: number | null;
  activeDaysCount: number | null;
  recentStatsDays: number;
  loadingStats: boolean;
  hasRecentStats: boolean;
  distributionData: DistributionItem[];
  trendData: TrendItem[];
}

export const UserPerformanceTab: React.FC<UserPerformanceTabProps> = ({
  fincaCount,
  totalActivities,
  recentEventsCount,
  distinctAnimalsCount,
  activeDaysCount,
  recentStatsDays,
  loadingStats,
  hasRecentStats,
  distributionData,
  trendData,
}) => {
  const windowLabel = hasRecentStats
    ? `Últimos ${recentStatsDays} días`
    : "Actividad visible reciente";

  return (
    <div className="space-y-6">
      <UserActivityOverview
        fincaCount={fincaCount}
        totalActivities={totalActivities}
        recentEventsCount={recentEventsCount}
        distinctAnimalsCount={distinctAnimalsCount}
        activeDaysCount={activeDaysCount}
        recentStatsDays={recentStatsDays}
        loading={loadingStats}
        hasRecentStats={hasRecentStats}
      />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-card border border-border/40 p-6 rounded-[2.5rem] shadow-sm flex flex-col">
          <h3 className="text-xs font-black uppercase tracking-widest text-muted-foreground flex flex-wrap items-center gap-2 mb-4 border-b border-border/30 pb-3">
            <BarChart2 size={16} className="text-primary" aria-hidden="true" />{" "}
            Operaciones registradas
            <span className="text-[11px] font-semibold normal-case tracking-normal text-muted-foreground/80">
              {windowLabel}
            </span>
          </h3>
          <div
            className="h-56 w-full flex items-center justify-center"
            role="img"
            aria-label="Gráfico de barras de operaciones registradas"
          >
            {loadingStats ? (
              <div className="flex items-center gap-2 text-muted-foreground">
                <Loader2 className="animate-spin h-5 w-5" aria-hidden="true" />
                <span>Cargando estadísticas...</span>
              </div>
            ) : distributionData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={distributionData}
                  layout="vertical"
                  margin={{ top: 5, right: 10, left: -10, bottom: 5 }}
                >
                  <XAxis
                    type="number"
                    tickLine={false}
                    axisLine={false}
                    style={{ fontSize: "10px" }}
                  />
                  <YAxis
                    dataKey="name"
                    type="category"
                    tickLine={false}
                    axisLine={false}
                    style={{ fontSize: "11px", fontWeight: "bold" }}
                    width={85}
                  />
                  <Tooltip
                    content={({ active, payload, label }) => {
                      if (active && payload && payload.length) {
                        return (
                          <div className="bg-card border border-border p-2 rounded-lg shadow-md text-xs">
                            <p className="font-bold">{label}</p>
                            <p className="text-primary mt-1">
                              Acciones: <strong>{payload[0].value}</strong>
                            </p>
                          </div>
                        );
                      }
                      return null;
                    }}
                  />
                  <Bar dataKey="cantidad" radius={[0, 4, 4, 0]} barSize={16}>
                    {distributionData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.fill} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <span className="text-sm text-muted-foreground text-center">
                Sin actividad reciente registrada para generar gráficos.
              </span>
            )}
          </div>
        </div>

        <div className="bg-card border border-border/40 p-6 rounded-[2.5rem] shadow-sm flex flex-col">
          <h3 className="text-xs font-black uppercase tracking-widest text-muted-foreground flex flex-wrap items-center gap-2 mb-4 border-b border-border/30 pb-3">
            <TrendingUp size={16} className="text-primary" aria-hidden="true" />{" "}
            Frecuencia de actividad
            <span className="text-[11px] font-semibold normal-case tracking-normal text-muted-foreground/80">
              {windowLabel}
            </span>
          </h3>
          <div
            className="h-56 w-full flex items-center justify-center"
            role="img"
            aria-label="Gráfico de tendencia de frecuencia de actividad"
          >
            {loadingStats ? (
              <div className="flex items-center gap-2 text-muted-foreground">
                <Loader2 className="animate-spin h-5 w-5" aria-hidden="true" />
                <span>Cargando historial...</span>
              </div>
            ) : trendData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={trendData}
                  margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
                >
                  <defs>
                    <linearGradient
                      id="colorAcciones"
                      x1="0"
                      y1="0"
                      x2="0"
                      y2="1"
                    >
                      <stop offset="5%" stopColor="#0ea5e9" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#0ea5e9" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <XAxis
                    dataKey="date"
                    tickLine={false}
                    axisLine={false}
                    style={{ fontSize: "10px" }}
                  />
                  <YAxis
                    tickLine={false}
                    axisLine={false}
                    style={{ fontSize: "10px" }}
                  />
                  <Tooltip
                    content={({ active, payload, label }) => {
                      if (active && payload && payload.length) {
                        return (
                          <div className="bg-card border border-border p-2 rounded-lg shadow-md text-xs">
                            <p className="font-bold">Fecha: {label}</p>
                            <p className="text-primary mt-1">
                              Acciones: <strong>{payload[0].value}</strong>
                            </p>
                          </div>
                        );
                      }
                      return null;
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="acciones"
                    stroke="#0ea5e9"
                    strokeWidth={2}
                    fillOpacity={1}
                    fill="url(#colorAcciones)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <span className="text-sm text-muted-foreground text-center">
                Sin registros históricos de actividad en este predio.
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
