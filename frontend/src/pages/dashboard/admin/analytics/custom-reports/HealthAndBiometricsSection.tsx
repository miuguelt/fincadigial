import React from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip as ChartTooltip,
  XAxis,
  YAxis,
} from 'recharts';

interface HealthAndBiometricsSectionProps {
  details: Record<string, any>;
}

export const HealthAndBiometricsSection: React.FC<HealthAndBiometricsSectionProps> = ({
  details,
}) => (
  <>
    {details.historial_salud && (
      <div className="space-y-6">
        <h4 className="text-base font-bold text-foreground border-b pb-2 flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-full bg-success" />
          Últimos Tratamientos Clínicos e Historial Sanitario
        </h4>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 border border-border rounded-lg overflow-hidden bg-card">
            <table className="w-full text-left text-sm">
              <thead className="bg-muted/50 text-xs font-bold text-muted-foreground uppercase border-b border-border">
                <tr>
                  <th className="p-3">Fecha</th>
                  <th className="p-3">Descripción</th>
                  <th className="p-3">Dosis</th>
                  <th className="p-3">Observaciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {details.historial_salud.ultimos_tratamientos.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="p-4 text-center text-muted-foreground">
                      Sin tratamientos registrados en este período.
                    </td>
                  </tr>
                ) : (
                  details.historial_salud.ultimos_tratamientos.map((t: any, idx: number) => (
                    <tr key={idx} className="hover:bg-muted/50">
                      <td className="p-3 whitespace-nowrap text-muted-foreground font-medium">
                        {t.fecha}
                      </td>
                      <td className="p-3 font-semibold text-foreground">{t.descripcion}</td>
                      <td className="p-3 text-foreground/80">{t.dosis}</td>
                      <td className="p-3 text-muted-foreground text-xs">{t.observaciones}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className="bg-emerald-50/50 p-6 rounded-xl border border-emerald-100 flex flex-col justify-between">
            <div>
              <h5 className="text-xs font-bold text-emerald-800 uppercase tracking-wider mb-4">
                Balance de Gestión Sanitaria
              </h5>
              <div className="space-y-6">
                <div>
                  <p className="text-3xl font-extrabold text-emerald-900">
                    {details.historial_salud.total_vacunaciones || 0}
                  </p>
                  <p className="text-xs font-semibold text-emerald-700 mt-1 uppercase tracking-wider">
                    Vacunaciones en el período
                  </p>
                  <div className="w-full bg-emerald-200/50 h-1.5 rounded-full mt-2">
                    <div
                      className="bg-emerald-600 h-1.5 rounded-full"
                      style={{
                        width: `${Math.min(100, (details.historial_salud.total_vacunaciones || 0) * 10)}%`,
                      }}
                    />
                  </div>
                </div>
                <div>
                  <p className="text-3xl font-extrabold text-teal-900">
                    {details.historial_salud.total_tratamientos || 0}
                  </p>
                  <p className="text-xs font-semibold text-teal-700 mt-1 uppercase tracking-wider">
                    Tratamientos Clínicos
                  </p>
                  <div className="w-full bg-teal-200/50 h-1.5 rounded-full mt-2">
                    <div
                      className="bg-teal-600 h-1.5 rounded-full"
                      style={{
                        width: `${Math.min(100, (details.historial_salud.total_tratamientos || 0) * 10)}%`,
                      }}
                    />
                  </div>
                </div>
              </div>
            </div>
            <div className="text-xs text-emerald-600 font-medium mt-6 pt-4 border-t border-emerald-100">
              * Mide la proactividad e intervenciones aplicadas para mantener el bienestar de tu
              ganado.
            </div>
          </div>
        </div>
      </div>
    )}

    {details.produccion_y_biometria && (
      <div className="space-y-6">
        <h4 className="text-base font-bold text-foreground border-b pb-2 flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-full bg-orange-600" />
          Registros Recientes de Controles Biométricos
        </h4>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-center">
          <div className="h-64 w-full bg-secondary/30/50 p-4 rounded-xl border border-slate-100">
            <h5 className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-4">
              Evolución de Pesajes en los Controles
            </h5>
            {details.produccion_y_biometria.ultimos_controles.length === 0 ? (
              <div className="h-full flex items-center justify-center text-muted-foreground">
                Sin datos de peso para graficar
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="90%">
                <AreaChart
                  data={[...details.produccion_y_biometria.ultimos_controles]
                    .reverse()
                    .map((c: any) => ({
                      fecha: c.fecha,
                      Peso: c.peso_kg,
                    }))}
                  margin={{ top: 10, right: 30, left: 0, bottom: 0 }}
                >
                  <defs>
                    <linearGradient id="colorPeso" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#EA580C" stopOpacity={0.4} />
                      <stop offset="95%" stopColor="#EA580C" stopOpacity={0.0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="fecha" style={{ fontSize: '10px' }} />
                  <YAxis style={{ fontSize: '10px' }} />
                  <ChartTooltip />
                  <Area
                    type="monotone"
                    dataKey="Peso"
                    stroke="#EA580C"
                    strokeWidth={2}
                    fillOpacity={1}
                    fill="url(#colorPeso)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>

          <div className="border border-border rounded-lg overflow-hidden bg-card">
            <table className="w-full text-left text-sm">
              <thead className="bg-muted/50 text-xs font-bold text-muted-foreground uppercase border-b border-border">
                <tr>
                  <th className="p-3">Fecha</th>
                  <th className="p-3 text-right">Peso</th>
                  <th className="p-3 text-right">Altura</th>
                  <th className="p-3 text-center">Estado Sanitario</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {details.produccion_y_biometria.ultimos_controles.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="p-4 text-center text-muted-foreground">
                      Sin controles biométricos registrados.
                    </td>
                  </tr>
                ) : (
                  details.produccion_y_biometria.ultimos_controles.map((c: any, idx: number) => (
                    <tr key={idx} className="hover:bg-muted/50">
                      <td className="p-3 whitespace-nowrap text-muted-foreground font-medium">
                        {c.fecha}
                      </td>
                      <td className="p-3 text-right font-bold text-foreground">{c.peso_kg} kg</td>
                      <td className="p-3 text-right text-foreground/80">{c.altura_cm} cm</td>
                      <td className="p-3 text-center">
                        <span
                          className={`px-2 py-0.5 rounded-full text-xs font-bold ${
                            c.estado_salud === 'Sano'
                              ? 'bg-success/10 text-success'
                              : 'bg-destructive/10 text-destructive'
                          }`}
                        >
                          {c.estado_salud}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    )}
  </>
);
