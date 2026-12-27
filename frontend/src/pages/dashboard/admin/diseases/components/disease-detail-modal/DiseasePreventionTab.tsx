import { Activity, ShieldCheck, Syringe } from 'lucide-react';
import { Badge } from '@/shared/ui/badge';
import type { VaccineResponse } from '@/shared/api/generated/swaggerTypes';

interface DiseasePreventionTabProps {
  diseaseSymptoms: string;
  diseaseDetails: string;
  vaccines: VaccineResponse[];
}

export function DiseasePreventionTab({
  diseaseSymptoms,
  diseaseDetails,
  vaccines,
}: DiseasePreventionTabProps) {
  return (
    <div className="space-y-4 animate-in fade-in-50 duration-300">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="rounded-2xl border border-border/40 bg-card/30 p-5 backdrop-blur-md shadow-sm space-y-3">
          <div className="flex items-center gap-2">
            <div className="p-1.5 rounded-lg bg-red-500/10 text-red-500">
              <Activity className="h-4 w-4" aria-hidden="true" />
            </div>
            <h4 className="text-sm font-black tracking-tight text-foreground uppercase">
              Cuadro Clínico y Sintomatología
            </h4>
          </div>

          <div className="space-y-2 text-xs">
            <div className="p-3 rounded-xl bg-muted/20 border border-border/30">
              <span className="text-[11px] uppercase font-bold text-muted-foreground block mb-1">
                Signos Clínicos Notificados:
              </span>
              <p className="text-foreground font-medium leading-relaxed">{diseaseSymptoms}</p>
            </div>

            {diseaseDetails && (
              <div className="p-3 rounded-xl bg-muted/20 border border-border/30">
                <span className="text-[11px] uppercase font-bold text-muted-foreground block mb-1">
                  Descripción y Manejo:
                </span>
                <p className="text-foreground leading-relaxed whitespace-pre-wrap">
                  {diseaseDetails}
                </p>
              </div>
            )}
          </div>
        </div>

        <div className="rounded-2xl border border-border/40 bg-card/30 p-5 backdrop-blur-md shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="p-1.5 rounded-lg bg-cyan-500/10 text-cyan-600">
                <Syringe className="h-4 w-4" aria-hidden="true" />
              </div>
              <h4 className="text-sm font-black tracking-tight text-foreground uppercase">
                Vacunas Preventivas Registradas
              </h4>
            </div>
            <Badge variant="outline" className="text-[11px] font-bold">
              {vaccines.length} asociadas
            </Badge>
          </div>

          {vaccines.length > 0 ? (
            <div className="space-y-2.5 max-h-[260px] overflow-y-auto pr-1">
              {vaccines.map((v) => (
                <div
                  key={v.id}
                  className="p-3.5 rounded-xl border border-cyan-500/20 bg-cyan-500/5 hover:bg-cyan-500/10 transition-colors space-y-1.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-foreground flex items-center gap-1.5">
                      <Syringe className="h-3.5 w-3.5 text-cyan-600" aria-hidden="true" />
                      {v.name}
                    </span>
                    <Badge className="bg-cyan-500/20 text-cyan-700 dark:text-cyan-300 text-[11px]">
                      {v.type || 'Vacuna'}
                    </Badge>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-[11px] text-muted-foreground pt-1">
                    <div>
                      <span className="font-semibold text-foreground/80">Dosis: </span>
                      {v.dosis || '-'}
                    </div>
                    <div>
                      <span className="font-semibold text-foreground/80">Refuerzo: </span>
                      {(v as any).vaccination_interval
                        ? `${(v as any).vaccination_interval} días`
                        : '-'}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="p-5 text-center border border-dashed rounded-xl border-border/50 space-y-2">
              <Syringe className="h-7 w-7 text-muted-foreground/40 mx-auto" aria-hidden="true" />
              <p className="text-xs font-semibold text-muted-foreground">
                No hay vacunas preventivas asignadas a esta enfermedad en el inventario.
              </p>
              <p className="text-[11px] text-muted-foreground/70">
                Puedes vincular vacunas seleccionando esta patología como objetivo en el catálogo de
                Vacunas.
              </p>
            </div>
          )}
        </div>
      </div>

      <div className="rounded-2xl border border-border/40 bg-card/30 p-5 backdrop-blur-md shadow-sm space-y-2.5">
        <div className="flex items-center gap-2">
          <div className="p-1.5 rounded-lg bg-emerald-500/10 text-emerald-600">
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
          </div>
          <h4 className="text-sm font-black tracking-tight text-foreground uppercase">
            Protocolo de Bioseguridad Ganadera Recomendado
          </h4>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs pt-1">
          <div className="p-3 rounded-xl bg-muted/10 border border-border/30 space-y-1">
            <span className="font-bold text-foreground flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
              Aislamiento y Cuarentena
            </span>
            <p className="text-[11px] text-muted-foreground leading-relaxed">
              Separar reses con síntomas en el corral de enfermería para frenar la transmisión
              horizontal.
            </p>
          </div>

          <div className="p-3 rounded-xl bg-muted/10 border border-border/30 space-y-1">
            <span className="font-bold text-foreground flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
              Desinfección de Áreas
            </span>
            <p className="text-[11px] text-muted-foreground leading-relaxed">
              Sanitizar comederos, bebederos y herramientas de manejo tras el contacto con animales
              enfermos.
            </p>
          </div>

          <div className="p-3 rounded-xl bg-muted/10 border border-border/30 space-y-1">
            <span className="font-bold text-foreground flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
              Control de Lote y Potrero
            </span>
            <p className="text-[11px] text-muted-foreground leading-relaxed">
              Restringir el pastoreo en potreros afectados hasta completar el periodo de carencia o
              desinfección.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
