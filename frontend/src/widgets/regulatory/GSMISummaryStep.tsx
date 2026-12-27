import React from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Copy,
  Download,
  Loader2,
  Save,
} from 'lucide-react';
import { Button } from '@/shared/ui/button';
import type { GSMIAnimalCategories, GSMIDraftSaveResult } from './gsmI.types';

interface GSMISummaryStepProps {
  selectedAnimals: any[];
  totalSelectedWeight: number;
  categories: GSMIAnimalCategories;
  savingDraft: boolean;
  draftError: string | null;
  draftResult: GSMIDraftSaveResult | null;
  onSaveDraft: () => void;
  onCopy: () => void;
  onGeneratePdf: () => void;
  onBack: () => void;
}

export const GSMISummaryStep: React.FC<GSMISummaryStepProps> = ({
  selectedAnimals,
  totalSelectedWeight,
  categories,
  savingDraft,
  draftError,
  draftResult,
  onSaveDraft,
  onCopy,
  onGeneratePdf,
  onBack,
}) => (
  <div className="space-y-4">
    <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/30 border-2 border-emerald-300 dark:border-emerald-700 space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-emerald-200 dark:border-emerald-800/80 pb-2">
        <div>
          <span className="text-xs font-black uppercase text-emerald-900 dark:text-emerald-300">
            Resumen del lote para GSMI
          </span>
          <h3 className="text-xl font-black text-foreground">
            {selectedAnimals.length} cabeza(s) de ganado
          </h3>
        </div>
        <div className="sm:text-right">
          <span className="text-xs font-bold text-muted-foreground">
            Peso total registrado
          </span>
          <p className="text-lg font-black text-emerald-700 dark:text-emerald-400">
            {totalSelectedWeight.toLocaleString('es-CO')} kg
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
        {Object.entries(categories).map(([category, data]) => {
          if (data.count === 0) return null;
          return (
            <div
              key={category}
              className="p-2 rounded-xl bg-card border border-border/70 text-xs space-y-0.5"
            >
              <span className="text-[11px] font-bold text-muted-foreground block break-words">
                {category}
              </span>
              <p className="text-sm font-black text-foreground">
                {data.count}{' '}
                <small className="text-[11px] font-normal">
                  ({data.weightSum.toLocaleString('es-CO')} kg)
                </small>
              </p>
            </div>
          );
        })}
      </div>
    </div>

    <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-300/80 dark:border-amber-800 text-xs text-amber-900 dark:text-amber-200">
      Guardar un borrador registra la intención de movilización en{' '}
      <strong>Movimientos</strong> con estado <strong>BORRADOR</strong>, sin
      marcar los animales como vendidos ni sustituir la GSMI oficial de SINIGAN
      V6.
    </div>

    {draftError && (
      <div
        role="alert"
        className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-300 dark:border-rose-800 text-xs text-rose-800 dark:text-rose-200 flex items-start gap-2"
      >
        <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
        <span>{draftError}</span>
      </div>
    )}

    {draftResult && (
      <div
        role="status"
        className={`p-3 rounded-xl border text-xs space-y-1.5 ${
          draftResult.failures.length > 0
            ? 'bg-amber-50 dark:bg-amber-950/30 border-amber-300 dark:border-amber-800 text-amber-900 dark:text-amber-200'
            : 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-300 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200'
        }`}
      >
        <p className="font-bold flex items-center gap-1.5">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          Se guardaron {draftResult.savedCount} borrador(es) en Movimientos
          {draftResult.savedIds.length > 0
            ? ` (ID: ${draftResult.savedIds.join(', ')})`
            : ''}
          .
        </p>
        {draftResult.failures.length > 0 && (
          <ul className="list-disc pl-5 space-y-0.5 text-[11px]">
            {draftResult.failures.map((item) => (
              <li key={`${item.label}-${item.reason}`}>
                <strong>{item.label}:</strong> {item.reason}
              </li>
            ))}
          </ul>
        )}
      </div>
    )}

    <Button
      type="button"
      onClick={onSaveDraft}
      disabled={savingDraft || selectedAnimals.length === 0}
      className="w-full min-h-[44px] rounded-2xl py-3 text-xs font-black bg-slate-900 hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-slate-200 text-white flex items-center justify-center gap-2"
    >
      {savingDraft ? (
        <>
          <Loader2 className="w-4 h-4 animate-spin" />
          Guardando borrador en movimientos...
        </>
      ) : (
        <>
          <Save className="w-4 h-4" />
          Guardar borrador en movimientos
        </>
      )}
    </Button>

    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
      <Button
        type="button"
        variant="outline"
        onClick={onCopy}
        className="min-h-[44px] rounded-2xl py-3 text-xs font-black flex items-center justify-center gap-2"
      >
        <Copy className="w-4 h-4 text-emerald-600" />
        Copiar {selectedAnimals.length} códigos (SINIGAN)
      </Button>

      <Button
        type="button"
        onClick={onGeneratePdf}
        className="min-h-[44px] rounded-2xl py-3 text-xs font-black bg-emerald-600 hover:bg-emerald-700 text-white shadow-md shadow-emerald-600/20 flex items-center justify-center gap-2"
      >
        <Download className="w-4 h-4" />
        Descargar hoja de preparación (PDF)
      </Button>
    </div>

    <div className="flex justify-start">
      <Button
        type="button"
        variant="ghost"
        size="sm"
        onClick={onBack}
        className="text-xs font-bold"
      >
        <ArrowLeft className="w-4 h-4 mr-1" />
        Modificar selección de ganado
      </Button>
    </div>
  </div>
);
