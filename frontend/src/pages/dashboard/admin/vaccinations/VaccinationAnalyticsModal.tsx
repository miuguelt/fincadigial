import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Syringe, TrendingUp, ArrowRight } from 'lucide-react';
import { GenericModal } from '@/shared/ui/common/GenericModal';
import { Button } from '@/shared/ui/button';
import type { VaccinationMonthlyPoint, VaccinationSummary } from './vaccinationAnalytics';
import VaccinationCharts from './VaccinationCharts';

interface VaccinationAnalyticsModalProps {
  isOpen: boolean;
  onClose: () => void;
  series: VaccinationMonthlyPoint[];
  summary: VaccinationSummary;
  loading: boolean;
  error: boolean;
}

export const VaccinationAnalyticsModal: React.FC<VaccinationAnalyticsModalProps> = ({
  isOpen,
  onClose,
  series,
  summary,
  loading,
  error,
}) => {
  const navigate = useNavigate();

  const handleNavigateToAnalytics = () => {
    onClose();
    navigate('/admin/treatments/analytics');
  };

  return (
    <GenericModal
      isOpen={isOpen}
      onOpenChange={(open) => !open && onClose()}
      title="Análisis y Tendencias de Vacunación"
      subtitle="Evolución mensual, meses de mayor actividad y control sanitario del ganado · Finca Villa Luz"
      description="Evolución mensual, meses de mayor actividad y control sanitario del ganado · Finca Villa Luz"
      icon={<Syringe className="h-4 w-4 text-white" />}
      themeColor="emerald"
      size="4xl"
      footer={
        <div className="px-5 py-3.5 sm:px-6 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-2.5">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onClose}
            className="text-xs font-semibold"
          >
            Cerrar
          </Button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleNavigateToAnalytics}
            className="flex items-center gap-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-300 border-emerald-500/30 hover:bg-emerald-500/10"
          >
            <TrendingUp className="h-3.5 w-3.5" />
            <span>Ver Reportes Clínicos Completos</span>
            <ArrowRight className="h-3.5 w-3.5 ml-0.5" />
          </Button>
        </div>
      }
    >
      <div className="space-y-4 sm:space-y-5">
        {/* Fila de Resumen Rápido */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3">
          <div className="p-3 bg-emerald-500/5 dark:bg-emerald-950/30 rounded-xl border border-emerald-500/15">
            <span className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider block">
              Total 12 Meses
            </span>
            <span className="text-xl sm:text-2xl font-black text-foreground mt-0.5 block">
              {summary.periodTotal}
            </span>
            <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold">
              Dosis administradas
            </span>
          </div>

          <div className="p-3 bg-sky-500/5 dark:bg-sky-950/30 rounded-xl border border-sky-500/15">
            <span className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider block">
              Promedio Mes
            </span>
            <span className="text-xl sm:text-2xl font-black text-foreground mt-0.5 block">
              {summary.averagePerMonth}
            </span>
            <span className="text-[11px] text-sky-600 dark:text-sky-400 font-semibold">
              Dosis / mes
            </span>
          </div>

          <div className="p-3 bg-purple-500/5 dark:bg-purple-950/30 rounded-xl border border-purple-500/15">
            <span className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider block">
              Mes con Mayor Actividad
            </span>
            <span className="text-lg sm:text-xl font-black text-foreground mt-0.5 block fit-clamp">
              {summary.peakMonth ? `${summary.peakMonth.label} (${summary.peakMonth.count})` : '—'}
            </span>
            <span className="text-[11px] text-purple-600 dark:text-purple-400 font-semibold">
              Pico de vacunación
            </span>
          </div>

          <div className="p-3 bg-amber-500/5 dark:bg-amber-950/30 rounded-xl border border-amber-500/15">
            <span className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider block">
              Meses Activos
            </span>
            <span className="text-xl sm:text-2xl font-black text-foreground mt-0.5 block">
              {summary.activeMonths} / 12
            </span>
            <span className="text-[11px] text-amber-600 dark:text-amber-400 font-semibold">
              Con registros
            </span>
          </div>
        </div>

        {/* Gráficos Recharts */}
        <div className="rounded-xl border border-border/60 bg-card/40 p-2 sm:p-3">
          <VaccinationCharts
            series={series}
            loading={loading}
            error={error}
            peakMonth={summary.peakMonth}
          />
        </div>
      </div>
    </GenericModal>
  );
};

export default VaccinationAnalyticsModal;
