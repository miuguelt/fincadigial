import { useEffect, useState } from 'react';
import { CheckCircle2, MessageSquareText, Send, ShieldCheck, Stethoscope, User } from 'lucide-react';
import type { TechnicalAssistanceRequest } from '@/entities/campesino';
import { Button } from '@/shared/ui/button';
import { GenericModal } from '@/shared/ui/common/GenericModal';
import { Badge } from '@/shared/ui/badge';
import { getCategoryConfig, PRIORITY_CONFIG } from './assistance.constants';
import { openFloatingChat } from '@/features/chat/model/floatingChat';

interface Props {
  item: TechnicalAssistanceRequest | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (item: TechnicalAssistanceRequest, notes: string, resolved: boolean) => Promise<void>;
}

function CaseSummary({ item }: { item: TechnicalAssistanceRequest }) {
  return (
    <section className="rounded-xl border border-border/60 bg-muted/25 p-4 space-y-2">
      <div className="flex items-center gap-2 text-xs font-bold text-muted-foreground">
        <User className="h-4 w-4 text-primary" aria-hidden />
        <span>Solicitó {item.requester?.fullname || 'un miembro de la finca'}</span>
      </div>
      <p className="text-sm leading-relaxed text-foreground">
        {item.description || 'La solicitud no incluye una descripción.'}
      </p>
    </section>
  );
}

function ResponseEditor({ notes, setNotes }: { notes: string; setNotes: (value: string) => void }) {
  return (
    <section className="space-y-2">
      <label htmlFor="veterinarian-response" className="flex items-center gap-2 text-sm font-black text-foreground">
        <MessageSquareText className="h-4 w-4 text-primary" aria-hidden />
        Orientación para el solicitante
      </label>
      <textarea
        id="veterinarian-response"
        value={notes}
        onChange={(event) => setNotes(event.target.value)}
        placeholder="Explica qué observaste, qué debe hacer ahora y cuándo debería volver a consultar..."
        className="min-h-36 w-full resize-y rounded-xl border border-border/60 bg-background p-4 text-base leading-relaxed outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20"
      />
      <p className="text-xs text-muted-foreground">
        Incluye pasos concretos y señales de alarma. Mínimo 10 caracteres.
      </p>
    </section>
  );
}

function ResolutionChoice({ resolved, setResolved }: { resolved: boolean; setResolved: (value: boolean) => void }) {
  return (
    <fieldset className="space-y-2">
      <legend className="mb-2 text-sm font-black text-foreground">Estado después de responder</legend>
      <label className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition ${resolved ? 'border-emerald-400 bg-emerald-50 dark:bg-emerald-950/25' : 'border-border/50 bg-card'}`}>
        <input type="radio" name="assistance-state" checked={resolved} onChange={() => setResolved(true)} className="mt-1" />
        <span className="min-w-0">
          <span className="flex items-center gap-2 text-sm font-bold text-foreground">
            <CheckCircle2 className="h-4 w-4 text-emerald-600" aria-hidden /> Orientación entregada
          </span>
          <span className="mt-0.5 block text-xs text-muted-foreground">
            La solicitud sale de la bandeja activa y queda como resuelta.
          </span>
        </span>
      </label>
      <label className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition ${!resolved ? 'border-blue-400 bg-blue-50 dark:bg-blue-950/25' : 'border-border/50 bg-card'}`}>
        <input type="radio" name="assistance-state" checked={!resolved} onChange={() => setResolved(false)} className="mt-1" />
        <span className="min-w-0">
          <span className="block text-sm font-bold text-foreground">Requiere seguimiento</span>
          <span className="mt-0.5 block text-xs text-muted-foreground">
            Envía la respuesta y mantiene el caso asignado en atención.
          </span>
        </span>
      </label>
    </fieldset>
  );
}

export function VeterinarianResponseDialog({ item, open, onOpenChange, onSubmit }: Props) {
  const [notes, setNotes] = useState('');
  const [resolved, setResolved] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setNotes(item?.resolution_notes || '');
      setResolved(true);
    }
  }, [item, open]);

  if (!item) return null;

  const category = getCategoryConfig(item.category || 'otro');
  const priority = PRIORITY_CONFIG[item.priority || 'medium'] || PRIORITY_CONFIG.medium;

  const submit = async () => {
    if (notes.trim().length < 10 || saving) return;
    setSaving(true);
    try {
      await onSubmit(item, notes.trim(), resolved);
    } finally {
      setSaving(false);
    }
  };

  return (
    <GenericModal
      isOpen={open}
      onOpenChange={onOpenChange}
      size="3xl"
      themeColor="blue"
      icon={<Stethoscope className="h-4 w-4 text-white" aria-hidden />}
      title={item.title || 'Respuesta veterinaria'}
      subtitle={`Respuesta veterinaria · ${category.label}`}
      description="Responda la solicitud y mantenga una conversación segura con el solicitante."
      headerExtra={
        <Badge className="bg-white/15 text-white border border-white/25 text-xs font-semibold">
          {priority.label}
        </Badge>
      }
      footer={
        <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 px-5 py-3.5 sm:px-6 bg-background">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={saving}
            className="h-10 w-full sm:w-auto px-5 rounded-xl font-semibold"
          >
            Cancelar
          </Button>
          <Button
            type="button"
            disabled={notes.trim().length < 10}
            loading={saving}
            onClick={submit}
            className="h-10 w-full sm:w-auto px-6 rounded-xl font-bold"
          >
            <Send className="mr-2 h-4 w-4" aria-hidden />
            Enviar respuesta y notificar
          </Button>
        </div>
      }
    >
      <div className="grid grid-cols-1 lg:grid-cols-[1.15fr_0.85fr] gap-5 items-start">
        <div className="space-y-4">
          <CaseSummary item={item} />
          <ResponseEditor notes={notes} setNotes={setNotes} />
        </div>

        <div className="space-y-4">
          <ResolutionChoice resolved={resolved} setResolved={setResolved} />
          {item.requester?.id && (
            <section className="rounded-xl border border-primary/20 bg-primary/5 p-4">
              <div className="flex items-start gap-3">
                <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden />
                <div className="min-w-0 flex-1">
                  <h3 className="text-sm font-black text-foreground">Comunicación segura con el solicitante</h3>
                  <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                    Continúe la conversación dentro de Villa Luz. El chat solo permite comunicarse con personas activas de la misma finca.
                  </p>
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    className="mt-3 h-10 w-full sm:w-auto rounded-xl font-bold"
                    onClick={() => openFloatingChat({ id: item.requester!.id, fullname: item.requester!.fullname, role: 'Campesino' })}
                  >
                    <MessageSquareText className="mr-2 h-4 w-4" aria-hidden />
                    Abrir conversación segura
                  </Button>
                </div>
              </div>
            </section>
          )}
        </div>
      </div>
    </GenericModal>
  );
}

export default VeterinarianResponseDialog;
