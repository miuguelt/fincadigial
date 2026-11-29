import { Baby } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/shared/ui/dialog';
import { AnimalDetailModal } from '@/widgets/dashboard/animals/AnimalDetailModal';
import { ReproductionBatchModal } from '@/widgets/reproduction/ReproductionBatchModal';
import { ReproductiveEventQuickModal, type EventTypeOption } from '@/widgets/reproduction/ReproductiveEventQuickModal';
import AssistedCalvingForm from '@/widgets/reproduction/AssistedCalvingForm';

interface ReproductionHubModalsProps {
  isCalvingModalOpen: boolean;
  setIsCalvingModalOpen: (open: boolean) => void;
  isBatchModalOpen: boolean;
  setIsBatchModalOpen: (open: boolean) => void;
  isQuickEventModalOpen: boolean;
  setIsQuickEventModalOpen: (open: boolean) => void;
  quickEventAnimalId: number | null;
  quickEventAnimalRecord: string | null;
  quickEventDefaultType: EventTypeOption;
  handleDataRefresh: () => void;
  selectedAnimalId: number | null;
  setSelectedAnimalId: (id: number | null) => void;
}

export function ReproductionHubModals({
  isCalvingModalOpen, setIsCalvingModalOpen, isBatchModalOpen, setIsBatchModalOpen, isQuickEventModalOpen,
  setIsQuickEventModalOpen, quickEventAnimalId, quickEventAnimalRecord, quickEventDefaultType, handleDataRefresh,
  selectedAnimalId, setSelectedAnimalId,
}: ReproductionHubModalsProps) {
  return (
    <>
      {/* Modal: Parto Asistido */}
      <Dialog open={isCalvingModalOpen} onOpenChange={setIsCalvingModalOpen}>
        <DialogContent
          fullWidth
          closeButtonClassName="bg-white/10 text-white hover:bg-white/20 focus:ring-white/50 rounded-full transition-all duration-200"
          className="assisted-calving-dialog flex max-h-[calc(100dvh-0.75rem)] w-[calc(100vw-0.75rem)] max-w-[1180px] flex-col gap-0 overflow-hidden rounded-2xl border border-border/70 p-0 shadow-2xl sm:max-h-[calc(100dvh-2rem)] sm:w-[calc(100vw-2rem)]"
        >
          <DialogHeader className="shrink-0 border-b border-white/10 bg-gradient-to-r from-emerald-900 via-teal-900 to-slate-900 dark:from-emerald-950 dark:via-teal-950 dark:to-slate-950 px-4 sm:px-5 py-3.5 pr-14 sm:pr-16 text-left text-white shadow-sm">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="h-8 w-8 bg-white/15 border border-white/20 rounded-lg flex items-center justify-center backdrop-blur-sm shrink-0 shadow-sm">
                <Baby className="h-4 w-4 text-white" />
              </div>
              <div className="min-w-0 flex-1">
                <DialogTitle className="text-base sm:text-lg font-bold leading-tight text-white">
                  Registrar Parto Asistido & Cría
                </DialogTitle>
                <DialogDescription className="mt-0.5 text-xs font-normal leading-snug text-white/85">
                  Protocolo veterinario post-parto, atención del neonato y alta en inventario
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4 sm:p-5 lg:p-6">
            <AssistedCalvingForm
              onComplete={() => {
                setIsCalvingModalOpen(false);
                handleDataRefresh();
              }}
              onCancel={() => setIsCalvingModalOpen(false)}
            />
          </div>
        </DialogContent>
      </Dialog>

      {/* Modal: Registro Masivo por Lote */}
      <ReproductionBatchModal
        isOpen={isBatchModalOpen}
        onOpenChange={setIsBatchModalOpen}
        onSuccess={() => handleDataRefresh()}
      />

      {/* Modal Rápido de Novedad Reproductiva */}
      <ReproductiveEventQuickModal
        isOpen={isQuickEventModalOpen}
        onOpenChange={setIsQuickEventModalOpen}
        defaultAnimalId={quickEventAnimalId}
        defaultAnimalRecord={quickEventAnimalRecord}
        defaultEventType={quickEventDefaultType}
        onSuccess={() => handleDataRefresh()}
      />

      {/* Modal de Detalle Animal */}
      {selectedAnimalId && (
        <AnimalDetailModal
          isOpen={Boolean(selectedAnimalId)}
          onOpenChange={(open) => {
            if (!open) setSelectedAnimalId(null);
          }}
          animalId={selectedAnimalId}
        />
      )}
    </>
  );
}
