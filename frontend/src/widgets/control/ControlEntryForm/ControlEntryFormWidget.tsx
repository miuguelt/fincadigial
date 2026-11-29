import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Loader2 } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { controlService } from '@/entities/control/api/control.service';
import { useToast } from '@/app/providers/ToastContext';
import { useAnimals } from '@/entities/animal/model/useAnimals';
import { getTodayColombia } from '@/shared/utils/dateUtils';
import { ControlEntryCommonFields } from './ControlEntryCommonFields';
import { ControlEntryModeFields } from './ControlEntryModeFields';
import {
  MODE_COPY,
  buildControlEntryPayload,
  getControlEntryDefaults,
  getControlEntrySchema,
} from './controlEntryForm.model';
import type {
  ControlEntryFormValues,
  ControlEntryFormWidgetProps,
} from './ControlEntryForm.types';

/**
 * Formulario de control. El `mode` decide qué campos se piden: 'weight' pesa y
 * pregunta cómo se veía el animal, 'health' registra la novedad, 'full' es el
 * control completo. Los campos viven en ControlEntryCommonFields /
 * ControlEntryModeFields y las reglas en controlEntryForm.model.
 */
export function ControlEntryFormWidget({
  onSuccess,
  defaultDate,
  defaultAnimalId,
  onCancel,
  mode = 'full',
}: ControlEntryFormWidgetProps) {
  const { showToast } = useToast();
  const { animals, loading: loadingAnimals } = useAnimals({
    limit: 500,
    status: 'Vivo',
  });

  const [isSubmitting, setIsSubmitting] = useState(false);
  const copy = MODE_COPY[mode];
  const checkupDate = defaultDate || getTodayColombia();
  const submitColor = mode === 'weight'
    ? 'bg-amber-600 text-white hover:bg-amber-700'
    : 'bg-emerald-700 text-white hover:bg-emerald-800';

  const form = useForm<ControlEntryFormValues>({
    resolver: zodResolver(getControlEntrySchema(mode)),
    defaultValues: getControlEntryDefaults(mode, checkupDate, defaultAnimalId),
  });

  const onSubmit = async (data: ControlEntryFormValues) => {
    setIsSubmitting(true);
    try {
      await controlService.create(buildControlEntryPayload(data, mode));
      showToast(copy.successMessage, 'success');
      form.reset(getControlEntryDefaults(mode, data.checkup_date, defaultAnimalId));
      onSuccess?.();
    } catch (error: any) {
      showToast(error?.message || copy.errorMessage, 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={form.handleSubmit(onSubmit)}
      className="flex flex-col gap-4"
      aria-busy={isSubmitting}
    >
      <div className="space-y-4">
        <ControlEntryCommonFields
          form={form}
          animals={animals ?? []}
          loadingAnimals={loadingAnimals}
          mode={mode}
        />

        <ControlEntryModeFields form={form} mode={mode} />
      </div>

      <div className="mt-2 flex flex-col-reverse gap-2 border-t border-border/60 pt-4 sm:flex-row sm:items-center sm:justify-end">
        {onCancel && (
          <Button
            type="button"
            variant="outline"
            className="min-h-11 w-full rounded-xl font-bold sm:w-auto sm:min-w-[110px]"
            onClick={onCancel}
            disabled={isSubmitting}
          >
            Cancelar
          </Button>
        )}
        <Button
          type="submit"
          disabled={isSubmitting || loadingAnimals}
          className={`min-h-11 w-full rounded-xl font-bold sm:w-auto sm:min-w-[160px] ${submitColor}`}
        >
          {isSubmitting ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Guardando...
            </>
          ) : (
            copy.submitLabel
          )}
        </Button>
      </div>
    </form>
  );
}
