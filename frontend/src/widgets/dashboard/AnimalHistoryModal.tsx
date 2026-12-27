import { useState } from "react";
import { AlertTriangle, Clock } from "lucide-react";
import { getAnimalLabel } from "@/entities/animal/lib/animalHelpers";
import {
  Modal,
  ModalBody,
  ModalContent,
  ModalHeader,
} from "@/shared/ui/common/UnifiedModal";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/shared/ui/tabs";
import ICAComplianceBadge from "@/widgets/dashboard/ICAComplianceBadge";
import { AnimalSummaryBanner } from "./animal-history/AnimalSummaryBanner";
import { HistoryPreviewContent } from "./animal-history/HistoryPreviewContent";
import { PREVIEW_TYPE_LABELS } from "./animal-history/helpers";
import { ControlsTab } from "./animal-history/tabs/ControlsTab";
import { DiseasesTab } from "./animal-history/tabs/DiseasesTab";
import { FieldsTab } from "./animal-history/tabs/FieldsTab";
import { ReproductiveTab } from "./animal-history/tabs/ReproductiveTab";
import { TimelineTab } from "./animal-history/tabs/TimelineTab";
import { TreatmentsTab } from "./animal-history/tabs/TreatmentsTab";
import type {
  AnimalHistoryModalProps,
  HistoryPreviewType,
  PreviewRowData,
} from "./animal-history/types";
import { useAnimalHistory } from "./animal-history/useAnimalHistory";

export type { AnimalHistoryModalProps };

interface PreviewState {
  open: boolean;
  type: HistoryPreviewType | null;
  data: PreviewRowData | null;
}

const CLOSED_PREVIEW: PreviewState = { open: false, type: null, data: null };

export const AnimalHistoryModal = ({
  animal,
  onClose,
  refreshTrigger,
}: AnimalHistoryModalProps) => {
  const {
    historyLoading,
    historyError,
    timelineEvents,
    treatmentRows,
    fieldRows,
    diseaseRows,
    controlRows,
    reproductiveEvents,
    currentField,
    activeDiseases,
    lastControl,
    animalAge,
  } = useAnimalHistory({ animal, refreshTrigger });

  const [preview, setPreview] = useState<PreviewState>(CLOSED_PREVIEW);
  const animalLabel = getAnimalLabel(animal) || "Sin registro";

  const openPreview = (type: HistoryPreviewType, data: PreviewRowData) => {
    setPreview({ open: true, type, data });
  };

  const closePreview = () => setPreview(CLOSED_PREVIEW);

  return (
    <>
      <Modal
        isOpen={true}
        onClose={onClose}
        size="6xl"
        description={animalLabel}
        allowFullScreenToggle={true}
      >
        <ModalHeader>
          <span className="flex items-center gap-2 flex-wrap">
            <Clock className="w-5 h-5" aria-hidden="true" />
            Historial - {animalLabel}
            <ICAComplianceBadge animalId={animal.idAnimal} />
          </span>
        </ModalHeader>
        <ModalContent>
          <ModalBody>
            <div className="flex flex-col space-y-4">
              <AnimalSummaryBanner
                animal={animal}
                activeDiseaseCount={activeDiseases.length}
                animalAge={animalAge}
                lastControl={lastControl}
                currentField={currentField}
              />

              {historyLoading ? (
                <div
                  className="flex flex-col justify-center items-center py-12 gap-3"
                  role="status"
                  aria-live="polite"
                >
                  <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
                  <div className="text-muted-foreground text-sm">
                    Cargando historial...
                  </div>
                </div>
              ) : historyError ? (
                <div
                  className="flex flex-col justify-center items-center py-8 gap-2 text-destructive"
                  role="alert"
                >
                  <AlertTriangle className="w-8 h-8" aria-hidden="true" />
                  <span>Error al cargar: {historyError}</span>
                </div>
              ) : (
                <div className="flex flex-col">
                  <Tabs defaultValue="treatments" className="flex flex-col">
                    <TabsList className="grid w-full grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 h-auto gap-1 shrink-0 mb-0">
                      <TabsTrigger value="timeline" className="text-xs">
                        Línea de tiempo
                      </TabsTrigger>
                      <TabsTrigger value="treatments" className="text-xs">
                        Tratamientos
                        {treatmentRows.length > 0 && (
                          <span className="ml-1 px-1.5 py-0.5 text-[11px] rounded-full bg-info/20 text-info font-bold">
                            {treatmentRows.length}
                          </span>
                        )}
                      </TabsTrigger>
                      <TabsTrigger value="fields" className="text-xs">
                        Potreros
                        {fieldRows.length > 0 && (
                          <span className="ml-1 px-1.5 py-0.5 text-[11px] rounded-full bg-warning/20 text-warning font-bold">
                            {fieldRows.length}
                          </span>
                        )}
                      </TabsTrigger>
                      <TabsTrigger value="diseases" className="text-xs">
                        Enfermedades
                        {diseaseRows.length > 0 && (
                          <span className="ml-1 px-1.5 py-0.5 text-[11px] rounded-full bg-destructive/20 text-destructive font-bold">
                            {diseaseRows.length}
                          </span>
                        )}
                      </TabsTrigger>
                      <TabsTrigger value="controls" className="text-xs">
                        Controles
                        {controlRows.length > 0 && (
                          <span className="ml-1 px-1.5 py-0.5 text-[11px] rounded-full bg-success/20 text-success font-bold">
                            {controlRows.length}
                          </span>
                        )}
                      </TabsTrigger>
                      <TabsTrigger value="reproductive" className="text-xs">
                        🐄 Reproducción
                      </TabsTrigger>
                    </TabsList>

                    <TabsContent value="timeline" className="pt-4 mt-0">
                      <TimelineTab
                        events={timelineEvents}
                        onOpenPreview={openPreview}
                      />
                    </TabsContent>
                    <TabsContent value="treatments" className="pt-4 mt-0">
                      <TreatmentsTab
                        rows={treatmentRows}
                        onOpenPreview={(row) => openPreview("treatment", row)}
                      />
                    </TabsContent>
                    <TabsContent value="fields" className="pt-4 mt-0">
                      <FieldsTab
                        rows={fieldRows}
                        onOpenPreview={(row) => openPreview("field", row)}
                      />
                    </TabsContent>
                    <TabsContent value="diseases" className="pt-4 mt-0">
                      <DiseasesTab
                        rows={diseaseRows}
                        onOpenPreview={(row) => openPreview("disease", row)}
                      />
                    </TabsContent>
                    <TabsContent value="controls" className="pt-4 mt-0">
                      <ControlsTab
                        rows={controlRows}
                        onOpenPreview={(row) => openPreview("control", row)}
                      />
                    </TabsContent>
                    <TabsContent value="reproductive" className="pt-4 mt-0">
                      <ReproductiveTab events={reproductiveEvents} />
                    </TabsContent>
                  </Tabs>
                </div>
              )}
            </div>
          </ModalBody>
        </ModalContent>
      </Modal>

      {preview.open && preview.type && preview.data && (
        <Modal
          isOpen={preview.open}
          onClose={closePreview}
          size="5xl"
          description={`Vista previa • ${getAnimalLabel(animal)}`}
        >
          <ModalHeader>
            Vista previa – {PREVIEW_TYPE_LABELS[preview.type]}
          </ModalHeader>
          <ModalContent>
            <ModalBody>
              <HistoryPreviewContent
                animal={animal}
                previewType={preview.type}
                previewData={preview.data}
              />
            </ModalBody>
          </ModalContent>
        </Modal>
      )}
    </>
  );
};
