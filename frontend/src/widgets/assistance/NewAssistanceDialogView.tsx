import type { Dispatch, RefObject, SetStateAction } from 'react';
import { AudioLines, BellRing, Camera, ChevronLeft, LifeBuoy, Mic, Send, Square } from 'lucide-react';
import { GenericModal } from '@/shared/ui/common/GenericModal';
import { Button } from '@/shared/ui/button';
import { Badge } from '@/shared/ui/badge';
import { CATEGORIES, PRIORITY_OPTIONS } from './assistance.constants';

type FormData = {
  title: string;
  category: string;
  description: string;
  priority: string;
  photo: File | null;
  photoPreview: string | null;
  audio: File | null;
};

interface NewAssistanceDialogViewProps {
  open: boolean;
  step: number;
  setStep: Dispatch<SetStateAction<number>>;
  form: FormData;
  setForm: Dispatch<SetStateAction<FormData>>;
  saving: boolean;
  recording: boolean;
  audioPreview: string | null;
  mediaError: string | null;
  fileRef: RefObject<HTMLInputElement>;
  audioFileRef: RefObject<HTMLInputElement>;
  recipientCount: number;
  handleClose: (open: boolean) => void;
  pickCategory: (value: string) => void;
  handlePhoto: (event: import('react').ChangeEvent<HTMLInputElement>) => void;
  handleAudioFile: (event: import('react').ChangeEvent<HTMLInputElement>) => void;
  removePhoto: () => void;
  removeAudio: () => void;
  stopRecording: () => void;
  startRecording: () => Promise<void>;
  handleSubmit: () => Promise<void>;
  isStep2Valid: boolean;
}

const STEP_META: Record<number, { title: string; subtitle: string }> = {
  1: {
    title: '¿Qué tipo de problema tienes en la finca?',
    subtitle: 'Selecciona la categoría principal para notificar al veterinario o agrónomo adecuado.',
  },
  2: {
    title: 'Cuéntanos qué está pasando',
    subtitle: 'Describe los síntomas, animales afectados, lote o potrero con tus palabras.',
  },
  3: {
    title: '¿Qué tan urgente es la atención?',
    subtitle: 'Indica la prioridad para que el equipo veterinario organice su ruta de respuesta.',
  },
};

export function NewAssistanceDialogView({
  open, step, setStep, form, setForm, saving, recording, audioPreview, mediaError,
  fileRef, audioFileRef, recipientCount, handleClose, pickCategory, handlePhoto, handleAudioFile,
  removePhoto, removeAudio, stopRecording, startRecording, handleSubmit, isStep2Valid,
}: NewAssistanceDialogViewProps) {
  const meta = STEP_META[step] || STEP_META[1];

  return (
    <GenericModal
      isOpen={open}
      onOpenChange={handleClose}
      size="2xl"
      themeColor="emerald"
      icon={<LifeBuoy className="w-4 h-4 text-white" />}
      title={meta.title}
      subtitle={meta.subtitle}
      description="Asistente guiado para solicitar asistencia técnica en la finca"
      headerExtra={
        <Badge className="bg-white/15 text-white border border-white/25 text-xs font-bold">
          Paso {step} de 3
        </Badge>
      }
      footer={
        <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-2 px-5 py-3.5 sm:px-6 bg-background">
          {step === 1 && (
            <Button
              type="button"
              variant="outline"
              onClick={() => handleClose(false)}
              className="h-10 w-full sm:w-auto sm:ml-auto rounded-xl font-semibold px-5"
            >
              Cancelar
            </Button>
          )}

          {step === 2 && (
            <>
              <div className="flex items-center justify-between sm:justify-start gap-3">
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => setStep(1)}
                  className="h-10 rounded-xl font-bold px-3 text-muted-foreground hover:text-foreground"
                >
                  <ChevronLeft className="w-4 h-4 mr-1" /> Cambiar categoría
                </Button>
                <span className="text-xs text-muted-foreground">
                  {form.description.trim().length < 10
                    ? `Faltan ${10 - form.description.trim().length} caracteres`
                    : 'Descripción lista'}
                </span>
              </div>
              <Button
                type="button"
                onClick={() => setStep(3)}
                disabled={!isStep2Valid}
                className="h-10 w-full sm:w-auto rounded-xl font-bold px-6"
              >
                Siguiente paso
              </Button>
            </>
          )}

          {step === 3 && (
            <>
              <Button
                type="button"
                variant="ghost"
                onClick={() => setStep(2)}
                className="h-10 w-full sm:w-auto rounded-xl font-bold px-4 text-muted-foreground hover:text-foreground"
              >
                <ChevronLeft className="w-4 h-4 mr-1" /> Modificar descripción
              </Button>
              <Button
                type="button"
                onClick={handleSubmit}
                loading={saving}
                className="h-10 w-full sm:w-auto rounded-xl font-bold px-6 shadow-sm"
              >
                <Send className="w-4 h-4 mr-2" />
                Enviar solicitud
              </Button>
            </>
          )}
        </div>
      }
    >
      {step === 1 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {CATEGORIES.map((cat) => {
            const Icon = cat.icon;
            return (
              <button
                key={cat.value}
                type="button"
                onClick={() => pickCategory(cat.value)}
                className="flex items-center gap-3 p-3.5 sm:p-4 rounded-xl border-2 border-border/60 hover:border-primary/60 transition-all text-left bg-card hover:bg-muted/30 shadow-xs hover:shadow-md group"
              >
                <div className={`w-11 h-11 rounded-xl ${cat.bg} border ${cat.border} flex items-center justify-center shrink-0 shadow-xs transition-transform group-hover:scale-105`}>
                  <Icon className={`w-5 h-5 ${cat.color}`} />
                </div>
                <div className="min-w-0 flex-1">
                  <span className="font-bold text-sm text-foreground block">{cat.label}</span>
                  <span className="text-xs text-muted-foreground block fit-clamp">Solicitar asistencia</span>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {step === 2 && (
        <div className="space-y-4">
          <textarea
            value={form.description}
            onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))}
            placeholder="Ej: Tengo 2 novillas con decaimiento y diarrea desde ayer en el potrero 4. No han querido comer sal..."
            className="w-full min-h-[140px] p-3.5 sm:p-4 rounded-xl border border-border/70 bg-card text-foreground text-sm placeholder:text-muted-foreground/60 resize-none focus:outline-none focus:ring-2 focus:ring-primary/40 focus:border-primary shadow-xs"
            style={{ fontSize: '16px' }}
            aria-label="Descripción del problema"
          />

          <div className="space-y-2.5">
            <p className="text-xs font-semibold text-foreground">
              Evidencia multimedia (opcional, muy recomendada):
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                capture="environment"
                onChange={handlePhoto}
                className="hidden"
                id="photo-input"
              />
              <input
                ref={audioFileRef}
                type="file"
                accept="audio/*"
                capture
                className="hidden"
                id="audio-input"
                onChange={handleAudioFile}
              />
              <Button
                type="button"
                variant="outline"
                className="min-h-11 rounded-xl font-bold"
                onClick={() => fileRef.current?.click()}
              >
                <Camera className="h-4 w-4 mr-2" aria-hidden />
                {form.photo ? 'Cambiar foto' : 'Tomar foto'}
              </Button>
              <Button
                type="button"
                variant={recording ? 'destructive' : 'outline'}
                className="min-h-11 rounded-xl font-bold"
                onClick={recording ? stopRecording : startRecording}
              >
                {recording ? <Square className="h-4 w-4 mr-2" aria-hidden /> : <Mic className="h-4 w-4 mr-2" aria-hidden />}
                {recording ? 'Detener grabación' : 'Grabar audio'}
              </Button>
            </div>

            {form.photoPreview && (
              <div className="flex min-w-0 items-center gap-3 rounded-xl border border-border/70 p-2.5 bg-muted/20">
                <img src={form.photoPreview} alt="Vista previa" className="h-14 w-14 shrink-0 rounded-lg object-cover border" />
                <span className="min-w-0 flex-1 fit-clamp text-xs text-muted-foreground">{form.photo?.name}</span>
                <button type="button" onClick={removePhoto} className="min-h-9 shrink-0 rounded-lg px-3 text-xs font-bold text-destructive hover:bg-destructive/10">
                  Quitar
                </button>
              </div>
            )}

            {form.audio && audioPreview && (
              <div className="w-full min-w-0 rounded-xl border border-border/70 p-3 bg-muted/20 space-y-2">
                <div className="flex items-center justify-between gap-2 text-xs font-bold text-foreground">
                  <span className="inline-flex items-center gap-1.5 fit-clamp">
                    <AudioLines className="h-4 w-4 text-primary" /> {form.audio.name}
                  </span>
                  <button type="button" onClick={removeAudio} className="text-destructive hover:underline">
                    Quitar
                  </button>
                </div>
                <audio controls src={audioPreview} className="h-10 w-full" aria-label="Audio grabado" />
              </div>
            )}
          </div>

          {mediaError && <p role="alert" className="text-xs font-bold text-destructive">{mediaError}</p>}
        </div>
      )}

      {step === 3 && (
        <div className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {PRIORITY_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setForm((prev) => ({ ...prev, priority: opt.value }))}
                className={`flex items-start gap-3 p-3.5 rounded-xl border-2 transition-all text-left shadow-xs ${
                  form.priority === opt.value
                    ? 'border-primary bg-primary/5 ring-1 ring-primary/30'
                    : 'border-border/60 hover:border-primary/40 bg-card'
                }`}
              >
                <span className="text-xl shrink-0 mt-0.5">{opt.icon}</span>
                <div className="min-w-0 flex-1">
                  <span className="font-bold text-sm text-foreground block">{opt.label}</span>
                  <span className="text-xs text-muted-foreground block mt-0.5 leading-relaxed">{opt.desc}</span>
                </div>
              </button>
            ))}
          </div>

          <div className="flex items-start gap-2.5 rounded-xl border border-emerald-200 dark:border-emerald-800/60 bg-emerald-50 dark:bg-emerald-950/25 p-3 text-xs text-emerald-950 dark:text-emerald-200">
            <BellRing className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden />
            <span className="leading-relaxed">
              {recipientCount > 0
                ? `Al enviar la solicitud, notificaremos a ${recipientCount} veterinario${recipientCount === 1 ? '' : 's'} vinculado${recipientCount === 1 ? '' : 's'} a tu finca.`
                : 'Tu solicitud quedará guardada en la bandeja para cuando un profesional la revise.'}
            </span>
          </div>
        </div>
      )}
    </GenericModal>
  );
}
