import {
  AlertTriangle,
  Calendar,
  Check,
  HeartPulse,
  Stethoscope,
} from 'lucide-react';
import { Badge } from '@/shared/ui/badge';
import { Input } from '@/shared/ui/input';
import { Label } from '@/shared/ui/label';
import { getTodayColombia } from '@/shared/utils/dateUtils';
import { MotherSelector } from './MotherSelector';
import {
  COMMON_COMPLICATIONS,
  DELIVERY_OPTIONS,
  type DeliveryType,
} from './types';

interface MotherDeliveryPanelProps {
  motherId?: number;
  selectedMother: any;
  filteredMothers: any[];
  motherSearch: string;
  setMotherSearch: (value: string) => void;
  isSearchingMother: boolean;
  setIsSearchingMother: (value: boolean) => void;
  loadingAnimals: boolean;
  onSelectMother: (cowId: number) => void;
  eventDate: string;
  setEventDate: (value: string) => void;
  deliveryType: DeliveryType;
  setDeliveryType: (value: DeliveryType) => void;
  placentaExpelled: boolean;
  onTogglePlacenta: () => void;
  selectedComplications: string[];
  onToggleComplication: (comp: string) => void;
  customComplications: string;
  setCustomComplications: (value: string) => void;
}

export function MotherDeliveryPanel({
  motherId,
  selectedMother,
  filteredMothers,
  motherSearch,
  setMotherSearch,
  isSearchingMother,
  setIsSearchingMother,
  loadingAnimals,
  onSelectMother,
  eventDate,
  setEventDate,
  deliveryType,
  setDeliveryType,
  placentaExpelled,
  onTogglePlacenta,
  selectedComplications,
  onToggleComplication,
  customComplications,
  setCustomComplications,
}: MotherDeliveryPanelProps) {
  return (
    <section className="assisted-calving__panel bg-card border border-border/70 rounded-2xl shadow-sm space-y-5">
      <div className="assisted-calving__panel-header border-b border-border/50 pb-3">
        <div className="assisted-calving__panel-heading flex items-center gap-2.5">
          <div className="h-9 w-9 shrink-0 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center font-bold">
            <HeartPulse className="h-4 w-4" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h3 className="text-base font-bold text-foreground">
              Datos de la Madre &amp; Parto
            </h3>
            <p className="text-[11px] text-muted-foreground">
              Condición obstétrica y asistencia veterinaria
            </p>
          </div>
        </div>
        <Badge
          variant="outline"
          className="assisted-calving__header-badge text-[11px] font-semibold border-border"
        >
          Matriz
        </Badge>
      </div>

      <MotherSelector
        motherId={motherId}
        selectedMother={selectedMother}
        filteredMothers={filteredMothers}
        motherSearch={motherSearch}
        setMotherSearch={setMotherSearch}
        isSearchingMother={isSearchingMother}
        setIsSearchingMother={setIsSearchingMother}
        loadingAnimals={loadingAnimals}
        onSelectMother={onSelectMother}
      />

      <div className="space-y-1.5">
        <Label
          htmlFor="event_date"
          className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5"
        >
          <Calendar className="h-3.5 w-3.5" aria-hidden="true" /> Fecha del
          Parto *
        </Label>
        <Input
          id="event_date"
          max={getTodayColombia()}
          type="date"
          value={eventDate}
          onChange={(event) => setEventDate(event.target.value)}
          className="h-11 rounded-xl bg-background"
          required
        />
      </div>

      <div className="space-y-2">
        <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
          <Stethoscope className="h-3.5 w-3.5 text-primary" aria-hidden="true" />{' '}
          Tipo de Asistencia Obstétrica *
        </Label>
        <div className="assisted-calving__delivery-grid">
          {DELIVERY_OPTIONS.map((opt) => {
            const IconComp = opt.icon;
            const isSelected = deliveryType === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                aria-pressed={isSelected}
                onClick={() => setDeliveryType(opt.id)}
                className={`p-3 rounded-xl border text-left transition-all flex flex-col justify-between gap-1.5 min-h-[68px] ${
                  isSelected
                    ? 'border-emerald-500 bg-emerald-500/10 shadow-sm ring-1 ring-emerald-500/30'
                    : 'border-border/70 hover:bg-muted/50 bg-background'
                }`}
              >
                <div className="flex items-center justify-between w-full">
                  <span
                    className={`text-xs font-bold ${isSelected ? 'text-emerald-700 dark:text-emerald-400' : 'text-foreground'}`}
                  >
                    {opt.label}
                  </span>
                  <IconComp
                    className={`h-4 w-4 shrink-0 ${isSelected ? 'text-emerald-600 dark:text-emerald-400' : 'text-muted-foreground'}`}
                  />
                </div>
                <span className="text-[11px] leading-snug text-muted-foreground">
                  {opt.description}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="space-y-1.5">
        <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
          Condición Placentaria
        </Label>
        <button
          type="button"
          aria-pressed={!placentaExpelled}
          onClick={onTogglePlacenta}
          className={`w-full p-3.5 rounded-xl border transition-all flex items-center justify-between text-left ${
            placentaExpelled
              ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300'
              : 'border-amber-500/40 bg-amber-500/10 text-amber-900 dark:text-amber-200'
          }`}
        >
          <div className="flex items-center gap-2.5">
            <div
              className={`h-6 w-6 rounded-lg flex items-center justify-center ${placentaExpelled ? 'bg-emerald-600 text-white' : 'bg-amber-500 text-white'}`}
            >
              {placentaExpelled ? (
                <Check className="h-3.5 w-3.5 stroke-[3]" aria-hidden="true" />
              ) : (
                <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
              )}
            </div>
            <div>
              <div className="text-xs font-bold">
                {placentaExpelled
                  ? 'Placenta expulsada completamente'
                  : 'Retención de placenta (Pendiente)'}
              </div>
              <div className="text-[11px] opacity-80">
                {placentaExpelled
                  ? 'Bajo riesgo infeccioso posparto'
                  : 'Alerta preventiva de metritis y endometritis'}
              </div>
            </div>
          </div>
          <Badge variant="outline" className="border-current text-[11px] font-bold">
            {placentaExpelled ? 'Expulsada' : 'Retenida'}
          </Badge>
        </button>
      </div>

      <div className="space-y-2">
        <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
          Complicaciones en la Madre
        </Label>
        <div className="flex flex-wrap gap-1.5">
          {COMMON_COMPLICATIONS.map((comp) => {
            const isSelected = selectedComplications.includes(comp);
            return (
              <button
                key={comp}
                type="button"
                aria-pressed={isSelected}
                onClick={() => onToggleComplication(comp)}
                className={`text-xs px-2.5 py-1.5 rounded-lg border font-medium transition-all ${
                  isSelected
                    ? comp === 'Sin complicaciones'
                      ? 'border-emerald-500 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 font-bold'
                      : 'border-amber-500 bg-amber-500/10 text-amber-800 dark:text-amber-300 font-bold'
                    : 'border-border/70 hover:bg-muted/60 text-muted-foreground'
                }`}
              >
                {comp}
              </button>
            );
          })}
        </div>
        <Input
          placeholder="Otras observaciones médicas maternas..."
          value={customComplications}
          onChange={(event) => setCustomComplications(event.target.value)}
          className="h-10 rounded-xl bg-background text-xs"
        />
      </div>
    </section>
  );
}
