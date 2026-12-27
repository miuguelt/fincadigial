import React from 'react';
import { BarChart3, CheckCircle, Settings } from 'lucide-react';
import {
  customMetricsOptions,
  groupByOptions,
  periodOptions,
  type ReportConfig,
} from './constants';

interface ReportConfigPanelProps {
  config: ReportConfig;
  isPending: boolean;
  onChangeConfig: (next: ReportConfig) => void;
  onGenerate: () => void;
}

export const ReportConfigPanel: React.FC<ReportConfigPanelProps> = ({
  config,
  isPending,
  onChangeConfig,
  onGenerate,
}) => {
  const toggleMetric = (value: string, checked: boolean) => {
    const metrics = checked
      ? [...config.metrics, value]
      : config.metrics.filter((m) => m !== value);
    onChangeConfig({ ...config, metrics });
  };

  const toggleGroupBy = (value: string) => {
    const groupBy = config.groupBy.includes(value)
      ? config.groupBy.filter((g) => g !== value)
      : [...config.groupBy, value];
    onChangeConfig({ ...config, groupBy });
  };

  return (
    <div className="bg-card rounded-2xl shadow-sm border border-border/70 p-5 sm:p-6">
      <div className="flex items-center gap-2 mb-6">
        <Settings className="w-5 h-5 text-muted-foreground" />
        <h2 className="text-base sm:text-lg font-bold">Configuración del Reporte</h2>
      </div>

      {/* Período */}
      <div className="mb-6">
        <label className="block text-xs sm:text-sm font-semibold text-foreground/80 mb-2">
          Período de Análisis
        </label>
        <div className="grid grid-cols-3 md:grid-cols-6 gap-2">
          {periodOptions.map((option) => (
            <button
              key={option.value}
              type="button"
              onClick={() => onChangeConfig({ ...config, period: option.value })}
              className={`px-3 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all ${
                config.period === option.value
                  ? 'bg-primary text-primary-foreground shadow-sm'
                  : 'bg-muted/70 text-foreground/80 hover:bg-muted'
              }`}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>

      {/* Métricas */}
      <div className="mb-6">
        <label className="block text-xs sm:text-sm font-semibold text-foreground/80 mb-3">
          Métricas a Incluir
        </label>
        <div className="space-y-2.5">
          {customMetricsOptions.map((option) => {
            const selected = config.metrics.includes(option.value);
            return (
              <label
                key={option.value}
                className={`flex items-start p-3.5 sm:p-4 border rounded-xl cursor-pointer transition-all ${
                  selected
                    ? 'border-primary/80 bg-primary/5 dark:bg-primary/10 shadow-sm'
                    : 'border-border/70 hover:border-border hover:bg-muted/30'
                }`}
              >
                <input
                  type="checkbox"
                  checked={selected}
                  onChange={(e) => toggleMetric(option.value, e.target.checked)}
                  className="mt-1 mr-3 w-4 h-4 accent-primary rounded cursor-pointer"
                />
                <div className="flex-1">
                  <div className="font-bold text-sm text-foreground">{option.label}</div>
                  <div className="text-xs text-muted-foreground mt-0.5">{option.description}</div>
                </div>
                {selected && <CheckCircle className="w-5 h-5 text-primary shrink-0" />}
              </label>
            );
          })}
        </div>
      </div>

      {/* Agrupar Por */}
      <div className="mb-6">
        <label className="block text-xs sm:text-sm font-semibold text-foreground/80 mb-3">
          Agrupar Resultados Por (Opcional)
        </label>
        <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
          {groupByOptions.map((option) => (
            <button
              key={option.value}
              type="button"
              onClick={() => toggleGroupBy(option.value)}
              className={`px-3 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all ${
                config.groupBy.includes(option.value)
                  ? 'bg-primary text-primary-foreground shadow-sm'
                  : 'bg-muted/70 text-foreground/80 hover:bg-muted'
              }`}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>

      {/* Botón generar */}
      <button
        type="button"
        onClick={onGenerate}
        disabled={isPending || config.metrics.length === 0}
        className="w-full px-6 py-3 bg-primary text-primary-foreground hover:bg-primary/90 rounded-xl font-bold transition-all shadow-sm flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
      >
        {isPending ? (
          <>
            <div className="w-4 h-4 border-2 border-primary-foreground border-t-transparent rounded-full animate-spin" />
            <span>Generando Reporte...</span>
          </>
        ) : (
          <>
            <BarChart3 className="w-5 h-5" />
            <span>Generar Reporte Analítico</span>
          </>
        )}
      </button>

      {config.metrics.length === 0 && (
        <p className="text-center text-xs text-destructive mt-2">
          Selecciona al menos una métrica para generar el reporte
        </p>
      )}
    </div>
  );
};
