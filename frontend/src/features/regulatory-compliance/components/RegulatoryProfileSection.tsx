import React, { useCallback, useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Loader2, Save } from 'lucide-react';
import { regulatoryService } from '@/entities/regulatory';
import type { FarmRegulatoryProfileInput, RsppStatus } from '@/entities/regulatory';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { Label } from '@/shared/ui/label';
import {
  extractRegulatoryError,
  RSPP_STATUS_LABELS,
  validateDaneCode,
  validateRsppCode,
} from '../lib/complianceHelpers';

const EMPTY_FORM: FarmRegulatoryProfileInput = {
  rspp_code: '',
  rspp_status: 'ACTIVO',
  rspp_issued_at: '',
  rspp_expires_at: '',
  ica_office: '',
  municipality_dane_code: '',
  holder_name: '',
  holder_document_type: 'CC',
  holder_document_number: '',
};

const DOC_TYPES = [
  ['CC', 'Cédula de ciudadanía (CC)'],
  ['NIT', 'NIT'],
  ['CE', 'Cédula de extranjería (CE)'],
  ['TI', 'Tarjeta de identidad (TI)'],
] as const;

export const RegulatoryProfileSection: React.FC = () => {
  const [form, setForm] = useState<FarmRegulatoryProfileInput>(EMPTY_FORM);
  const [fincaName, setFincaName] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const loadProfile = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await regulatoryService.getProfile();
      if (data) {
        setFincaName(data.finca_name || null);
        setForm({
          rspp_code: data.rspp_code || '',
          rspp_status: (data.rspp_status as RsppStatus) || 'ACTIVO',
          rspp_issued_at: data.rspp_issued_at || '',
          rspp_expires_at: data.rspp_expires_at || '',
          ica_office: data.ica_office || '',
          municipality_dane_code: data.municipality_dane_code || '',
          holder_name: data.holder_name || '',
          holder_document_type: data.holder_document_type || 'CC',
          holder_document_number: data.holder_document_number || '',
        });
      }
    } catch (err) {
      setError(extractRegulatoryError(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadProfile();
  }, [loadProfile]);

  const setField = (key: keyof FarmRegulatoryProfileInput, value: string) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setSuccess(null);
    const validationErr =
      validateRsppCode(form.rspp_code) ||
      validateDaneCode(form.municipality_dane_code || '');
    if (validationErr) {
      setError(validationErr);
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const saved = await regulatoryService.upsertProfile({
        ...form,
        rspp_code: form.rspp_code.trim(),
        rspp_issued_at: form.rspp_issued_at || null,
        rspp_expires_at: form.rspp_expires_at || null,
        ica_office: form.ica_office?.trim() || null,
        municipality_dane_code: form.municipality_dane_code?.trim() || null,
        holder_name: form.holder_name?.trim() || null,
        holder_document_type: form.holder_document_type?.trim() || null,
        holder_document_number: form.holder_document_number?.trim() || null,
      });
      setFincaName(saved.finca_name || fincaName);
      setSuccess('Perfil regulatorio RSPP guardado correctamente.');
    } catch (err) {
      setError(extractRegulatoryError(err));
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center p-10 rounded-2xl border border-border bg-card text-xs font-semibold text-muted-foreground gap-2">
        <Loader2 className="w-4 h-4 animate-spin" />
        Cargando perfil RSPP del predio...
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="p-5 rounded-2xl border border-border/80 bg-card space-y-4">
      <div className="space-y-0.5">
        <h4 className="text-sm font-bold text-foreground">Perfil sanitario del predio (RSPP)</h4>
        <p className="text-xs text-muted-foreground">
          {fincaName ? `Predio activo: ${fincaName}. ` : ''}
          El código RSPP de 12 dígitos se sincroniza con el registro ICA de la finca.
        </p>
      </div>

      {error && (
        <div role="alert" className="p-3 rounded-xl border border-rose-300 bg-rose-50 dark:bg-rose-950/30 text-xs text-rose-800 dark:text-rose-200 flex items-start gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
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
        <div className="space-y-1">
          <Label htmlFor="rspp-code" className="text-xs font-bold">Código RSPP (12 dígitos)</Label>
          <Input id="rspp-code" inputMode="numeric" maxLength={12} value={form.rspp_code} onChange={(e) => setField('rspp_code', e.target.value.replace(/[^\d]/g, ''))} placeholder="12 dígitos numéricos" className="min-h-[44px] font-mono text-xs" required />
        </div>
        <div className="space-y-1">
          <Label htmlFor="rspp-status" className="text-xs font-bold">Estado RSPP</Label>
          <select id="rspp-status" value={form.rspp_status || 'ACTIVO'} onChange={(e) => setField('rspp_status', e.target.value)} className="w-full min-h-[44px] rounded-md border border-input bg-background px-3 text-xs font-semibold">
            {Object.entries(RSPP_STATUS_LABELS).map(([key, label]) => (
              <option key={key} value={key}>{label}</option>
            ))}
          </select>
        </div>
        <div className="space-y-1">
          <Label htmlFor="rspp-dane" className="text-xs font-bold">Código DANE municipio (5 dígitos)</Label>
          <Input id="rspp-dane" inputMode="numeric" maxLength={5} value={form.municipality_dane_code || ''} onChange={(e) => setField('municipality_dane_code', e.target.value.replace(/[^\d]/g, ''))} placeholder="5 dígitos (opcional)" className="min-h-[44px] font-mono text-xs" />
        </div>
        <div className="space-y-1">
          <Label htmlFor="rspp-issued" className="text-xs font-bold">Fecha de expedición</Label>
          <Input id="rspp-issued" type="date" value={form.rspp_issued_at || ''} onChange={(e) => setField('rspp_issued_at', e.target.value)} className="min-h-[44px] text-xs" />
        </div>
        <div className="space-y-1">
          <Label htmlFor="rspp-expires" className="text-xs font-bold">Fecha de vencimiento</Label>
          <Input id="rspp-expires" type="date" value={form.rspp_expires_at || ''} onChange={(e) => setField('rspp_expires_at', e.target.value)} className="min-h-[44px] text-xs" />
        </div>
        <div className="space-y-1">
          <Label htmlFor="rspp-office" className="text-xs font-bold">Oficina local ICA</Label>
          <Input id="rspp-office" value={form.ica_office || ''} onChange={(e) => setField('ica_office', e.target.value)} placeholder="Nombre de la oficina ICA" className="min-h-[44px] text-xs" />
        </div>
        <div className="space-y-1">
          <Label htmlFor="rspp-holder-name" className="text-xs font-bold">Titular del predio</Label>
          <Input id="rspp-holder-name" value={form.holder_name || ''} onChange={(e) => setField('holder_name', e.target.value)} placeholder="Nombre o razón social" className="min-h-[44px] text-xs" />
        </div>
        <div className="space-y-1">
          <Label htmlFor="rspp-holder-doc-type" className="text-xs font-bold">Tipo de documento</Label>
          <select id="rspp-holder-doc-type" value={form.holder_document_type || 'CC'} onChange={(e) => setField('holder_document_type', e.target.value)} className="w-full min-h-[44px] rounded-md border border-input bg-background px-3 text-xs font-semibold">
            {DOC_TYPES.map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>
        </div>
        <div className="space-y-1">
          <Label htmlFor="rspp-holder-doc" className="text-xs font-bold">Número de documento</Label>
          <Input id="rspp-holder-doc" value={form.holder_document_number || ''} onChange={(e) => setField('holder_document_number', e.target.value)} placeholder="Número sin espacios" className="min-h-[44px] text-xs" />
        </div>
      </div>

      <div className="flex justify-end">
        <Button type="submit" disabled={saving} className="min-h-[44px] gap-2 text-xs font-bold rounded-xl">
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          Guardar perfil RSPP
        </Button>
      </div>
    </form>
  );
};
