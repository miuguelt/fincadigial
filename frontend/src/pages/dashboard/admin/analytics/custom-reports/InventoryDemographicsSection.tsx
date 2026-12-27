import React from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip as ChartTooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { COLORS_BREEDS, COLORS_SEX, COLORS_STATE, formatSexLabel } from './constants';

interface InventoryDemographicsSectionProps {
  details: Record<string, any>;
}

export const InventoryDemographicsSection: React.FC<InventoryDemographicsSectionProps> = ({
  details,
}) => (
  <>
    {details.inventario_animales && (
      <div className="space-y-6">
        <h4 className="text-base font-bold text-foreground border-b pb-2 flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-full bg-info" />
          Distribución del Inventario y Demografía
        </h4>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Estados del Animal */}
          <div className="bg-secondary/30/50 p-6 rounded-xl border border-slate-100 flex flex-col md:flex-row items-center gap-6">
            <div className="flex-1 w-full">
              <h5 className="text-sm font-bold text-foreground/80 mb-3">Estado de los Animales</h5>
              <div className="border border-border bg-card rounded-lg overflow-hidden">
                <table className="w-full text-left text-sm">
                  <thead className="bg-muted/50 text-xs font-bold text-muted-foreground uppercase border-b border-border">
                    <tr>
                      <th className="p-3">Estado</th>
                      <th className="p-3 text-right">Cantidad</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {Object.entries(details.inventario_animales.estados).map(
                      ([state, qty]: [string, any]) => (
                        <tr key={state} className="hover:bg-muted/50">
                          <td className="p-3 capitalize font-medium text-foreground/80">{state}</td>
                          <td className="p-3 text-right font-bold text-foreground">{qty}</td>
                        </tr>
                      )
                    )}
                  </tbody>
                </table>
              </div>
            </div>
            <div className="w-full md:w-44 h-44 flex items-center justify-center">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={Object.entries(details.inventario_animales.estados).map(([key, val]) => ({
                      name: key,
                      value: val,
                    }))}
                    cx="50%"
                    cy="50%"
                    innerRadius={45}
                    outerRadius={65}
                    paddingAngle={4}
                    dataKey="value"
                  >
                    {Object.entries(details.inventario_animales.estados).map((_entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS_STATE[index % COLORS_STATE.length]} />
                    ))}
                  </Pie>
                  <ChartTooltip />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Distribución por Sexo */}
          <div className="bg-secondary/30/50 p-6 rounded-xl border border-slate-100 flex flex-col md:flex-row items-center gap-6">
            <div className="flex-1 w-full">
              <h5 className="text-sm font-bold text-foreground/80 mb-3">Distribución por Sexo</h5>
              <div className="border border-border bg-card rounded-lg overflow-hidden">
                <table className="w-full text-left text-sm">
                  <thead className="bg-muted/50 text-xs font-bold text-muted-foreground uppercase border-b border-border">
                    <tr>
                      <th className="p-3">Sexo</th>
                      <th className="p-3 text-right">Cantidad</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {Object.entries(details.inventario_animales.sexo).map(
                      ([sex, qty]: [string, any]) => (
                        <tr key={sex} className="hover:bg-muted/50">
                          <td className="p-3 font-medium text-foreground/80">
                            {formatSexLabel(sex)}
                          </td>
                          <td className="p-3 text-right font-bold text-foreground">{qty}</td>
                        </tr>
                      )
                    )}
                  </tbody>
                </table>
              </div>
            </div>
            <div className="w-full md:w-44 h-44 flex items-center justify-center">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={Object.entries(details.inventario_animales.sexo).map(([key, val]) => ({
                      name: formatSexLabel(key),
                      value: val,
                    }))}
                    cx="50%"
                    cy="50%"
                    innerRadius={45}
                    outerRadius={65}
                    paddingAngle={4}
                    dataKey="value"
                  >
                    {Object.entries(details.inventario_animales.sexo).map((_entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS_SEX[index % COLORS_SEX.length]} />
                    ))}
                  </Pie>
                  <ChartTooltip />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>
    )}

    {details.distribucion_razas && Object.keys(details.distribucion_razas).length > 0 && (
      <div className="space-y-6">
        <h4 className="text-base font-bold text-foreground border-b pb-2 flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-full bg-purple-600" />
          Razas Predominantes (Ganado Activo)
        </h4>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-center">
          <div className="border border-border rounded-lg overflow-hidden">
            <table className="w-full text-left text-sm">
              <thead className="bg-muted/50 text-xs font-bold text-muted-foreground uppercase border-b border-border">
                <tr>
                  <th className="p-3">Raza</th>
                  <th className="p-3 text-right">Cabezas</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {Object.entries(details.distribucion_razas).map(([breed, qty]: [string, any]) => (
                  <tr key={breed} className="hover:bg-muted/50">
                    <td className="p-3 font-semibold text-foreground">{breed}</td>
                    <td className="p-3 text-right font-bold text-foreground">{qty}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="h-64 w-full bg-secondary/30/50 p-4 rounded-xl border border-slate-100">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={Object.entries(details.distribucion_razas).map(([key, val]) => ({
                  name: key,
                  Cabezas: val,
                }))}
                layout="vertical"
                margin={{ top: 10, right: 30, left: 20, bottom: 5 }}
              >
                <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                <XAxis type="number" />
                <YAxis
                  dataKey="name"
                  type="category"
                  width={90}
                  style={{ fontSize: '11px', fontWeight: 'bold' }}
                />
                <ChartTooltip />
                <Bar dataKey="Cabezas" fill="#8B5CF6" radius={[0, 4, 4, 0]}>
                  {Object.entries(details.distribucion_razas).map((_entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS_BREEDS[index % COLORS_BREEDS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    )}
  </>
);
