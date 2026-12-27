import React from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip as ChartTooltip,
  XAxis,
  YAxis,
} from 'recharts';

interface FieldsFinanceMilkSectionProps {
  details: Record<string, any>;
}

export const FieldsFinanceMilkSection: React.FC<FieldsFinanceMilkSectionProps> = ({ details }) => (
  <>
    {details.gestion_potreros && (
      <div className="space-y-6">
        <h4 className="text-base font-bold text-foreground border-b pb-2 flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-600" />
          Estado Actual de Potreros e Infraestructura
        </h4>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
          <div className="lg:col-span-2 border border-border rounded-lg overflow-hidden bg-card">
            <table className="w-full text-left text-sm">
              <thead className="bg-muted/50 text-xs font-bold text-muted-foreground uppercase border-b border-border">
                <tr>
                  <th className="p-3">Potrero</th>
                  <th className="p-3 text-right">Área</th>
                  <th className="p-3 text-right">Capacidad Máxima</th>
                  <th className="p-3 text-center">Estado</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {details.gestion_potreros.potreros.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="p-4 text-center text-muted-foreground">
                      Sin potreros registrados en esta finca.
                    </td>
                  </tr>
                ) : (
                  details.gestion_potreros.potreros.map((p: any, idx: number) => (
                    <tr key={idx} className="hover:bg-muted/50">
                      <td className="p-3 font-semibold text-foreground">{p.nombre}</td>
                      <td className="p-3 text-right text-foreground/80">{p.area_ha} Ha</td>
                      <td className="p-3 text-right font-medium text-foreground/80">
                        {p.capacidad_cabezas} Cabezas
                      </td>
                      <td className="p-3 text-center">
                        <span
                          className={`px-2 py-0.5 rounded-full text-xs font-bold ${
                            p.estado === 'Disponible' || p.estado === 'Activo'
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-warning/10 text-warning'
                          }`}
                        >
                          {p.estado}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className="h-64 bg-secondary/30/50 p-4 rounded-xl border border-slate-100">
            <h5 className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-4">
              Capacidad y Área de Potreros
            </h5>
            {details.gestion_potreros.potreros.length === 0 ? (
              <div className="h-full flex items-center justify-center text-muted-foreground">
                Sin potreros para graficar
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="90%">
                <BarChart
                  data={details.gestion_potreros.potreros.map((p: any) => ({
                    name: p.nombre,
                    Capacidad: parseInt(p.capacidad_cabezas || '0', 10),
                    Area: parseFloat(p.area_ha || '0'),
                  }))}
                >
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="name" style={{ fontSize: '9px' }} />
                  <YAxis style={{ fontSize: '9px' }} />
                  <ChartTooltip />
                  <Bar dataKey="Capacidad" fill="#059669" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>
    )}

    {details.finanzas_y_economia && (
      <div className="space-y-6">
        <h4 className="text-base font-bold text-foreground border-b pb-2 flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-full bg-indigo-600" />
          Estado Financiero y Economía
        </h4>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-center">
          <div className="border border-border rounded-lg overflow-hidden bg-card">
            <table className="w-full text-left text-sm">
              <thead className="bg-muted/50 text-xs font-bold text-muted-foreground uppercase border-b border-border">
                <tr>
                  <th className="p-3">Fecha</th>
                  <th className="p-3">Tipo</th>
                  <th className="p-3 text-right">Monto</th>
                  <th className="p-3">Categoría</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {details.finanzas_y_economia.ultimos_movimientos
                  .slice(0, 5)
                  .map((m: any, idx: number) => (
                    <tr key={idx} className="hover:bg-muted/50">
                      <td className="p-3 font-medium text-foreground">{m.fecha}</td>
                      <td className="p-3 text-foreground/80">
                        <span
                          className={`px-2 py-0.5 rounded-full text-xs font-bold ${
                            String(m.tipo).toLowerCase() === 'ingreso'
                              ? 'bg-success/10 text-success'
                              : 'bg-destructive/10 text-destructive'
                          }`}
                        >
                          {m.tipo}
                        </span>
                      </td>
                      <td className="p-3 text-right font-medium text-foreground/80">${m.monto}</td>
                      <td className="p-3 text-foreground/80">{m.categoria}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
          <div className="h-64 bg-secondary/30/50 p-4 rounded-xl border border-slate-100">
            <h5 className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-4">
              Balance General
            </h5>
            <ResponsiveContainer width="100%" height="90%">
              <BarChart
                data={[
                  { name: 'Ingresos', Monto: details.finanzas_y_economia.ingresos },
                  { name: 'Egresos', Monto: details.finanzas_y_economia.egresos },
                  { name: 'Balance', Monto: details.finanzas_y_economia.balance },
                ]}
              >
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="name" style={{ fontSize: '10px' }} />
                <YAxis style={{ fontSize: '10px' }} />
                <ChartTooltip />
                <Bar dataKey="Monto">
                  <Cell fill="#10B981" />
                  <Cell fill="#EF4444" />
                  <Cell fill="#6366F1" />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    )}

    {details.produccion_lechera && (
      <div className="space-y-6">
        <h4 className="text-base font-bold text-foreground border-b pb-2 flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-full bg-sky-400" />
          Producción Lechera
        </h4>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-center">
          <div className="h-64 bg-secondary/30/50 p-4 rounded-xl border border-slate-100">
            <h5 className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-4">
              Litros Producidos por Jornada
            </h5>
            <ResponsiveContainer width="100%" height="90%">
              <AreaChart
                data={[...details.produccion_lechera.ultimos_ordenos].reverse().map((c: any) => ({
                  fecha: c.fecha,
                  Litros: c.litros,
                }))}
              >
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="fecha" style={{ fontSize: '10px' }} />
                <YAxis style={{ fontSize: '10px' }} />
                <ChartTooltip />
                <Area
                  type="monotone"
                  dataKey="Litros"
                  stroke="#38BDF8"
                  strokeWidth={2}
                  fillOpacity={0.2}
                  fill="#38BDF8"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          <div className="border border-border rounded-lg overflow-hidden bg-card">
            <table className="w-full text-left text-sm">
              <thead className="bg-muted/50 text-xs font-bold text-muted-foreground uppercase border-b border-border">
                <tr>
                  <th className="p-3">Fecha</th>
                  <th className="p-3">Jornada</th>
                  <th className="p-3 text-right">Litros</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {details.produccion_lechera.ultimos_ordenos
                  .slice(0, 5)
                  .map((m: any, idx: number) => (
                    <tr key={idx} className="hover:bg-muted/50">
                      <td className="p-3 font-medium text-foreground">{m.fecha}</td>
                      <td className="p-3 text-foreground/80">{m.jornada}</td>
                      <td className="p-3 text-right font-medium text-sky-600">{m.litros} L</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    )}
  </>
);
