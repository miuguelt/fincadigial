import React, { useMemo, useRef, useState } from 'react';
import { Printer, Zap } from 'lucide-react';
import { GenericModal } from '@/shared/ui/common/GenericModal';
import { Button } from '@/shared/ui/button';
import { Badge } from '@/shared/ui/badge';
import { cn } from '@/shared/ui/cn';
import {
  DEFAULT_NFC_SETTINGS,
  LfCapturePanel,
  NfcProgrammingPanel,
  type NfcTagAnimal,
  type NfcTagSettings,
} from '@/features/nfc-tagging';
import { handlePrint, type PaperFormat } from './tagPrintUtils';
import { ConfigSidebar } from './ConfigSidebar';
import { TagModeSwitch } from './TagModeSwitch';
import { TagPrintPreview, type AnimalTagData } from './TagPrintPreview';
import type { TagMode } from './tagModes';

interface BulkTagPrintModalProps {
  isOpen: boolean;
  onClose: () => void;
  animals: AnimalTagData[];
  onSuccess?: (message?: string) => void;
}

type QRDefinition = 'standard' | 'high';

/**
 * Panel de identificación de animales.
 *
 * Reúne las tres vías que conviven en la finca —etiqueta impresa, arete NFC y
 * transpondedor de bolo— porque en la práctica se usan sobre el mismo lote de
 * animales y en la misma jornada de manejo.
 */
export const BulkTagPrintModal: React.FC<BulkTagPrintModalProps> = ({
  isOpen,
  onClose,
  animals = [],
  onSuccess,
}) => {
  const printRef = useRef<HTMLDivElement>(null);
  const [mode, setMode] = useState<TagMode>('qr');
  const [paperFormat, setPaperFormat] = useState<PaperFormat>('A4');
  const [qrDefinition, setQrDefinition] = useState<QRDefinition>('high');
  const [nfcSettings, setNfcSettings] = useState<NfcTagSettings>(DEFAULT_NFC_SETTINGS);
  const [fullViewport, setFullViewport] = useState(false);

  const qrSize = qrDefinition === 'high' ? 128 : 96;

  /** Los paneles electrónicos necesitan la finca para no cruzar chapetas entre fincas. */
  const tagAnimals = useMemo<NfcTagAnimal[]>(
    () =>
      animals.map((animal) => ({
        id: animal.id,
        record: animal.record,
        fincaId: animal.fincaId ?? 0,
        sex: animal.gender,
        birthDate: animal.birthDateIso,
        breedLabel: animal.breedLabel,
      })),
    [animals]
  );

  return (
    <GenericModal
      isOpen={isOpen}
      onOpenChange={(open) => !open && onClose()}
      size="6xl"
      title={
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-lg sm:text-xl font-black uppercase tracking-tight text-white">
            Identificación del ganado
          </span>
          <Badge className="rounded-full border border-white/20 bg-indigo-600 px-3 py-0.5 text-[11px] font-bold uppercase tracking-wider text-white">
            {animals.length} animales
          </Badge>
        </div>
      }
      subtitle="Etiqueta impresa, chapeta NFC o transpondedor"
      description="Etiqueta impresa, chapeta NFC o transpondedor"
      icon={<Printer className="h-4 w-4 text-emerald-300" aria-hidden="true" />}
      themeColor="emerald"
      className={cn(
        '!h-[92dvh] !max-h-[92dvh] flex flex-col overflow-hidden bg-card text-foreground',
        fullViewport && '!w-screen !max-w-none !h-dvh !max-h-none !rounded-none'
      )}
      bodyClassName="flex-1 min-h-0 flex flex-col gap-4 p-4 sm:p-5 overflow-y-auto bg-card text-foreground focus:outline-none"
      footer={
        <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-3 bg-card text-foreground px-5 py-3 sm:px-6">
          <Button
            type="button"
            variant="ghost"
            onClick={onClose}
            className="h-10 rounded-xl px-5 text-xs font-bold uppercase tracking-wider text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
          >
            Cerrar panel
          </Button>

          {mode === 'qr' && (
            <Button
              type="button"
              onClick={() => {
                handlePrint(printRef.current, paperFormat);
                onSuccess?.('Etiquetas generadas');
              }}
              className="h-10 gap-2 rounded-xl bg-emerald-600 px-6 text-xs font-bold uppercase tracking-wider text-white shadow-sm hover:bg-emerald-700 active:scale-95"
            >
              <Zap size={16} className="text-white" aria-hidden="true" />
              Lanzar impresión
            </Button>
          )}
        </div>
      }
    >
      <div className="rounded-xl border border-border bg-slate-900 dark:bg-slate-950 p-3 sm:p-4">
        <TagModeSwitch mode={mode} onChange={setMode} />
      </div>

      <div className="flex flex-1 min-h-0 flex-col overflow-hidden rounded-xl border border-border bg-card text-foreground lg:flex-row">
        <div className="flex min-w-0 flex-1 flex-col overflow-hidden border-border lg:border-r">
          {mode === 'qr' && (
            <TagPrintPreview
              animals={animals}
              qrSize={qrSize}
              fullViewport={fullViewport}
              onToggleViewport={() => setFullViewport(!fullViewport)}
              printRef={printRef}
            />
          )}
          {mode === 'nfc' && (
            <NfcProgrammingPanel
              animals={tagAnimals}
              settings={nfcSettings}
              onFinished={(written) =>
                onSuccess?.(`${written} chapeta(s) NFC grabadas y vinculadas`)
              }
            />
          )}
          {mode === 'lf' && <LfCapturePanel animals={tagAnimals} />}
        </div>

        <ConfigSidebar
          mode={mode}
          paperFormat={paperFormat}
          onPaperFormatChange={setPaperFormat}
          qrDefinition={qrDefinition}
          onQrDefinitionChange={setQrDefinition}
          nfcSettings={nfcSettings}
          onNfcSettingsChange={setNfcSettings}
        />
      </div>
    </GenericModal>
  );
};
