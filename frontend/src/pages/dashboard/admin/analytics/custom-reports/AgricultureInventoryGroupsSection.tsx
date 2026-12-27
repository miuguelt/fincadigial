import React from 'react';

interface AgricultureInventoryGroupsSectionProps {
  details: Record<string, any>;
}

export const AgricultureInventoryGroupsSection: React.FC<
  AgricultureInventoryGroupsSectionProps
> = ({ details }) => (
  <>
    {details.actividades_agricolas && (
      <div className="space-y-6">
        <h4 className="text-base font-bold text-foreground border-b pb-2 flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-full bg-lime-500" />
          Estado Agrícola y Cultivos
        </h4>
        <div className="grid grid-cols-1 gap-8 items-center">
          <div className="border border-border rounded-lg overflow-hidden bg-card">
            <table className="w-full text-left text-sm">
              <thead className="bg-muted/50 text-xs font-bold text-muted-foreground uppercase border-b border-border">
                <tr>
                  <th className="p-3">Fecha</th>
                  <th className="p-3">Actividad</th>
                  <th className="p-3">Cultivo</th>
                  <th className="p-3 text-right">Costo</th>
                  <th className="p-3">Observaciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {details.actividades_agricolas.ultimas_actividades.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="p-4 text-center text-muted-foreground">
                      Sin actividades agrícolas recientes.
                    </td>
                  </tr>
                ) : (
                  details.actividades_agricolas.ultimas_actividades
                    .slice(0, 5)
                    .map((a: any, idx: number) => (
                      <tr key={idx} className="hover:bg-muted/50">
                        <td className="p-3 font-medium text-foreground">{a.fecha}</td>
                        <td className="p-3 text-foreground/80">{a.tipo}</td>
                        <td className="p-3 font-medium text-lime-600">{a.cultivo}</td>
                        <td className="p-3 text-right text-foreground/80">${a.costo}</td>
                        <td className="p-3 text-foreground/80 text-xs break-words">
                          {a.observaciones}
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

    {details.inventario_insumos && (
      <div className="space-y-6">
        <h4 className="text-base font-bold text-foreground border-b pb-2 flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-full bg-sky-600" />
          Inventario de Insumos
        </h4>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {[
            ['Lotes', details.inventario_insumos.total_lotes],
            ['Unidades', details.inventario_insumos.unidades_disponibles],
            ['Bajo stock', details.inventario_insumos.bajo_stock],
            ['Vencidos', details.inventario_insumos.vencidos],
          ].map(([label, value]) => (
            <div key={label} className="rounded-lg border border-border bg-muted/30 p-3">
              <p className="text-xs font-bold uppercase text-muted-foreground">{label}</p>
              <p className="mt-1 text-xl font-black text-foreground">{value}</p>
            </div>
          ))}
        </div>
        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="w-full min-w-[620px] text-left text-sm">
            <thead className="bg-muted/50 text-xs font-bold uppercase text-muted-foreground">
              <tr>
                <th className="p-3">Producto</th>
                <th className="p-3">Lote</th>
                <th className="p-3 text-right">Cantidad</th>
                <th className="p-3">Vencimiento</th>
                <th className="p-3">Estado</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {details.inventario_insumos.lotes.length === 0 ? (
                <tr>
                  <td colSpan={5} className="p-4 text-center text-muted-foreground">
                    Sin lotes registrados.
                  </td>
                </tr>
              ) : (
                details.inventario_insumos.lotes.slice(0, 10).map((lot: any) => (
                  <tr key={`${lot.lote}-${lot.vencimiento}`} className="hover:bg-muted/30">
                    <td className="p-3 font-medium text-foreground break-words">{lot.producto}</td>
                    <td className="p-3 text-foreground/80 break-words">{lot.lote}</td>
                    <td className="p-3 text-right text-foreground/80">
                      {lot.cantidad} {lot.unidad}
                    </td>
                    <td className="p-3 text-foreground/80">{lot.vencimiento || '—'}</td>
                    <td className="p-3 text-foreground/80">{lot.estado}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    )}

    {details.agrupaciones && Object.keys(details.agrupaciones).length > 0 && (
      <div className="space-y-4">
        <h4 className="text-base font-bold text-foreground border-b pb-2">
          Agrupaciones del reporte
        </h4>
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {Object.entries(details.agrupaciones).map(([group, values]: [string, any]) => (
            <div key={group} className="rounded-lg border border-border overflow-hidden">
              <div className="bg-muted/50 px-3 py-2 text-xs font-bold uppercase text-muted-foreground">
                {group}
              </div>
              <div className="divide-y divide-border">
                {Object.entries(values).map(([label, value]) => (
                  <div
                    key={label}
                    className="flex items-center justify-between gap-3 px-3 py-2 text-sm"
                  >
                    <span className="break-words text-foreground/80">{label}</span>
                    <span className="font-bold text-foreground">{String(value)}</span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    )}
  </>
);
