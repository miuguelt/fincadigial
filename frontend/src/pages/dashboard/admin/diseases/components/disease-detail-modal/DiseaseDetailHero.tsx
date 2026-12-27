import {
  AlertTriangle,
  CheckCircle2,
  HeartPulse,
  ShieldAlert,
  Syringe,
  TrendingUp,
  Users,
} from 'lucide-react';
import { Badge } from '@/shared/ui/badge';
import type { DiseaseAnalytics, DiseaseTab } from './types';

interface DiseaseDetailHeroProps {
  diseaseId?: number;
  diseaseName: string;
  diseaseSymptoms: string;
  analytics: DiseaseAnalytics;
  vaccinesCount: number;
  activeTab: DiseaseTab;
  onSelectTab: (tab: DiseaseTab) => void;
}

export function DiseaseDetailHero({
  diseaseId,
  diseaseName,
  diseaseSymptoms,
  analytics,
  vaccinesCount,
  activeTab,
  onSelectTab,
}: DiseaseDetailHeroProps) {
  return (
    <div className="relative overflow-hidden rounded-2xl border border-border/40 bg-gradient-to-br from-card/80 via-card/50 to-muted/20 backdrop-blur-xl p-5 shadow-sm">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-red-500/10 text-red-600 dark:bg-red-950/40 dark:text-red-400 border border-red-500/20 shadow-inner">
            <HeartPulse className="h-6 w-6 animate-pulse" aria-hidden="true" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-xl font-black tracking-tight text-foreground">
                {diseaseName}
              </h3>
              <Badge variant="outline" className="text-xs font-mono font-semibold bg-muted/30">
                ID #{diseaseId}
              </Badge>
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              <span className="font-semibold text-foreground/80">Síntomas clave: </span>
              {diseaseSymptoms}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {analytics.severityLevel === 'controlado' && (
            <div className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 shadow-sm">
              <CheckCircle2 className="h-4 w-4 text-emerald-500" aria-hidden="true" />
              <span>Brote Controlado (0 Activos)</span>
            </div>
          )}
          {analytics.severityLevel === 'vigilancia' && (
            <div className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 shadow-sm">
              <ShieldAlert className="h-4 w-4 text-amber-500 animate-bounce" aria-hidden="true" />
              <span>Vigilancia Sanitaria ({analytics.activeTotal} activos)</span>
            </div>
          )}
          {analytics.severityLevel === 'alerta' && (
            <div className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold bg-red-500/15 text-red-600 dark:text-red-400 border border-red-500/30 shadow-sm animate-pulse">
              <AlertTriangle className="h-4 w-4 text-red-500" aria-hidden="true" />
              <span>Alerta Sanitaria / Brote ({analytics.activeTotal} activos)</span>
            </div>
          )}

          {vaccinesCount > 0 ? (
            <Badge className="bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 border-cyan-500/20 hover:bg-cyan-500/20 text-xs py-1.5">
              <Syringe className="h-3.5 w-3.5 mr-1" aria-hidden="true" />
              {vaccinesCount} {vaccinesCount === 1 ? 'Vacuna disponible' : 'Vacunas disponibles'}
            </Badge>
          ) : (
            <Badge variant="outline" className="text-muted-foreground text-xs py-1.5 opacity-70">
              Sin vacunas registradas
            </Badge>
          )}
        </div>
      </div>

      <div
        role="tablist"
        aria-label="Secciones de detalle de enfermedad"
        className="mt-5 pt-4 border-t border-border/30 flex flex-wrap gap-2"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'stats'}
          onClick={() => onSelectTab('stats')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all duration-200 ${
            activeTab === 'stats'
              ? 'bg-primary text-primary-foreground shadow-md shadow-primary/20 scale-[1.02]'
              : 'text-muted-foreground hover:text-foreground hover:bg-muted/40'
          }`}
        >
          <TrendingUp className="h-4 w-4" aria-hidden="true" />
          <span>Estadísticas & KPIs</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'animals'}
          onClick={() => onSelectTab('animals')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all duration-200 ${
            activeTab === 'animals'
              ? 'bg-primary text-primary-foreground shadow-md shadow-primary/20 scale-[1.02]'
              : 'text-muted-foreground hover:text-foreground hover:bg-muted/40'
          }`}
        >
          <Users className="h-4 w-4" aria-hidden="true" />
          <span>Reses Diagnosticadas</span>
          <span
            className={`px-2 py-0.5 rounded-full text-[11px] font-black ${
              activeTab === 'animals'
                ? 'bg-primary-foreground/20 text-primary-foreground'
                : 'bg-muted/60 text-muted-foreground'
            }`}
          >
            {analytics.total}
          </span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'prevention'}
          onClick={() => onSelectTab('prevention')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all duration-200 ${
            activeTab === 'prevention'
              ? 'bg-primary text-primary-foreground shadow-md shadow-primary/20 scale-[1.02]'
              : 'text-muted-foreground hover:text-foreground hover:bg-muted/40'
          }`}
        >
          <Syringe className="h-4 w-4" aria-hidden="true" />
          <span>Manejo & Vacunación</span>
          {vaccinesCount > 0 && (
            <span
              className={`px-2 py-0.5 rounded-full text-[11px] font-black ${
                activeTab === 'prevention'
                  ? 'bg-primary-foreground/20 text-primary-foreground'
                  : 'bg-muted/60 text-muted-foreground'
              }`}
            >
              {vaccinesCount}
            </span>
          )}
        </button>
      </div>
    </div>
  );
}
