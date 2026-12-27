import { WifiOff } from 'lucide-react';
import { IconRoute as IconRouteCattle } from '@/shared/icons/cattle';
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
import type { TransferFormState } from '../types';

interface TransferModalProps {
  isOpen: boolean;
  onClose: () => void;
  isOnline: boolean;
  saving: boolean;
  animals: any[];
  fields: any[];
  form: TransferFormState;
  setForm: React.Dispatch<React.SetStateAction<TransferFormState>>;
  onSubmit: (e: React.FormEvent) => void;
}

export function TransferModal({
  isOpen,
  onClose,
  isOnline,
  saving,
  animals,
  fields,
  form,
  setForm,
  onSubmit,
}: TransferModalProps) {
  return (
    <GenericModal
      isOpen={isOpen}
      onOpenChange={(open) => !open && onClose()}
      title="Trasladar Animal"
      subtitle="Mover un animal a un potrero o lote de destino"
      description="Mover un animal a un potrero o lote de destino"
      icon={
        <IconRouteCattle className="w-5 h-5 text-white" aria-hidden="true" />
      }
      themeColor="emerald"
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
            form="ganaderia-transfer-form"
            disabled={saving}
            className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl"
          >
            {saving ? 'Trasladando...' : 'Confirmar Traslado'}
          </Button>
        </div>
      }
    >
      <form
        id="ganaderia-transfer-form"
        onSubmit={onSubmit}
        className="grid grid-cols-1 sm:grid-cols-2 gap-4"
      >
        {!isOnline && (
          <div className="sm:col-span-2 flex items-center gap-2 p-3 bg-emerald-500/10 border border-emerald-500/20 rounded-xl text-xs text-emerald-700 font-bold">
            <WifiOff className="h-4 w-4" aria-hidden="true" /> Modo sin conexión
            - Se guardará localmente
          </div>
        )}

        <div className="space-y-2 sm:col-span-2">
          <Label htmlFor="tf-animal">Selecciona el animal *</Label>
          <Select
            value={form.animalId}
            onValueChange={(value) =>
              setForm((prev) => ({ ...prev, animalId: value }))
            }
          >
            <SelectTrigger
              id="tf-animal"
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
          <Label htmlFor="tf-field">Potrero / Lote de Destino *</Label>
          <Select
            value={form.fieldId}
            onValueChange={(value) =>
              setForm((prev) => ({ ...prev, fieldId: value }))
            }
          >
            <SelectTrigger
              id="tf-field"
              className="rounded-xl border h-11 bg-background"
            >
              <SelectValue placeholder="— Selecciona un potrero —" />
            </SelectTrigger>
            <SelectContent className="rounded-xl">
              {fields.map((field) => (
                <SelectItem key={field.id} value={field.id.toString()}>
                  {field.name || `Potrero ${field.id}`}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-2">
          <Label htmlFor="tf-date">Fecha de traslado *</Label>
          <Input
            id="tf-date"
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
      </form>
    </GenericModal>
  );
}
