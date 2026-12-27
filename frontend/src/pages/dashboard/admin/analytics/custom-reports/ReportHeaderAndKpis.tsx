import React from 'react';
import { periodOptions } from './constants';

interface ReportHeaderAndKpisProps {
  period: string;
  metadata: Record<string, any>;
  summary: Record<string, any>;
}

export const ReportHeaderAndKpis: React.FC<ReportHeaderAndKpisProps> = ({
  period,
  metadata,
  summary,
}) => (
  <>
    <div className="p-6 bg-gradient-to-r from-slate-900 via-blue-900 to-indigo-900 text-white flex flex-col md:flex-row md:items-center justify-between gap-4">
      <div>
        <span className="px-3 py-1 bg-card/10 rounded-full text-xs font-bold uppercase tracking-wider">
          Reporte Analítico Personalizado
        </span>
        <h2 className="text-2xl font-bold mt-2">Resultados del Análisis</h2>
        <p className="text-blue-100 text-sm mt-1">
          Período analizado:{' '}
          <span className="font-semibold">
            {periodOptions.find((p) => p.value === period)?.label}
          </span>
        </p>
      </div>
      <div className="text-right text-xs text-blue-200 md:border-l md:border-white/20 md:pl-6">
        <p>
          Generado por:{' '}
          <span className="font-semibold text-white">{metadata.user || 'Usuario'}</span>
        </p>
        <p className="mt-1">
          Fecha:{' '}
          <span className="font-semibold text-white">
            {new Date(metadata.generated_at).toLocaleString('es-CO')}
          </span>
        </p>
      </div>
    </div>

    {Object.keys(summary).length > 0 && (
      <div className="p-6 bg-muted/50 border-b border-gray-150">
        <h3 className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-4">
          Indicadores Clave de Desempeño
        </h3>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {Object.entries(summary).map(([key, val]: [string, any]) => (
            <div
              key={key}
              className="bg-card p-4 rounded-lg border border-border shadow-sm hover:shadow-md transition-shadow"
            >
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-tight">
                {key.replace(/_/g, ' ')}
              </p>
              <p className="text-2xl font-bold text-foreground mt-1">
                {typeof val === 'number' && val % 1 !== 0 ? val.toFixed(1) : val}
              </p>
            </div>
          ))}
        </div>
      </div>
    )}
  </>
);
