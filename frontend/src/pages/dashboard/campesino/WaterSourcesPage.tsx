import React, { useState, useEffect, useCallback } from 'react';
import { motion } from 'framer-motion';
import { GenericModal } from '@/shared/ui/common/GenericModal';
import { campesinoServices, WaterSource } from '@/entities/campesino';
import { Button } from '@/shared/ui/button';
import { Plus, X, Loader2, RefreshCw, Search, Droplets } from 'lucide-react';
import { useToast } from '@/app/providers/ToastContext';
import { CampesinoViewShell } from '@/widgets/layout/CampesinoViewShell';
import { ConfirmDialog } from '@/shared/ui/common/ConfirmDialog';

const SOURCE_TYPES = [
  { value: 'stream',       label: 'Quebrada/Río', color: 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300', border: 'border-blue-300 dark:border-blue-700' },
  { value: 'well',         label: 'Pozo',         color: 'bg-stone-100 text-stone-800 dark:bg-stone-900/30 dark:text-stone-300', border: 'border-stone-300 dark:border-stone-600' },
  { value: 'reservoir',    label: 'Reservorio',   color: 'bg-cyan-100 text-cyan-800 dark:bg-cyan-900/30 dark:text-cyan-300',   border: 'border-cyan-300 dark:border-cyan-700' },
  { value: 'rainwater',    label: 'Agua Lluvia',  color: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-900/30 dark:text-indigo-300', border: 'border-indigo-300 dark:border-indigo-700' },
  { value: 'public_supply',label: 'Acueducto',   color: 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300', border: 'border-green-300 dark:border-green-700' },
  { value: 'other',        label: 'Otro',         color: 'bg-gray-100 text-gray-800 dark:bg-gray-900/30 dark:text-gray-300',   border: 'border-gray-300 dark:border-gray-700' },
];

const RELIABILITY_CFG: Record<string, { label: string; color: string }> = {
  high:     { label: 'Alta', color: 'text-green-600 dark:text-green-400' },
  medium:   { label: 'Media', color: 'text-amber-600 dark:text-amber-400' },
  low:      { label: 'Baja', color: 'text-red-600 dark:text-red-400' },
  seasonal: { label: 'Estacional', color: 'text-blue-600 dark:text-blue-400' },
};

function getSourceCfg(type: string) {
  return SOURCE_TYPES.find(t => t.value === type) ?? SOURCE_TYPES[5];
}

interface FormData {
  name: string; source_type: string; capacity_liters: string;
  is_potable: boolean; reliability: string; notes: string;
}

const INITIAL_FORM: FormData = {
  name: '', source_type: 'other', capacity_liters: '',
  is_potable: false, reliability: '', notes: '',
};

const WaterSourcesPage: React.FC = () => {
  const { showToast } = useToast();
  const [sources, setSources] = useState<WaterSource[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState<FormData>(INITIAL_FORM);
  const [saving, setSaving] = useState(false);
  const [editId, setEditId] = useState<number | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await campesinoServices.waterSources.getAll({ limit: 100 });
      setSources(Array.isArray(data) ? data : (data as any)?.data ?? []);
    } catch { showToast('Error cargando fuentes de agua', 'error'); }
    finally { setLoading(false); }
  }, [showToast]);

  useEffect(() => { load(); }, [load]);

  const openNew = () => { setForm(INITIAL_FORM); setEditId(null); setShowForm(true); };
  const openEdit = (s: WaterSource) => {
    setForm({
      name: s.name || '', source_type: (s as any).source_type || 'other',
      capacity_liters: String((s as any).capacity_liters || ''),
      is_potable: (s as any).is_potable || false,
      reliability: (s as any).reliability || '', notes: (s as any).notes || '',
    });
    setEditId((s as any).id ?? null); setShowForm(true);
  };

  const handleSave = async () => {
    if (!form.name) { showToast('Ingresa el nombre de la fuente', 'error'); return; }
    setSaving(true);
    try {
      const payload: any = { ...form, capacity_liters: form.capacity_liters ? parseFloat(form.capacity_liters) : undefined };
      if (editId) { await campesinoServices.waterSources.update(editId, payload); showToast('Fuente actualizada ✅', 'success'); }
      else { await campesinoServices.waterSources.create(payload); showToast('Fuente registrada ✅', 'success'); }
      setShowForm(false); load();
    } catch { showToast('Error guardando', 'error'); }
    finally { setSaving(false); }
  };

  const [deleteSource, setDeleteSource] = useState<WaterSource | null>(null);
  const [deleting, setDeleting] = useState(false);

  const confirmDelete = async () => {
    if (!deleteSource?.id) return;
    setDeleting(true);
    try {
      await campesinoServices.waterSources.delete(deleteSource.id);
      showToast('Fuente eliminada', 'success');
      setDeleteSource(null);
      load();
    } catch {
      showToast('Error al eliminar la fuente de agua', 'error');
    } finally {
      setDeleting(false);
    }
  };

  const filtered = sources.filter(s => !search || s.name?.toLowerCase().includes(search.toLowerCase()));

  return (
    <CampesinoViewShell
      title="Fuentes de agua"
      description={`${sources.length} fuente${sources.length !== 1 ? 's' : ''} registrada${sources.length !== 1 ? 's' : ''}`}
      icon={<Droplets className="h-5 w-5 text-white" aria-hidden="true" />}
      actions={(
        <Button onClick={openNew} className="h-11 w-full gap-1.5 rounded-xl font-bold sm:w-auto">
          <Plus className="h-4 w-4" /> Nueva
        </Button>
      )}
    >

        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <input type="text" placeholder="Buscar fuente..." value={search}
            onChange={e => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-3 rounded-xl border border-border bg-card text-sm focus:outline-none focus:ring-2 focus:ring-cyan-500/30"
          />
        </div>

        {loading ? (
          <div className="space-y-3">{[1,2,3].map(i => <div key={i} className="h-28 rounded-lg bg-muted animate-pulse" />)}</div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-16 space-y-3">
            <span className="text-5xl">💧</span>
            <p className="text-muted-foreground font-medium">No hay fuentes de agua registradas</p>
            <Button onClick={openNew} variant="outline" className="border-cyan-400 text-cyan-700 dark:text-cyan-300">
              <Plus className="w-4 h-4 mr-2" /> Agregar fuente
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3">
            {filtered.map((source, i) => {
              const s = source as any;
              const cfg = getSourceCfg(s.source_type);
              const relCfg = s.reliability ? RELIABILITY_CFG[s.reliability] : null;
              const capacityPct = s.capacity_liters ? Math.min(100, Math.round((s.current_level_liters ?? s.capacity_liters) / s.capacity_liters * 100)) : null;

              return (
                <motion.div key={s.id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}
                  className={`rounded-lg border-2 ${cfg.border} ${cfg.color} p-4 cursor-pointer hover:shadow-md transition-all`}
                  onClick={() => openEdit(source)}
                >
                  <div className="flex items-start gap-4">
                    <div className="w-14 h-14 rounded-xl bg-white/60 dark:bg-white/10 flex items-center justify-center text-primary shrink-0 shadow-sm">
                      <Droplets className="w-6 h-6" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h3 className="font-bold text-base text-foreground">{s.name}</h3>
                          <p className="text-xs opacity-75 mt-0.5">{cfg.label}</p>
                        </div>
                        <div className="flex flex-col items-end gap-1">
                          <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${s.is_potable ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300' : 'bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400'}`}>
                            {s.is_potable ? 'Potable' : 'No potable'}
                          </span>
                          {relCfg && <span className={`text-xs font-semibold ${relCfg.color}`}>Confiabilidad: {relCfg.label}</span>}
                          </div>

                      {s.capacity_liters && (
                        <div className="mt-2.5">
                          <div className="flex items-center justify-between text-xs mb-1">
                            <span className="flex items-center gap-1 opacity-75"><Droplets className="w-3 h-3" /> Capacidad</span>
                            <span className="font-bold">{Number(s.capacity_liters).toLocaleString('es-CO')} L</span>
                          </div>
                          {capacityPct !== null && (
                            <div className="h-2 bg-white/40 dark:bg-black/20 rounded-full overflow-hidden">
                              <div className="h-full bg-cyan-500 dark:bg-cyan-400 rounded-full transition-all" style={{ width: `${capacityPct}%` }} />
                            </div>
                          )}
                        </div>
                      )}
                      {s.notes && <p className="text-xs opacity-70 mt-2">{s.notes}</p>}
                    </div>
                    </div>
                    <button
                      type="button"
                      onClick={e => { e.stopPropagation(); setDeleteSource(s); }}
                      aria-label={`Eliminar fuente ${s.name}`}
                      title={`Eliminar fuente ${s.name}`}
                      className="flex items-center justify-center min-h-[42px] min-w-[42px] p-2 rounded-xl hover:bg-rose-500/10 text-muted-foreground hover:text-rose-600 dark:hover:text-rose-400 transition-colors shrink-0"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </motion.div>
              );
            })}
          </div>
        )}
        {!loading && <button onClick={load} className="w-full flex items-center justify-center gap-2 py-3 text-sm text-muted-foreground hover:text-foreground transition-colors"><RefreshCw className="w-4 h-4" /> Actualizar</button>}
      {/* Modal */}
      <GenericModal
        isOpen={showForm}
        onOpenChange={(val) => !val && setShowForm(false)}
        title={editId ? 'Editar Fuente de Agua' : 'Nueva Fuente de Agua'}
        subtitle="Registra la ubicación, capacidad y calidad de la fuente hídrica"
        size="2xl"
        themeColor="cyan"
        enableBackdropBlur
        footer={
          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 px-5 sm:px-6 py-3.5">
            <Button type="button" variant="outline" onClick={() => setShowForm(false)} disabled={saving}>
              Cancelar
            </Button>
            <Button type="button" onClick={handleSave} disabled={saving} className="bg-cyan-600 hover:bg-cyan-700 text-white rounded-xl font-bold">
              {saving ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Guardando...</> : 'Guardar Fuente'}
            </Button>
          </div>
        }
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-foreground mb-1.5">Nombre *</label>
            <input type="text" placeholder="Ej: Quebrada La Honda, Pozo Norte"
              value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
              className="w-full px-4 py-2.5 rounded-xl border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-cyan-500/30"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-foreground mb-1.5">Capacidad estimada (litros)</label>
            <input type="number" min="0" step="100" placeholder="0"
              value={form.capacity_liters} onChange={e => setForm(f => ({ ...f, capacity_liters: e.target.value }))}
              className="w-full px-4 py-2.5 rounded-xl border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-cyan-500/30"
            />
          </div>

          <div className="sm:col-span-2">
            <p className="text-sm font-medium text-foreground mb-2">Tipo de fuente</p>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
              {SOURCE_TYPES.map(t => (
                <button key={t.value} type="button" onClick={() => setForm(f => ({ ...f, source_type: t.value }))}
                  className={`flex flex-col items-center gap-1.5 p-2.5 rounded-xl border-2 text-xs font-semibold transition-all ${form.source_type === t.value ? `${t.border} ${t.color}` : 'border-border bg-background text-muted-foreground'}`}
                >
                  <Droplets className="w-5 h-5" />
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-end">
            <button type="button" onClick={() => setForm(f => ({ ...f, is_potable: !f.is_potable }))}
              className={`w-full flex items-center justify-between px-4 py-3 rounded-xl border-2 transition-all ${form.is_potable ? 'border-green-400 bg-green-50 dark:bg-green-950/30 text-green-800 dark:text-green-300' : 'border-border bg-background text-muted-foreground'}`}
            >
              <span className="font-medium text-sm">¿El agua es potable?</span>
              <span className="text-sm font-bold">{form.is_potable ? 'Sí' : 'No'}</span>
            </button>
          </div>

          <div>
            <label className="block text-sm font-medium text-foreground mb-2">Confiabilidad</label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {[
                { value: 'high', label: 'Alta', emoji: '🟢' },
                { value: 'medium', label: 'Media', emoji: '🟡' },
                { value: 'low', label: 'Baja', emoji: '🔴' },
                { value: 'seasonal', label: 'Estacional', emoji: '🔵' },
              ].map(r => (
                <button key={r.value} type="button" onClick={() => setForm(f => ({ ...f, reliability: r.value }))}
                  className={`flex flex-col items-center gap-1 p-2 rounded-xl border-2 text-xs font-semibold transition-all ${form.reliability === r.value ? 'border-cyan-400 bg-cyan-50 dark:bg-cyan-950/30 text-cyan-800 dark:text-cyan-300' : 'border-border bg-background text-muted-foreground'}`}
                >
                  <span>{r.emoji}</span>{r.label}
                </button>
              ))}
            </div>
          </div>

          <div className="sm:col-span-2">
            <label className="block text-sm font-medium text-foreground mb-1.5">Observaciones</label>
            <textarea rows={2} placeholder="Notas sobre acceso, estado, uso..."
              value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))}
              className="w-full px-4 py-2.5 rounded-xl border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-cyan-500/30 resize-none"
            />
          </div>
        </div>
      </GenericModal>
      <ConfirmDialog
        open={!!deleteSource}
        onOpenChange={(open) => !open && setDeleteSource(null)}
        title="¿Eliminar fuente de agua?"
        description={`¿Estás seguro de que deseas eliminar la fuente "${deleteSource?.name || ''}"? Esta acción no se puede deshacer.`}
        confirmLabel="Eliminar fuente"
        cancelLabel="Cancelar"
        confirmVariant="destructive"
        onConfirm={confirmDelete}
        confirmDisabled={deleting}
      />
    </CampesinoViewShell>
  );
};

export default WaterSourcesPage;
