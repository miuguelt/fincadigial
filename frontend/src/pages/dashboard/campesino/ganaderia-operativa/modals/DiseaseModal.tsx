import { WifiOff } from 'lucide-react';
import { IconHealthAlert } from '@/shared/icons/cattle';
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
import type { DiseaseFormState } from '../types';

interface DiseaseModalProps {
  isOpen: boolean;
  onClose: () => void;
  isOnline: boolean;
  saving: boolean;
  animals: any[];
  diseases: any[];
  form: DiseaseFormState;
  setForm: React.Dispatch<React.SetStateAction<DiseaseFormState>>;
  onSubmit: (e: React.FormEvent) => void;
}

export function DiseaseModal({
  isOpen,
  onClose,
  isOnline,
  saving,
  animals,
  diseases,
  form,
  setForm,
  onSubmit,
}: DiseaseModalProps) {
  return (
    <GenericModal
      isOpen={isOpen}
      onOpenChange={(open) => !open && onClose()}
      title="Reportar Enfermedad"
      subtitle="Registra un diagnóstico clínico o caso de enfermedad"
      description="Registra un diagnóstico clínico o caso de enfermedad"
      icon={
        <IconHealthAlert className="w-5 h-5 text-white" aria-hidden="true" />
      }
      themeColor="red"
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
            form="ganaderia-disease-form"
            disabled={saving}
            className="bg-rose-600 hover:bg-rose-700 text-white font-bold rounded-xl"
          >
            {saving ? 'Registrando...' : 'Reportar Caso Clínico'}
          </Button>
        </div>
      }
    >
      <form
        id="ganaderia-disease-form"
        onSubmit={onSubmit}
        className="grid grid-cols-1 sm:grid-cols-2 gap-4"
      >
        {!isOnline && (
          <div className="sm:col-span-2 flex items-center gap-2 p-3 bg-rose-500/10 border border-rose-500/20 rounded-xl text-xs text-rose-700 font-bold">
            <WifiOff className="h-4 w-4" aria-hidden="true" /> Modo sin conexión
            - Se guardará localmente
          </div>
        )}

        <div className="space-y-2 sm:col-span-2">
          <Label htmlFor="dis-animal">Animal afectado *</Label>
          <Select
            value={form.animalId}
            onValueChange={(value) =>
              setForm((prev) => ({ ...prev, animalId: value }))
            }
          >
            <SelectTrigger
              id="dis-animal"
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
          <Label htmlFor="dis-disease">Diagnóstico / Patología *</Label>
          <Select
            value={form.diseaseId}
            onValueChange={(value) =>
              setForm((prev) => ({ ...prev, diseaseId: value }))
            }
          >
            <SelectTrigger
              id="dis-disease"
              className="rounded-xl border h-11 bg-background"
            >
              <SelectValue placeholder="— Selecciona —" />
            </SelectTrigger>
            <SelectContent className="rounded-xl">
              {diseases.map((disease) => (
                <SelectItem key={disease.id} value={disease.id.toString()}>
                  {disease.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-2">
          <Label htmlFor="dis-status">Estado inicial del caso</Label>
          <Select
            value={form.status}
            onValueChange={(value) =>
              setForm((prev) => ({ ...prev, status: value }))
            }
          >
            <SelectTrigger
              id="dis-status"
              className="rounded-xl border h-11 bg-background"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="rounded-xl">
              <SelectItem value="Activo">🚨 Activo</SelectItem>
              <SelectItem value="Recuperado">✅ Recuperado</SelectItem>
              <SelectItem value="Crónico">⚠️ Crónico</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-2">
          <Label htmlFor="dis-date">Fecha de diagnóstico *</Label>
          <Input
            id="dis-date"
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
          <Label htmlFor="dis-notes">Síntomas / Observación</Label>
          <Input
            id="dis-notes"
            type="text"
            placeholder="Ej: fiebre, diarrea, herida en pezuña"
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
