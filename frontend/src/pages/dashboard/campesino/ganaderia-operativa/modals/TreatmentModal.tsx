import { WifiOff } from 'lucide-react';
import { IconHealthCheck } from '@/shared/icons/cattle';
import { Button } from '@/shared/ui/button';
import { GenericModal } from '@/shared/ui/common/GenericModal';
import { Input } from '@/shared/ui/input';
import { Label } from '@/shared/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/ui/select';
import { getTodayColombia } from '@/shared/utils/dateUtils';
import type { TreatmentFormState } from '../types';

interface TreatmentModalProps {
  isOpen: boolean;
  onClose: () => void;
  isOnline: boolean;
  saving: boolean;
  animals: any[];
  medications: any[];
  form: TreatmentFormState;
  setForm: React.Dispatch<React.SetStateAction<TreatmentFormState>>;
  onSubmit: (e: React.FormEvent) => void;
}

export function TreatmentModal({
  isOpen,
  onClose,
  isOnline,
  saving,
  animals,
  medications,
  form,
  setForm,
  onSubmit,
}: TreatmentModalProps) {
  return (
    <GenericModal
      isOpen={isOpen}
      onOpenChange={(open) => !open && onClose()}
      title="Aplicar Medicina"
      subtitle="Registra la dosis de medicamento o vacuna en el animal"
      description="Registra la dosis de medicamento o vacuna en el animal"
      icon={
        <IconHealthCheck className="w-5 h-5 text-white" aria-hidden="true" />
      }
      themeColor="purple"
      size="2xl"
      footer={
        <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 px-5 sm:px-6 py-3.5">
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            disabled={saving}
          >
            Cancelar
          </Button>
          <Button
            type="submit"
            form="ganaderia-treatment-form"
            disabled={saving}
            className="bg-purple-600 hover:bg-purple-700 text-white font-bold rounded-xl"
          >
            {saving ? 'Guardando...' : 'Aplicar Medicina'}
          </Button>
        </div>
      }
    >
      <form
        id="ganaderia-treatment-form"
        onSubmit={onSubmit}
        className="grid grid-cols-1 sm:grid-cols-2 gap-4"
      >
        {!isOnline && (
          <div className="sm:col-span-2 flex items-center gap-2 p-3 bg-purple-500/10 border border-purple-500/20 rounded-xl text-xs text-purple-700 font-bold">
            <WifiOff className="h-4 w-4" aria-hidden="true" /> Modo sin conexión
            - Se guardará localmente
          </div>
        )}

        <div className="space-y-2 sm:col-span-2">
          <Label htmlFor="tx-animal">Animal de Tratamiento *</Label>
          <Select
            value={form.animalId}
            onValueChange={(value) =>
              setForm((prev) => ({ ...prev, animalId: value }))
            }
          >
            <SelectTrigger
              id="tx-animal"
              className="rounded-xl border h-11 bg-background"
            >
              <SelectValue placeholder="— Selecciona el animal —" />
            </SelectTrigger>
            <SelectContent className="rounded-xl">
              {animals.map((animal) => (
                <SelectItem key={animal.id} value={animal.id.toString()}>
                  {animal.record}{' '}
                  {animal.breed?.name ? `— ${animal.breed.name}` : ''}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-2">
          <Label htmlFor="tx-med">Medicamento / Vacuna *</Label>
          <Select
            value={form.medicationId}
            onValueChange={(value) =>
              setForm((prev) => ({ ...prev, medicationId: value }))
            }
          >
            <SelectTrigger
              id="tx-med"
              className="rounded-xl border h-11 bg-background"
            >
              <SelectValue placeholder="— Selecciona —" />
            </SelectTrigger>
            <SelectContent className="rounded-xl">
              {medications.map((medication) => (
                <SelectItem
                  key={medication.id}
                  value={medication.id.toString()}
                >
                  {medication.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-2">
          <Label htmlFor="tx-dose">Dosis Administrada *</Label>
          <Input
            id="tx-dose"
            type="text"
            placeholder="Ej: 5ml, 2 pastillas"
            value={form.dose}
            onChange={(event) =>
              setForm((prev) => ({ ...prev, dose: event.target.value }))
            }
            required
            className="rounded-xl h-11 border bg-background"
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="tx-date">Fecha de tratamiento *</Label>
          <Input
            id="tx-date"
            type="date"
            max={getTodayColombia()}
            value={form.date}
            onChange={(event) =>
              setForm((prev) => ({ ...prev, date: event.target.value }))
            }
            required
            className="rounded-xl h-11 border bg-background"
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="tx-desc">Motivo / Diagnóstico Rápido</Label>
          <Input
            id="tx-desc"
            type="text"
            placeholder="Ej: desparasitación de rutina, mastitis, etc."
            value={form.description}
            onChange={(event) =>
              setForm((prev) => ({ ...prev, description: event.target.value }))
            }
            className="rounded-xl h-11 border bg-background"
          />
        </div>
      </form>
    </GenericModal>
  );
}
