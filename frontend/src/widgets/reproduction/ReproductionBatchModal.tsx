import { useState } from 'react';
import { GenericModal } from '@/shared/ui/common/GenericModal';
import { Button } from '@/shared/ui/button';
import { SuggestionChips } from '@/shared/ui/SuggestionChips';
import { Input } from '@/shared/ui/input';
import { Label } from '@/shared/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/shared/ui/select';
import { Checkbox } from '@/shared/ui/checkbox';
import { Badge } from '@/shared/ui/badge';
import { useAnimals } from '@/entities/animal/model/useAnimals';
import { reproductionService } from '@/entities/reproduction/api/reproduction.service';
import { useToast } from '@/app/providers/ToastContext';
import { Users, Search } from 'lucide-react';
import { getTodayColombia } from '@/shared/utils/dateUtils';

interface ReproductionBatchModalProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess?: () => void;
}

const BATCH_FORM_ID = 'reproduction-batch-form';

export function ReproductionBatchModal({
  isOpen,
  onOpenChange,
  onSuccess,
}: ReproductionBatchModalProps) {
  const { showToast } = useToast();
  const { animals: femaleAnimals, loading: loadingFemales } = useAnimals({
    filters: { sex: 'Hembra' },
    limit: 500,
  });
  const { animals: maleAnimals } = useAnimals({
    filters: { sex: 'Macho' },
    limit: 100,
  });

  const [eventType, setEventType] = useState<'Celo' | 'Inseminacion' | 'Diagnostico' | 'Parto' | 'Secado'>('Inseminacion');
  const [eventDate, setEventDate] = useState(getTodayColombia());
  const [selectedAnimalIds, setSelectedAnimalIds] = useState<number[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [sireId, setSireId] = useState<string>('');
  const [technique, setTechnique] = useState<string>('Artificial');
  const [diagnosisResult, setDiagnosisResult] = useState<string>('Positivo');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const filteredFemales = (femaleAnimals || []).filter((animal: any) => {
    const record = (animal.record || '').toLowerCase();
    const alias = (animal.alias || '').toLowerCase();
    const term = searchTerm.toLowerCase().trim();
    return !term || record.includes(term) || alias.includes(term);
  });

  const toggleSelectAnimal = (id: number) => {
    setSelectedAnimalIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const selectAllFiltered = () => {
    const ids = filteredFemales.map((a: any) => a.id);
    setSelectedAnimalIds((prev) => Array.from(new Set([...prev, ...ids])));
  };

  const clearSelection = () => {
    setSelectedAnimalIds([]);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedAnimalIds.length === 0) {
      showToast('Seleccione al menos una hembra para el registro en lote', 'error');
      return;
    }

    setSubmitting(true);
    try {
      const payload: any = {
        animal_ids: selectedAnimalIds,
        event_type: eventType,
        event_date: eventDate,
        notes: notes.trim() || undefined,
      };

      if (eventType === 'Inseminacion') {
        payload.technique = technique;
        if (sireId && sireId !== 'none') payload.sire_id = parseInt(sireId, 10);
      } else if (eventType === 'Diagnostico') {
        payload.diagnosis_result = diagnosisResult;
      }

      const res = await reproductionService.createBatch(payload);

      const createdCount = res?.created?.length || 0;
      const rejectedCount = res?.rejected?.length || 0;

      if (createdCount > 0) {
        showToast(
          `Jornada registrada: ${createdCount} hembras procesadas con éxito${
            rejectedCount > 0 ? ` (${rejectedCount} omitidas por reglas de ciclo)` : ''
          }`,
          'success'
        );
        onOpenChange(false);
        setSelectedAnimalIds([]);
        if (onSuccess) onSuccess();
      } else if (rejectedCount > 0) {
        showToast(`No se pudo procesar ninguna hembra. Motivo: ${res?.rejected?.[0]?.reason || 'Error de validación'}`, 'error');
      }
    } catch (err: any) {
      showToast(err.message || 'Error al guardar jornada masiva', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <GenericModal
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      size="4xl"
      themeColor="purple"
      icon={<Users className="h-4 w-4 text-white" />}
      title="Registro Reproductivo por Lote"
      subtitle="Jornadas de inseminación masiva, sincronización de celos o diagnóstico (palpación grupal)"
      description="Formulario para el registro reproductivo masivo de un lote de hembras"
      footer={
        <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 px-5 py-3.5 sm:px-6 bg-background">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            className="h-10 w-full sm:w-auto px-5 rounded-xl font-semibold"
            disabled={submitting}
          >
            Cancelar
          </Button>
          <Button
            type="submit"
            form={BATCH_FORM_ID}
            disabled={submitting || selectedAnimalIds.length === 0}
            className="h-10 w-full sm:w-auto px-6 rounded-xl font-bold bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 text-white shadow-md shadow-purple-600/20"
          >
            {submitting ? 'Procesando jornada...' : `Confirmar para ${selectedAnimalIds.length} Hembras`}
          </Button>
        </div>
      }
    >
      <form id={BATCH_FORM_ID} onSubmit={handleSubmit} className="space-y-5">
        {/* Parámetros de la Jornada */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 p-4 rounded-xl bg-muted/40 border border-border">
          <div className="space-y-1.5">
            <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Tipo de Evento</Label>
            <Select value={eventType} onValueChange={(val: any) => setEventType(val)}>
              <SelectTrigger className="h-10 rounded-lg bg-background">
                <SelectValue placeholder="Tipo de evento" />
              </SelectTrigger>
              <SelectContent className="rounded-xl">
                <SelectItem value="Inseminacion">Inseminación / Monta Masiva</SelectItem>
                <SelectItem value="Diagnostico">Diagnóstico / Palpación</SelectItem>
                <SelectItem value="Celo">Sincronización de Celo</SelectItem>
                <SelectItem value="Secado">Secado por Lote</SelectItem>
                <SelectItem value="Parto">Parto</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Fecha de la Jornada</Label>
            <Input
              type="date"
              value={eventDate}
              onChange={(e) => setEventDate(e.target.value)}
              className="h-10 rounded-lg bg-background"
              required
            />
          </div>

          {eventType === 'Inseminacion' && (
            <>
              <div className="space-y-1.5">
                <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Técnica</Label>
                <Select value={technique} onValueChange={setTechnique}>
                  <SelectTrigger className="h-10 rounded-lg bg-background">
                    <SelectValue placeholder="Técnica" />
                  </SelectTrigger>
                  <SelectContent className="rounded-xl">
                    <SelectItem value="Artificial">Inseminación Artificial (Pajilla)</SelectItem>
                    <SelectItem value="Natural">Monta Natural</SelectItem>
                    <SelectItem value="Transferencia_Embrionaria">Transferencia de Embrión</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Toro / Pajilla (Opcional)</Label>
                <Select value={sireId} onValueChange={setSireId}>
                  <SelectTrigger className="h-10 rounded-lg bg-background">
                    <SelectValue placeholder="Seleccionar reproductor..." />
                  </SelectTrigger>
                  <SelectContent className="rounded-xl max-h-56">
                    <SelectItem value="none">Sin toro asignado</SelectItem>
                    {(maleAnimals || []).map((m: any) => (
                      <SelectItem key={m.id} value={m.id.toString()}>
                        {m.record} {m.breed?.name ? `(${m.breed.name})` : ''}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </>
          )}

          {eventType === 'Diagnostico' && (
            <div className="space-y-1.5 sm:col-span-2">
              <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Resultado del Diagnóstico</Label>
              <Select value={diagnosisResult} onValueChange={setDiagnosisResult}>
                <SelectTrigger className="h-10 rounded-lg bg-background">
                  <SelectValue placeholder="Resultado" />
                </SelectTrigger>
                <SelectContent className="rounded-xl">
                  <SelectItem value="Positivo">Positivo (Preñada)</SelectItem>
                  <SelectItem value="Negativo">Negativo (Vacía)</SelectItem>
                  <SelectItem value="Pendiente">Pendiente / Por Confirmar</SelectItem>
                </SelectContent>
              </Select>
            </div>
          )}
        </div>

        {/* Selector de Hembras */}
        <div className="space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <Label className="text-sm font-bold text-foreground">
              Seleccionar Hembras ({selectedAnimalIds.length} seleccionadas)
            </Label>
            <div className="flex items-center gap-2">
              <Button type="button" variant="outline" size="sm" onClick={selectAllFiltered} className="h-9 text-xs font-semibold">
                Seleccionar visibles ({filteredFemales.length})
              </Button>
              {selectedAnimalIds.length > 0 && (
                <Button type="button" variant="ghost" size="sm" onClick={clearSelection} className="h-9 text-xs text-muted-foreground">
                  Limpiar
                </Button>
              )}
            </div>
          </div>

          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Buscar por arete o alias de la hembra..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-9 h-10 text-sm rounded-lg"
            />
          </div>

          <div className="border border-border rounded-xl p-2 bg-card">
            {loadingFemales ? (
              <div className="p-4 text-center text-xs text-muted-foreground">Cargando hembras del ganado...</div>
            ) : filteredFemales.length === 0 ? (
              <div className="p-4 text-center text-xs text-muted-foreground">No se encontraron hembras activas</div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {filteredFemales.map((animal: any) => {
                  const isChecked = selectedAnimalIds.includes(animal.id);
                  return (
                    <div
                      key={animal.id}
                      onClick={() => toggleSelectAnimal(animal.id)}
                      className={`flex items-center justify-between p-3 rounded-lg border cursor-pointer transition-colors ${
                        isChecked
                          ? 'border-purple-500/50 bg-purple-500/10 dark:bg-purple-950/25'
                          : 'border-border/60 hover:bg-muted/40'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Checkbox
                          checked={isChecked}
                          onCheckedChange={() => toggleSelectAnimal(animal.id)}
                          className="h-4 w-4 rounded shrink-0"
                        />
                        <div className="min-w-0">
                          <span className="font-bold text-sm text-foreground block fit-clamp">{animal.record}</span>
                          {animal.alias && <span className="text-xs text-muted-foreground block fit-clamp">{animal.alias}</span>}
                          {animal.breed?.name && (
                            <span className="text-[11px] text-muted-foreground block fit-clamp">{animal.breed.name}</span>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        {animal.is_pregnant && (
                          <Badge variant="outline" className="text-[11px] bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/20">
                            Preñada
                          </Badge>
                        )}
                        {animal.is_lactating && (
                          <Badge variant="outline" className="text-[11px] bg-blue-500/10 text-blue-700 dark:text-blue-300 border-blue-500/20">
                            Lactando
                          </Badge>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Observaciones generales */}
        <div className="space-y-2">
          <Label htmlFor="batch-notes" className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
            Observaciones de la Jornada (Opcional)
          </Label>
          <Input
            id="batch-notes"
            placeholder="Ej: Inseminador Dr. Gómez, pajilla Lote #44..."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="h-10 rounded-lg text-sm"
          />
          <SuggestionChips
            suggestions={[
              'Inseminación masiva con pajilla certificada',
              'Diagnóstico de preñez / Palpación rectal grupal',
              'Sincronización de celos con protocolo de progesterona',
              'Secado simultáneo por fin de campaña lechera',
            ]}
            value={notes}
            onSelect={(val) => setNotes(String(val))}
          />
        </div>
      </form>
    </GenericModal>
  );
}
