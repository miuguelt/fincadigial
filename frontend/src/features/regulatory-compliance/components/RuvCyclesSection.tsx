import React, { useCallback, useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Edit2, Loader2, Plus } from 'lucide-react';
import { regulatoryService } from '@/entities/regulatory';
import type { RuvCycle, RuvCycleInput, RuvRecordType } from '@/entities/regulatory';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { Label } from '@/shared/ui/label';
import { extractRegulatoryError } from '../lib/complianceHelpers';

const EMPTY_CYCLE: RuvCycleInput = {
  ruv_number: '',
  cycle_code: '',
  record_type: 'RUV',
  vaccinated_at: '',
  next_cycle_due_at: '',
  executing_entity: '',
  bovine_count: undefined,
  buffalo_count: undefined,
  notes: '',
};

const toIntOrNull = (raw: string): number | null =>
  raw.trim() === '' ? null : Number.parseInt(raw, 10);

export const RuvCyclesSection: React.FC = () => {
  const [cycles, setCycles] = useState<RuvCycle[]>([]);
  const [form, setForm] = useState<RuvCycleInput>(EMPTY_CYCLE);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const loadCycles = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setCycles(await regulatoryService.listRuvCycles());
    } catch (err) {
      setError(extractRegulatoryError(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadCycles();
  }, [loadCycles]);

  const startEdit = (cycle: RuvCycle) => {
    setEditingId(cycle.id);
    setError(null);
    setSuccess(null);
    setForm({
      ruv_number: cycle.ruv_number,
      cycle_code: cycle.cycle_code || '',
      record_type: cycle.record_type,
      vaccinated_at: cycle.vaccinated_at || '',
      next_cycle_due_at: cycle.next_cycle_due_at || '',
      executing_entity: cycle.executing_entity || '',
      bovine_count: cycle.bovine_count ?? undefined,
      buffalo_count: cycle.buffalo_count ?? undefined,
      notes: cycle.notes || '',
    });
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!form.ruv_number.trim() || !form.vaccinated_at) {
      setError('El número de acta RUV/APNV y la fecha de vacunación son obligatorios.');
      return;
    }
    setSaving(true);
    setError(null);
    setSuccess(null);
    const payload: RuvCycleInput = {
      ruv_number: form.ruv_number.trim(),
      cycle_code: form.cycle_code?.trim() || null,
      record_type: form.record_type || 'RUV',
      vaccinated_at: form.vaccinated_at,
      next_cycle_due_at: form.next_cycle_due_at || null,
      executing_entity: form.executing_entity?.trim() || null,
      bovine_count: form.bovine_count ?? null,
      buffalo_count: form.buffalo_count ?? null,
      notes: form.notes?.trim() || null,
    };
    try {
      if (editingId) {
        await regulatoryService.updateRuvCycle(editingId, payload);
        setSuccess('Ciclo RUV actualizado correctamente.');
      } else {
        await regulatoryService.createRuvCycle(payload);
        setSuccess('Ciclo RUV registrado correctamente.');
      }
      setEditingId(null);
      setForm(EMPTY_CYCLE);
      await loadCycles();
    } catch (err) {
      setError(extractRegulatoryError(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <form onSubmit={handleSubmit} className="p-4 sm:p-5 rounded-2xl border border-border/80 bg-card space-y-3">
        <h4 className="text-sm font-bold text-foreground">
          {editingId ? 'Editar ciclo RUV / APNV' : 'Registrar ciclo oficial RUV / APNV'}
        </h4>
        {error && (
          <div role="alert" className="p-3 rounded-xl border border-rose-300 bg-rose-50 dark:bg-rose-950/30 text-xs text-rose-800 dark:text-rose-200 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}
        {success && (
          <div role="status" className="p-3 rounded-xl border border-emerald-300 bg-emerald-50 dark:bg-emerald-950/30 text-xs text-emerald-900 dark:text-emerald-200 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{success}</span>
          </div>
        )}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <Label htmlFor="ruv-number" className="text-xs font-bold">Número RUV / APNV</Label>
            <Input id="ruv-number" value={form.ruv_number} onChange={(e) => setForm((p) => ({ ...p, ruv_number: e.target.value }))} className="min-h-[44px] text-xs font-mono" required />
          </div>
          <div>
            <Label htmlFor="ruv-type" className="text-xs font-bold">Tipo</Label>
            <select id="ruv-type" value={form.record_type || 'RUV'} onChange={(e) => setForm((p) => ({ ...p, record_type: e.target.value as RuvRecordType }))} className="w-full min-h-[44px] rounded-md border border-input bg-background px-3 text-xs font-semibold">
              <option value="RUV">RUV</option>
              <option value="APNV">APNV</option>
            </select>
          </div>
          <div>
            <Label htmlFor="ruv-cycle-code" className="text-xs font-bold">Ciclo</Label>
            <Input id="ruv-cycle-code" placeholder="Ej.: 2026-C1" value={form.cycle_code || ''} onChange={(e) => setForm((p) => ({ ...p, cycle_code: e.target.value }))} className="min-h-[44px] text-xs" />
          </div>
          <div>
            <Label htmlFor="ruv-entity" className="text-xs font-bold">Entidad ejecutora</Label>
            <Input id="ruv-entity" value={form.executing_entity || ''} onChange={(e) => setForm((p) => ({ ...p, executing_entity: e.target.value }))} className="min-h-[44px] text-xs" />
          </div>
          <div>
            <Label htmlFor="ruv-date" className="text-xs font-bold">Fecha vacunación</Label>
            <Input id="ruv-date" type="date" value={form.vaccinated_at || ''} onChange={(e) => setForm((p) => ({ ...p, vaccinated_at: e.target.value }))} className="min-h-[44px] text-xs" required />
          </div>
          <div>
            <Label htmlFor="ruv-next-date" className="text-xs font-bold">Próximo ciclo</Label>
            <Input id="ruv-next-date" type="date" value={form.next_cycle_due_at || ''} onChange={(e) => setForm((p) => ({ ...p, next_cycle_due_at: e.target.value }))} className="min-h-[44px] text-xs" />
          </div>
          <div>
            <Label htmlFor="ruv-bovines" className="text-xs font-bold">Bovinos vacunados</Label>
            <Input id="ruv-bovines" type="number" min={0} value={form.bovine_count ?? ''} onChange={(e) => setForm((p) => ({ ...p, bovine_count: toIntOrNull(e.target.value) }))} className="min-h-[44px] text-xs" />
          </div>
          <div>
            <Label htmlFor="ruv-buffalos" className="text-xs font-bold">Bufalinos vacunados</Label>
            <Input id="ruv-buffalos" type="number" min={0} value={form.buffalo_count ?? ''} onChange={(e) => setForm((p) => ({ ...p, buffalo_count: toIntOrNull(e.target.value) }))} className="min-h-[44px] text-xs" />
          </div>
        </div>
        <div className="flex flex-wrap justify-end gap-2">
          {editingId && (
            <Button type="button" variant="outline" onClick={() => { setEditingId(null); setForm(EMPTY_CYCLE); }} className="min-h-[44px] text-xs font-bold rounded-xl">
              Cancelar
            </Button>
          )}
          <Button type="submit" disabled={saving} className="min-h-[44px] gap-1.5 text-xs font-bold rounded-xl">
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
            {editingId ? 'Guardar cambios' : 'Registrar ciclo'}
          </Button>
        </div>
      </form>

      {loading ? (
        <div className="p-8 text-center text-xs text-muted-foreground flex items-center justify-center gap-2 rounded-2xl border border-border bg-card">
          <Loader2 className="w-4 h-4 animate-spin" />
          Cargando ciclos RUV...
        </div>
      ) : cycles.length === 0 ? (
        <div className="p-8 text-center text-xs text-muted-foreground rounded-2xl border border-dashed border-border">
          No hay ciclos RUV o APNV registrados todavía.
        </div>
      ) : (
        <div className="space-y-2.5">
          {cycles.map((cycle) => (
            <div key={cycle.id} className="p-4 rounded-2xl border border-border bg-card flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div className="space-y-0.5">
                <p className="text-sm font-bold text-foreground flex flex-wrap items-center gap-2">
                  <span>{cycle.record_type}</span>
                  <span className="font-mono">{cycle.ruv_number}</span>
                  {cycle.cycle_code && (
                    <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-muted text-muted-foreground">
                      {cycle.cycle_code}
                    </span>
                  )}
                </p>
                <p className="text-xs text-muted-foreground">
                  Vacunación: {cycle.vaccinated_at || 'Sin fecha'}
                  {cycle.next_cycle_due_at ? ` · Próximo ciclo: ${cycle.next_cycle_due_at}` : ''}
                  {cycle.executing_entity ? ` · ${cycle.executing_entity}` : ''}
                </p>
              </div>
              <Button type="button" variant="outline" size="sm" onClick={() => startEdit(cycle)} className="min-h-[44px] gap-1 text-xs font-bold rounded-xl shrink-0">
                <Edit2 className="w-3.5 h-3.5" />
                Editar
              </Button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
