import { CheckCircle2, Info, Loader2 } from 'lucide-react';
import { useToast } from '@/app/providers/ToastContext';
import { Button } from '@/shared/ui/button';
import './AssistedCalvingForm.css';
import { CalvesPanel } from './assisted-calving/CalvesPanel';
import { MotherDeliveryPanel } from './assisted-calving/MotherDeliveryPanel';
import type {
  AssistedCalvingFormProps,
  DeliveryType,
  SexType,
  VitalityType,
} from './assisted-calving/types';
import { useAssistedCalvingForm } from './assisted-calving/useAssistedCalvingForm';

export type { DeliveryType, SexType, VitalityType };

export default function AssistedCalvingForm({
  motherId,
  onComplete,
  onCancel,
}: AssistedCalvingFormProps) {
  const { showToast } = useToast();
  const form = useAssistedCalvingForm({ motherId, onComplete, showToast });

  return (
    <form
      data-testid="assisted-calving-form"
      onSubmit={form.handleSubmit}
      className="assisted-calving space-y-5 sm:space-y-6"
    >
      <div className="assisted-calving__layout">
        <MotherDeliveryPanel
          motherId={motherId}
          selectedMother={form.selectedMother}
          filteredMothers={form.filteredMothers}
          motherSearch={form.motherSearch}
          setMotherSearch={form.setMotherSearch}
          isSearchingMother={form.isSearchingMother}
          setIsSearchingMother={form.setIsSearchingMother}
          loadingAnimals={form.loadingAnimals}
          onSelectMother={form.handleSelectMother}
          eventDate={form.eventDate}
          setEventDate={form.setEventDate}
          deliveryType={form.deliveryType}
          setDeliveryType={form.setDeliveryType}
          placentaExpelled={form.placentaExpelled}
          onTogglePlacenta={form.handleTogglePlacenta}
          selectedComplications={form.selectedComplications}
          onToggleComplication={form.handleToggleComplication}
          customComplications={form.customComplications}
          setCustomComplications={form.setCustomComplications}
        />

        <CalvesPanel
          isTwins={form.isTwins}
          calves={form.calves}
          onToggleTwins={form.handleToggleTwins}
          onUpdateCalf={form.updateCalf}
          onSuggestRecord={form.handleSuggestRecord}
        />
      </div>

      <div className="flex items-start gap-3 p-4 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300 rounded-xl border border-emerald-500/20 text-xs">
        <Info
          className="h-5 w-5 flex-shrink-0 mt-0.5 text-emerald-600 dark:text-emerald-400"
          aria-hidden="true"
        />
        <p className="leading-relaxed">
          <strong>Automatizaciones post-parto:</strong> Al guardar este registro
          se programarán las alertas clínicas para la madre (revisión de
          metritis, involución uterina, primer celo a los 45 días) y el esquema
          pediátrico de desparasitación y vacunación para el ternero en el
          calendario de la finca.
        </p>
      </div>

      <div className="assisted-calving__actions">
        {onCancel && (
          <Button
            type="button"
            variant="outline"
            onClick={onCancel}
            disabled={form.loading}
            className="w-full sm:w-auto h-12 px-6 rounded-xl font-bold border-border/80 text-muted-foreground hover:text-foreground"
          >
            Cancelar
          </Button>
        )}

        <Button
          type="submit"
          disabled={form.loading || !form.selectedMotherId}
          className="w-full sm:w-auto bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white shadow-lg shadow-emerald-600/25 rounded-xl h-12 px-8 font-bold text-sm sm:text-base transition-all flex items-center justify-center gap-2"
        >
          {form.loading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              <span className="sm:hidden">Guardando...</span>
              <span className="hidden sm:inline">Guardando registro...</span>
            </>
          ) : (
            <>
              <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
              <span className="sm:hidden">Guardar parto</span>
              <span className="hidden sm:inline">
                Guardar Registro de Parto
              </span>
            </>
          )}
        </Button>
      </div>
    </form>
  );
}
