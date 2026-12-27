import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Info,
  Sparkles,
  Zap,
} from 'lucide-react';
import { Badge } from '@/shared/ui/badge';
import { Input } from '@/shared/ui/input';
import { Label } from '@/shared/ui/label';
import type { CalfItem, VitalityType } from './types';

interface CalfCardProps {
  calf: CalfItem;
  index: number;
  isTwins: boolean;
  onUpdate: (calfId: number, field: keyof CalfItem, value: any) => void;
  onSuggestRecord: (calfId: number) => void;
}

const VITALITY_OPTIONS: VitalityType[] = ['Vigoroso', 'Normal', 'Débil'];
const WEIGHT_PRESETS = ['30', '35', '40'];

export function CalfCard({
  calf,
  index,
  isTwins,
  onUpdate,
  onSuggestRecord,
}: CalfCardProps) {
  return (
    <div
      className={`space-y-4 ${
        isTwins
          ? 'p-4 rounded-xl border border-border/80 bg-muted/20 relative'
          : ''
      }`}
    >
      {isTwins && (
        <div className="flex items-center justify-between pb-1 border-b border-border/40">
          <span className="text-xs font-black uppercase tracking-wider text-primary">
            Cría #{index + 1}
          </span>
          <Badge variant="outline" className="text-[11px]">
            Parto Gemelar
          </Badge>
        </div>
      )}

      <div className="space-y-1.5">
        <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
          Desenlace al Nacer *
        </Label>
        <div className="assisted-calving__outcome-grid">
          <button
            type="button"
            aria-pressed={calf.is_alive}
            onClick={() => onUpdate(calf.id, 'is_alive', true)}
            className={`h-11 rounded-xl border font-bold text-xs flex items-center justify-center gap-2 transition-all ${
              calf.is_alive
                ? 'border-emerald-500 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 ring-1 ring-emerald-500/30'
                : 'border-border/70 hover:bg-muted/60 text-muted-foreground'
            }`}
          >
            <CheckCircle2
              className="h-4 w-4 text-emerald-600 dark:text-emerald-400"
              aria-hidden="true"
            />
            Nacida Viva
          </button>
          <button
            type="button"
            aria-pressed={!calf.is_alive}
            onClick={() => onUpdate(calf.id, 'is_alive', false)}
            className={`h-11 rounded-xl border font-bold text-xs flex items-center justify-center gap-2 transition-all ${
              !calf.is_alive
                ? 'border-destructive bg-destructive/10 text-destructive ring-1 ring-destructive/30'
                : 'border-border/70 hover:bg-muted/60 text-muted-foreground'
            }`}
          >
            <AlertTriangle
              className="h-4 w-4 text-destructive"
              aria-hidden="true"
            />
            Mortinato (Nacida Muerta)
          </button>
        </div>
      </div>

      {!calf.is_alive ? (
        <div className="p-3.5 rounded-xl border border-destructive/20 bg-destructive/5 text-destructive text-xs space-y-1">
          <div className="font-bold flex items-center gap-1.5">
            <Info className="h-4 w-4" aria-hidden="true" /> Pérdida Perinatal
            Registrada
          </div>
          <p className="text-[11px] text-muted-foreground">
            Se registrará la mortalidad en los indicadores de sanidad sin crear
            un registro de ganado vivo en el inventario.
          </p>
        </div>
      ) : (
        <>
          <div className="assisted-calving__field-grid">
            <div className="space-y-1.5">
              <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                Sexo de la Cría *
              </Label>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  aria-pressed={calf.sex === 'Hembra'}
                  onClick={() => onUpdate(calf.id, 'sex', 'Hembra')}
                  className={`h-11 rounded-xl border font-bold text-xs flex items-center justify-center gap-1.5 transition-all ${
                    calf.sex === 'Hembra'
                      ? 'border-pink-500 bg-pink-500/10 text-pink-700 dark:text-pink-300 ring-1 ring-pink-500/30'
                      : 'border-border/70 hover:bg-muted/60 text-muted-foreground'
                  }`}
                >
                  <span className="text-sm" aria-hidden="true">
                    ♀
                  </span>{' '}
                  Hembra
                </button>
                <button
                  type="button"
                  aria-pressed={calf.sex === 'Macho'}
                  onClick={() => onUpdate(calf.id, 'sex', 'Macho')}
                  className={`h-11 rounded-xl border font-bold text-xs flex items-center justify-center gap-1.5 transition-all ${
                    calf.sex === 'Macho'
                      ? 'border-blue-500 bg-blue-500/10 text-blue-700 dark:text-blue-300 ring-1 ring-blue-500/30'
                      : 'border-border/70 hover:bg-muted/60 text-muted-foreground'
                  }`}
                >
                  <span className="text-sm" aria-hidden="true">
                    ♂
                  </span>{' '}
                  Macho
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label
                  htmlFor={`record_${calf.id}`}
                  className="text-xs font-bold uppercase tracking-wider text-muted-foreground"
                >
                  Arete / Orejera
                </Label>
                <button
                  type="button"
                  onClick={() => onSuggestRecord(calf.id)}
                  className="text-[11px] text-primary hover:underline font-semibold flex items-center gap-1"
                >
                  <Sparkles className="h-3 w-3" aria-hidden="true" /> Sugerir
                </button>
              </div>
              <Input
                id={`record_${calf.id}`}
                placeholder="Ej: 142-1 (Opcional)"
                value={calf.record}
                onChange={(event) =>
                  onUpdate(calf.id, 'record', event.target.value)
                }
                className="h-11 rounded-xl bg-background text-sm"
              />
            </div>
          </div>

          <div className="assisted-calving__field-grid">
            <div className="space-y-1.5">
              <Label
                htmlFor={`weight_${calf.id}`}
                className="text-xs font-bold uppercase tracking-wider text-muted-foreground"
              >
                Peso al Nacer (kg)
              </Label>
              <div className="relative">
                <Input
                  id={`weight_${calf.id}`}
                  type="number"
                  step="0.5"
                  min="15"
                  max="70"
                  placeholder="35"
                  value={calf.birth_weight}
                  onChange={(event) =>
                    onUpdate(calf.id, 'birth_weight', event.target.value)
                  }
                  className="h-11 rounded-xl bg-background pr-10 text-sm font-semibold"
                />
                <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs text-muted-foreground font-bold">
                  kg
                </span>
              </div>
              <div
                className="assisted-calving__weight-presets"
                aria-label="Pesos frecuentes"
              >
                {WEIGHT_PRESETS.map((weight) => (
                  <button
                    key={weight}
                    type="button"
                    onClick={() => onUpdate(calf.id, 'birth_weight', weight)}
                    aria-pressed={calf.birth_weight === weight}
                    className={`rounded-lg border px-2 text-xs font-semibold transition-colors ${
                      calf.birth_weight === weight
                        ? 'border-primary/40 bg-primary/10 text-primary'
                        : 'border-border/70 bg-muted/60 text-muted-foreground hover:border-primary/30 hover:text-primary'
                    }`}
                  >
                    {weight} kg
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                Vitalidad Neonatal
              </Label>
              <div className="grid grid-cols-3 gap-1">
                {VITALITY_OPTIONS.map((vitality) => {
                  const isSelected = calf.vitality === vitality;
                  const activeClass =
                    vitality === 'Vigoroso'
                      ? 'border-emerald-500 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 ring-1 ring-emerald-500/30'
                      : vitality === 'Normal'
                        ? 'border-blue-500 bg-blue-500/10 text-blue-700 dark:text-blue-400 ring-1 ring-blue-500/30'
                        : 'border-amber-500 bg-amber-500/10 text-amber-700 dark:text-amber-400 ring-1 ring-amber-500/30';
                  return (
                    <button
                      key={vitality}
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => onUpdate(calf.id, 'vitality', vitality)}
                      className={`h-11 rounded-xl border text-xs font-bold transition-all flex flex-col items-center justify-center ${
                        isSelected
                          ? activeClass
                          : 'border-border/70 hover:bg-muted/60 text-muted-foreground'
                      }`}
                    >
                      <span>{vitality}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="space-y-2 pt-1">
            <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
              <Zap className="h-3.5 w-3.5 text-amber-500" aria-hidden="true" />{' '}
              Protocolo Neonatal Inmediato
            </Label>
            <div className="assisted-calving__field-grid assisted-calving__field-grid--care">
              <button
                type="button"
                aria-pressed={calf.colostrum_intake}
                onClick={() =>
                  onUpdate(calf.id, 'colostrum_intake', !calf.colostrum_intake)
                }
                className={`p-3 rounded-xl border text-left transition-all flex items-center justify-between gap-3 ${
                  calf.colostrum_intake
                    ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300'
                    : 'border-border/70 bg-background hover:bg-muted/50 text-muted-foreground'
                }`}
              >
                <div className="min-w-0">
                  <div className="text-xs font-bold">
                    Calostro Seguro (&lt; 4h)
                  </div>
                  <div className="text-[11px] opacity-80">
                    Transferencia inmune
                  </div>
                </div>
                <div
                  className={`h-5 w-5 rounded-md flex items-center justify-center ${calf.colostrum_intake ? 'bg-emerald-600 text-white' : 'border border-border'}`}
                >
                  {calf.colostrum_intake && (
                    <Check
                      className="h-3.5 w-3.5 stroke-[3]"
                      aria-hidden="true"
                    />
                  )}
                </div>
              </button>

              <button
                type="button"
                aria-pressed={calf.navel_disinfected}
                onClick={() =>
                  onUpdate(
                    calf.id,
                    'navel_disinfected',
                    !calf.navel_disinfected,
                  )
                }
                className={`p-3 rounded-xl border text-left transition-all flex items-center justify-between gap-3 ${
                  calf.navel_disinfected
                    ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300'
                    : 'border-border/70 bg-background hover:bg-muted/50 text-muted-foreground'
                }`}
              >
                <div className="min-w-0">
                  <div className="text-xs font-bold">Curación de Ombligo</div>
                  <div className="text-[11px] opacity-80">
                    Yodo al 7% (Antiséptico)
                  </div>
                </div>
                <div
                  className={`h-5 w-5 rounded-md flex items-center justify-center ${calf.navel_disinfected ? 'bg-emerald-600 text-white' : 'border border-border'}`}
                >
                  {calf.navel_disinfected && (
                    <Check
                      className="h-3.5 w-3.5 stroke-[3]"
                      aria-hidden="true"
                    />
                  )}
                </div>
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
