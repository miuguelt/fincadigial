import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  CalendarCheck,
  Heart,
  Map,
  MapPinned,
  Milk,
  Scale,
  Users,
} from 'lucide-react';
import { ExecutiveIntelligence } from '@/widgets/dashboard/ExecutiveIntelligence';
import DailyFarmGuide from '@/widgets/dashboard/DailyFarmGuide';
import UpcomingEventsPanel from '@/widgets/dashboard/UpcomingEventsPanel';
import { getStatChange, getStatValue, useCompleteDashboardStats } from '@/features/dashboard/model/useCompleteDashboardStats';
import PulseTile from './PulseTile';
import SectionHeading from './SectionHeading';
import HerdOperationalCharts from './HerdOperationalCharts';
import { useOperationalOverviewData } from './useOperationalOverviewData';

export const AdminOverviewTab: React.FC = () => {
  const navigate = useNavigate();
  const { stats } = useCompleteDashboardStats(true);
  const operationalData = useOperationalOverviewData();

  const activeAnimals = getStatValue(stats?.animales_activos, 0);
  const animalsChange = getStatChange(stats?.animales_activos)?.value ?? null;
  const activeAlerts = getStatValue(stats?.alertas_sistema, 0);
  const registeredFields = getStatValue(stats?.campos_registrados, operationalData.totalFields);
  const controlsCount = getStatValue(stats?.controles_realizados, 0);

  const quickActions = [
    {
      label: 'Ganado',
      sub: 'Inventario',
      icon: Heart,
      path: '/admin/animals',
      color: 'text-primary',
      bgHover: 'hover:border-primary hover:bg-primary/5',
      iconBg: 'bg-primary/10 text-primary',
    },
    {
      label: 'Potreros',
      sub: 'Rotación',
      icon: Map,
      path: '/admin/animals?vista=potreros',
      color: 'text-emerald-600 dark:text-emerald-400',
      bgHover: 'hover:border-emerald-500 hover:bg-emerald-500/5',
      iconBg: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
    },
    {
      label: 'Ordeño',
      sub: 'Reg. Leche',
      icon: Milk,
      path: '/admin/milk-production',
      color: 'text-blue-600 dark:text-blue-400',
      bgHover: 'hover:border-blue-500 hover:bg-blue-500/5',
      iconBg: 'bg-blue-500/10 text-blue-600 dark:text-blue-400',
    },
    {
      label: 'Pesaje',
      sub: 'Ganancia GDP',
      icon: Scale,
      path: '/quick/control',
      color: 'text-amber-600 dark:text-amber-400',
      bgHover: 'hover:border-amber-500 hover:bg-amber-500/5',
      iconBg: 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
    },
    {
      label: 'Personal',
      sub: 'Roles y Equipo',
      icon: Users,
      path: '/admin/users',
      color: 'text-purple-600 dark:text-purple-400',
      bgHover: 'hover:border-purple-500 hover:bg-purple-500/5',
      iconBg: 'bg-purple-500/10 text-purple-600 dark:text-purple-400',
    },
    {
      label: 'Fincas',
      sub: 'Sedes activas',
      icon: CalendarCheck,
      path: '/admin/fincas',
      color: 'text-teal-600 dark:text-teal-400',
      bgHover: 'hover:border-teal-500 hover:bg-teal-500/5',
      iconBg: 'bg-teal-500/10 text-teal-600 dark:text-teal-400',
    },
  ];

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Panel de Inteligencia Ejecutiva (Salud e Índice Vital) */}
      <ExecutiveIntelligence />

      {/* Resumen Operativo Real (KPIs con navegación directa) */}
      <section aria-label="Resumen operativo del ganado">
        <SectionHeading
          icon={Heart}
          title="Resumen operativo del ganado"
          subtitle="Indicadores reales de inventario, ordeño, potreros y controles"
          actionLabel="Ir a ganado"
          onAction={() => navigate('/admin/animals')}
        />
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          <PulseTile
            label="Ganado activo"
            value={activeAnimals}
            hint="Ver inventario"
            icon={Heart}
            tone="success"
            delta={animalsChange}
            onClick={() => navigate('/admin/animals')}
          />
          <PulseTile
            label="Leche semanal"
            value={operationalData.milkTotalLiters > 0 ? operationalData.milkTotalLiters : '—'}
            unit={operationalData.milkTotalLiters > 0 ? ' L' : undefined}
            hint={
              operationalData.milkAvgDailyLiters > 0
                ? `${operationalData.milkAvgDailyLiters.toLocaleString('es-CO')} L/día`
                : 'Registrar ordeño'
            }
            icon={Milk}
            tone="info"
            onClick={() => navigate('/admin/milk-production')}
          />
          <PulseTile
            label="Potreros"
            value={registeredFields}
            hint={
              operationalData.fieldUtilizationPct !== null
                ? `${operationalData.fieldUtilizationPct}% ocupación`
                : 'Ver rotación'
            }
            icon={MapPinned}
            tone="success"
            onClick={() => navigate('/admin/animals?vista=potreros')}
          />
          <PulseTile
            label="GDP promedio"
            value={
              operationalData.gdpSummary.averageDailyGainKg !== null
                ? operationalData.gdpSummary.averageDailyGainKg.toLocaleString('es-CO', {
                    maximumFractionDigits: 3,
                  })
                : controlsCount
            }
            unit={operationalData.gdpSummary.averageDailyGainKg !== null ? ' kg/d' : undefined}
            hint={
              operationalData.gdpSummary.averageDailyGainKg !== null
                ? `${operationalData.gdpSummary.animalsAnalyzed} analizados`
                : 'Controles realizados'
            }
            icon={Scale}
            tone="neutral"
            onClick={() => navigate('/admin/animals')}
          />
          <PulseTile
            label="Alertas activas"
            value={activeAlerts}
            hint={activeAlerts > 0 ? 'Requieren revisión' : 'Todo en orden'}
            icon={AlertTriangle}
            tone={activeAlerts > 0 ? 'danger' : 'success'}
            deltaGoodWhenHigher={false}
            onClick={() => navigate('/admin/alerts')}
          />
        </div>

        <HerdOperationalCharts data={operationalData} />
      </section>

      {/* Guía del Día + Próximos Eventos en Bento Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <DailyFarmGuide />
        <UpcomingEventsPanel />
      </div>

      {/* Accesos de Gestión y Registro Rápido */}
      <div className="bg-surface border border-border rounded-xl p-5 sm:p-7 shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-bold text-text-primary flex items-center">
            <div className="w-1.5 h-5 bg-primary rounded-full mr-2" />
            Accesos Directos y Registro Rápido
          </h2>
          <span className="text-xs font-semibold text-text-secondary hidden sm:inline">
            Acciones operativas frecuentes
          </span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 sm:gap-4">
          {quickActions.map((action, index) => {
            const Icon = action.icon;
            return (
              <button
                key={index}
                type="button"
                onClick={() => navigate(action.path)}
                className={`group p-3.5 sm:p-4 bg-background border border-border/80 rounded-xl ${action.bgHover} active:scale-95 transition-all text-center flex flex-col items-center min-h-[88px] justify-center`}
              >
                <div className={`w-10 h-10 mb-2 rounded-xl flex items-center justify-center ${action.iconBg} transition-transform group-hover:scale-110`}>
                  <Icon className="w-5 h-5" />
                </div>
                <span className="text-xs font-bold text-text-primary">{action.label}</span>
                <span className="text-[11px] text-text-secondary mt-0.5">{action.sub}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
