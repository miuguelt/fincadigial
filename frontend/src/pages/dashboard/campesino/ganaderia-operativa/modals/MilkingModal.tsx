import { WifiOff } from 'lucide-react';
import { IconMilk } from '@/shared/icons/cattle';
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
import type { MilkFormState } from '../types';

interface MilkingModalProps {
  isOpen: boolean;
  onClose: () => void;
  isOnline: boolean;
  saving: boolean;
  animals: any[];
  form: MilkFormState;
  setForm: React.Dispatch<React.SetStateAction<MilkFormState>>;
  onSubmit: (e: React.FormEvent) => void;
}

export function MilkingModal({
  isOpen,
  onClose,
  isOnline,
  saving,
  animals,
  form,
  setForm,
  onSubmit,
}: MilkingModalProps) {
  return (
    <GenericModal
      isOpen={isOpen}
      onOpenChange={(open) => !open && onClose()}
      title="Registrar Ordeño"
      subtitle="Ingresa la producción de leche de la vaca seleccionada"
      description="Ingresa la producción de leche de la vaca seleccionada"
      icon={<IconMilk className="w-5 h-5 text-white" aria-hidden="true" />}
      themeColor="amber"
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
            form="ganaderia-milk-form"
            disabled={saving}
            className="bg-amber-500 hover:bg-amber-600 text-white font-bold rounded-xl"
          >
            {saving ? 'Guardando...' : 'Guardar Producción'}
          </Button>
        </div>
      }
    >
      <form
        id="ganaderia-milk-form"
        onSubmit={onSubmit}
        className="grid grid-cols-1 sm:grid-cols-2 gap-4"
      >
        {!isOnline && (
          <div className="sm:col-span-2 flex items-center gap-2 p-3 bg-amber-500/10 border border-amber-500/20 rounded-xl text-xs text-amber-700 font-bold">
            <WifiOff className="h-4 w-4" aria-hidden="true" /> Modo sin conexión
            - Se guardará localmente
          </div>
        )}

        <div className="space-y-2 sm:col-span-2">
          <Label htmlFor="milk-animal">¿De qué vaca estás ordeñando? *</Label>
          <Select
            value={form.animalId}
            onValueChange={(value) =>
              setForm((prev) => ({ ...prev, animalId: value }))
            }
          >
            <SelectTrigger
              id="milk-animal"
              className="rounded-xl border h-11 bg-background"
            >
              <SelectValue placeholder="— Selecciona la vaca —" />
            </SelectTrigger>
            <SelectContent className="rounded-xl">
              {animals
                .filter((animal) => animal.sex === 'Hembra')
                .map((animal) => (
                  <SelectItem key={animal.id} value={animal.id.toString()}>
                    {animal.record}{' '}
                    {animal.breed?.name ? `— ${animal.breed.name}` : ''}
                  </SelectItem>
                ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-2">
          <Label htmlFor="milk-liters">¿Cuántos litros dio? *</Label>
          <Input
            id="milk-liters"
            type="number"
            inputMode="decimal"
            step="0.1"
            min="0.1"
            max="80"
            placeholder="Ej: 8.5"
            value={form.liters}
            onChange={(event) =>
              setForm((prev) => ({ ...prev, liters: event.target.value }))
            }
            required
            className="rounded-xl h-11 border bg-background text-sm font-bold"
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="milk-session">Turno / Sesión</Label>
          <Select
            value={form.session}
            onValueChange={(value) =>
              setForm((prev) => ({ ...prev, session: value }))
            }
          >
            <SelectTrigger
              id="milk-session"
              className="rounded-xl border h-11 bg-background"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="rounded-xl">
              <SelectItem value="Mañana">🌅 Mañana (AM)</SelectItem>
              <SelectItem value="Tarde">🌇 Tarde (PM)</SelectItem>
              <SelectItem value="Total">📊 Total Día (Extra)</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-2">
          <Label htmlFor="milk-date">Fecha del ordeño *</Label>
          <Input
            id="milk-date"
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
          <Label htmlFor="milk-notes">Observaciones (opcional)</Label>
          <Input
            id="milk-notes"
            type="text"
            placeholder="Ej: mastitis, celo, etc."
            value={form.notes}
            onChange={(event) =>
              setForm((prev) => ({ ...prev, notes: event.target.value }))
            }
            className="rounded-xl h-11 border bg-background"
          />
        </div>
      </form>
    </GenericModal>
  );
}
