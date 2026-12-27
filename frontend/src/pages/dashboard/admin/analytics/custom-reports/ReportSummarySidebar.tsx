import React from 'react';
import { motion } from 'framer-motion';
import { CheckCircle, Download } from 'lucide-react';
import {
  customMetricsOptions,
  groupByOptions,
  periodOptions,
  type ReportConfig,
} from './constants';

interface ReportSummarySidebarProps {
  config: ReportConfig;
  isSuccess: boolean;
  isError: boolean;
  errorMessage?: string;
  successRef: React.RefObject<HTMLDivElement>;
  onDownloadJSON: () => void;
  onDownloadCSV: () => void;
  onDownloadPDF: () => void;
}

export const ReportSummarySidebar: React.FC<ReportSummarySidebarProps> = ({
  config,
  isSuccess,
  isError,
  errorMessage,
  successRef,
  onDownloadJSON,
  onDownloadCSV,
  onDownloadPDF,
}) => (
  <div className="bg-card rounded-2xl shadow-sm border border-border/70 p-5 sm:p-6 sticky top-6">
    <h3 className="font-bold text-sm sm:text-base mb-4 text-foreground">
      Configuración Seleccionada
    </h3>

    <div className="space-y-3.5 text-xs sm:text-sm">
      <div>
        <span className="text-muted-foreground font-medium">Período:</span>
        <span className="ml-2 font-bold text-foreground">
          {periodOptions.find((p) => p.value === config.period)?.label}
        </span>
      </div>

      <div>
        <span className="text-muted-foreground font-medium">Métricas:</span>
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          {config.metrics.map((m) => (
            <span
              key={m}
              className="px-2.5 py-1 bg-primary/10 text-primary text-xs font-semibold rounded-lg"
            >
              {customMetricsOptions.find((opt) => opt.value === m)?.label}
            </span>
          ))}
          {config.metrics.length === 0 && (
            <span className="text-muted-foreground text-xs">Ninguna seleccionada</span>
          )}
        </div>
      </div>

      {config.groupBy.length > 0 && (
        <div>
          <span className="text-muted-foreground font-medium">Agrupar por:</span>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {config.groupBy.map((g) => (
              <span
                key={g}
                className="px-2.5 py-1 bg-violet-500/10 text-violet-700 dark:text-violet-300 text-xs font-semibold rounded-lg"
              >
                {groupByOptions.find((opt) => opt.value === g)?.label}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>

    {isSuccess && (
      <motion.div
        ref={successRef}
        initial={{ opacity: 0, y: 16, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.4, ease: 'easeOut' }}
        className="mt-6 pt-6 border-t border-border/70"
      >
        <motion.p
          initial={{ opacity: 0, x: -8 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.3, delay: 0.1 }}
          className="text-xs sm:text-sm text-emerald-600 dark:text-emerald-400 font-bold mb-3 flex items-center gap-2"
        >
          <CheckCircle className="w-4 h-4" />
          Reporte Generado Exitosamente
        </motion.p>
        <motion.div
          initial="hidden"
          animate="visible"
          variants={{
            visible: { transition: { staggerChildren: 0.12, delayChildren: 0.2 } },
            hidden: {},
          }}
          className="grid grid-cols-3 gap-2"
        >
          <motion.button
            type="button"
            variants={{
              hidden: { opacity: 0, y: 12, scale: 0.9 },
              visible: { opacity: 1, y: 0, scale: 1 },
            }}
            onClick={onDownloadJSON}
            className="px-2 py-2 bg-muted hover:bg-muted/80 text-foreground rounded-xl text-xs font-bold transition-colors flex items-center justify-center gap-1 border border-border shadow-sm"
          >
            <Download className="w-3.5 h-3.5" />
            JSON
          </motion.button>
          <motion.button
            type="button"
            variants={{
              hidden: { opacity: 0, y: 12, scale: 0.9 },
              visible: { opacity: 1, y: 0, scale: 1 },
            }}
            onClick={onDownloadCSV}
            className="px-2 py-2 bg-card hover:bg-muted text-foreground rounded-xl text-xs font-bold transition-colors flex items-center justify-center gap-1 border border-border shadow-sm"
          >
            <Download className="w-3.5 h-3.5" />
            CSV
          </motion.button>
          <motion.button
            type="button"
            variants={{
              hidden: { opacity: 0, y: 12, scale: 0.9 },
              visible: { opacity: 1, y: 0, scale: 1 },
            }}
            onClick={onDownloadPDF}
            className="px-2 py-2 bg-primary hover:bg-primary/90 text-primary-foreground rounded-xl text-xs font-bold transition-colors flex items-center justify-center gap-1 shadow-sm"
          >
            <Download className="w-3.5 h-3.5" />
            PDF
          </motion.button>
        </motion.div>
      </motion.div>
    )}

    {isError && (
      <div className="mt-6 pt-6 border-t border-border/70">
        <p
          role="alert"
          className="text-xs text-destructive font-medium bg-destructive/10 p-3 rounded-xl border border-destructive/30"
        >
          ⚠️{' '}
          {errorMessage ||
            'Error al generar el reporte. Verifica la selección de filtros e intenta nuevamente.'}
        </p>
      </div>
    )}
  </div>
);
