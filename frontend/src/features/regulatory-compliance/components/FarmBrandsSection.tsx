import React, { useCallback, useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Edit2, Loader2, Plus } from 'lucide-react';
import { regulatoryService } from '@/entities/regulatory';
import type { FarmBrand, FarmBrandInput } from '@/entities/regulatory';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { Label } from '@/shared/ui/label';
import { extractRegulatoryError } from '../lib/complianceHelpers';

const EMPTY_BRAND: FarmBrandInput = {
  brand_name: '',
  registration_number: '',
  municipality: '',
  department: '',
  authority_office: '',
  registered_at: '',
  expires_at: '',
  is_active: true,
};

export const FarmBrandsSection: React.FC = () => {
  const [brands, setBrands] = useState<FarmBrand[]>([]);
  const [form, setForm] = useState<FarmBrandInput>(EMPTY_BRAND);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const loadBrands = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setBrands(await regulatoryService.listBrands());
    } catch (err) {
      setError(extractRegulatoryError(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadBrands();
  }, [loadBrands]);

  const resetForm = () => {
    setEditingId(null);
    setForm(EMPTY_BRAND);
  };

  const startEdit = (brand: FarmBrand) => {
    setEditingId(brand.id);
    setSuccess(null);
    setError(null);
    setForm({
      brand_name: brand.brand_name,
      registration_number: brand.registration_number || '',
      municipality: brand.municipality || '',
      department: brand.department || '',
      authority_office: brand.authority_office || '',
      registered_at: brand.registered_at || '',
      expires_at: brand.expires_at || '',
      is_active: brand.is_active,
    });
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!form.brand_name.trim()) {
      setError('Ingresa el nombre o descripción del hierro municipal.');
      return;
    }
    setSaving(true);
    setError(null);
    setSuccess(null);
    const payload: FarmBrandInput = {
      brand_name: form.brand_name.trim(),
      registration_number: form.registration_number?.trim() || null,
      municipality: form.municipality?.trim() || null,
      department: form.department?.trim() || null,
      authority_office: form.authority_office?.trim() || null,
      registered_at: form.registered_at || null,
      expires_at: form.expires_at || null,
      is_active: form.is_active ?? true,
    };
    try {
      if (editingId) {
        await regulatoryService.updateBrand(editingId, payload);
        setSuccess('Hierro municipal actualizado.');
      } else {
        await regulatoryService.createBrand(payload);
        setSuccess('Hierro municipal registrado.');
      }
      resetForm();
      await loadBrands();
    } catch (err) {
      setError(extractRegulatoryError(err));
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (brand: FarmBrand) => {
    setError(null);
    setSuccess(null);
    try {
      await regulatoryService.updateBrand(brand.id, { is_active: !brand.is_active });
      await loadBrands();
    } catch (err) {
      setError(extractRegulatoryError(err));
    }
  };

  return (
    <div className="space-y-4">
      <form
        onSubmit={handleSubmit}
        className="p-4 sm:p-5 rounded-2xl border border-border/80 bg-card space-y-3"
      >
        <h4 className="text-sm font-bold text-foreground">
          {editingId ? 'Editar hierro municipal' : 'Registrar hierro o marca quemada'}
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
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <div>
            <Label htmlFor="brand-name" className="text-xs font-bold">Nombre / descripción</Label>
            <Input id="brand-name" value={form.brand_name} onChange={(e) => setForm((p) => ({ ...p, brand_name: e.target.value }))} className="min-h-[44px] text-xs" required />
          </div>
          <div>
            <Label htmlFor="brand-reg" className="text-xs font-bold">Número de registro</Label>
            <Input id="brand-reg" value={form.registration_number || ''} onChange={(e) => setForm((p) => ({ ...p, registration_number: e.target.value }))} className="min-h-[44px] text-xs font-mono" />
          </div>
          <div>
            <Label htmlFor="brand-auth" className="text-xs font-bold">Alcaldía / UMATA</Label>
            <Input id="brand-auth" value={form.authority_office || ''} onChange={(e) => setForm((p) => ({ ...p, authority_office: e.target.value }))} className="min-h-[44px] text-xs" />
          </div>
          <div>
            <Label htmlFor="brand-mun" className="text-xs font-bold">Municipio</Label>
            <Input id="brand-mun" value={form.municipality || ''} onChange={(e) => setForm((p) => ({ ...p, municipality: e.target.value }))} className="min-h-[44px] text-xs" />
          </div>
          <div>
            <Label htmlFor="brand-dept" className="text-xs font-bold">Departamento</Label>
            <Input id="brand-dept" value={form.department || ''} onChange={(e) => setForm((p) => ({ ...p, department: e.target.value }))} className="min-h-[44px] text-xs" />
          </div>
          <div>
            <Label htmlFor="brand-date" className="text-xs font-bold">Fecha de registro</Label>
            <Input id="brand-date" type="date" value={form.registered_at || ''} onChange={(e) => setForm((p) => ({ ...p, registered_at: e.target.value }))} className="min-h-[44px] text-xs" />
          </div>
        </div>
        <div className="flex flex-wrap justify-end gap-2">
          {editingId && (
            <Button type="button" variant="outline" onClick={resetForm} className="min-h-[44px] text-xs font-bold rounded-xl">
              Cancelar
            </Button>
          )}
          <Button type="submit" disabled={saving} className="min-h-[44px] gap-1.5 text-xs font-bold rounded-xl">
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
            {editingId ? 'Guardar cambios' : 'Registrar hierro'}
          </Button>
        </div>
      </form>

      {loading ? (
        <div className="p-8 text-center text-xs text-muted-foreground flex items-center justify-center gap-2 rounded-2xl border border-border bg-card">
          <Loader2 className="w-4 h-4 animate-spin" />
          Cargando hierros municipales...
        </div>
      ) : brands.length === 0 ? (
        <div className="p-8 text-center text-xs text-muted-foreground rounded-2xl border border-dashed border-border">
          No hay hierros municipales registrados para este predio.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {brands.map((brand) => (
            <div key={brand.id} className="p-4 rounded-2xl border border-border bg-card space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-sm font-bold text-foreground">{brand.brand_name}</p>
                  <p className="text-xs text-muted-foreground font-mono">
                    {brand.registration_number || 'Sin número de registro'}
                  </p>
                </div>
                <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full border ${brand.is_active ? 'bg-emerald-50 text-emerald-800 border-emerald-300 dark:bg-emerald-950/40 dark:text-emerald-200' : 'bg-muted text-muted-foreground border-border'}`}>
                  {brand.is_active ? 'Activo' : 'Inactivo'}
                </span>
              </div>
              <p className="text-xs text-muted-foreground">
                {[brand.authority_office, brand.municipality, brand.department].filter(Boolean).join(' · ') || 'Sin autoridad registrada'}
              </p>
              <div className="flex gap-2 pt-1">
                <Button type="button" variant="outline" size="sm" onClick={() => startEdit(brand)} className="min-h-[44px] gap-1 text-xs font-bold rounded-xl">
                  <Edit2 className="w-3.5 h-3.5" />
                  Editar
                </Button>
                <Button type="button" variant="ghost" size="sm" onClick={() => void toggleActive(brand)} className="min-h-[44px] text-xs font-bold rounded-xl">
                  {brand.is_active ? 'Desactivar' : 'Activar'}
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
