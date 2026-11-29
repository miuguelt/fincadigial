import React from 'react';
import { GenericModal } from '@/shared/ui/common/GenericModal';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { AnimalResponse } from '@/shared/api/generated/swaggerTypes';
import { Control } from '@/entities/control/model/types';
import { ImageManager } from '@/shared/ui/common/ImageManager';
import { AnimalLink } from '@/entities/animal/ui/AnimalLink';

interface ControlDetailModalProps {
  showDetailModal: boolean;
  setShowDetailModal: (show: boolean) => void;
  selectedControl: Control | null;
  selectedAnimal: AnimalResponse | null;
  getAnimalName: (animalId: number) => string;
  getHealthStatusColor: (status: string) => string;
  resetForm: () => void;
}

export const ControlDetailModal: React.FC<ControlDetailModalProps> = ({
  showDetailModal,
  setShowDetailModal,
  selectedControl,
  selectedAnimal,
  getAnimalName,
  getHealthStatusColor,
  resetForm,
}) => {
  const statusLabel = selectedControl
    ? selectedControl.health_status || selectedControl.healt_status || 'Sano'
    : 'Sano';

  return (
    <GenericModal
      isOpen={showDetailModal}
      onOpenChange={(open) => {
        setShowDetailModal(open);
        if (!open) resetForm();
      }}
      title="Detalle del Control"
      subtitle="Información completa del control sanitario"
      description="Información completa del control sanitario"
      themeColor="emerald"
      size="3xl"
      headerExtra={
        selectedControl ? (
          <Badge className={getHealthStatusColor(statusLabel)}>
            {statusLabel}
          </Badge>
        ) : undefined
      }
      footer={
        <div className="flex justify-end px-5 sm:px-6 py-3.5">
          <Button
            onClick={() => {
              setShowDetailModal(false);
              resetForm();
            }}
          >
            Cerrar
          </Button>
        </div>
      }
    >
      {selectedControl && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className="text-sm font-medium text-muted-foreground">ID del Control</label>
              <p className="text-base">{selectedControl.id}</p>
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium text-muted-foreground">Animal</label>
              <div>
                <AnimalLink id={selectedControl.animal_id} label={getAnimalName(selectedControl.animal_id)} className="text-base font-semibold" />
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium text-muted-foreground">Fecha de Control</label>
              <p className="text-base">{new Date(selectedControl.checkup_date).toLocaleDateString('es-CO')}</p>
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium text-muted-foreground">Estado de Salud</label>
              <div>
                <Badge className={getHealthStatusColor(statusLabel)}>
                  {statusLabel}
                </Badge>
              </div>
            </div>
          </div>

          {(selectedControl.weight != null || selectedControl.height != null) && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {selectedControl.weight != null && (
                <div className="space-y-2">
                  <label className="text-sm font-medium text-muted-foreground">Peso</label>
                  <p className="text-base">{Number(selectedControl.weight).toFixed(1)} kg</p>
                </div>
              )}

              {selectedControl.height != null && (
                <div className="space-y-2">
                  <label className="text-sm font-medium text-muted-foreground">Altura</label>
                  <p className="text-base">{Number(selectedControl.height).toFixed(1)} m</p>
                </div>
              )}
            </div>
          )}

          {selectedControl.description && (
            <div className="space-y-2">
              <label className="text-sm font-medium text-muted-foreground">Descripción</label>
              <p className="text-base bg-muted/50 p-3 rounded-lg">{selectedControl.description}</p>
            </div>
          )}

          {selectedAnimal && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-semibold">Imágenes del Animal</h3>
                <Badge variant="secondary" className="text-xs">
                  {selectedAnimal.record || `Animal #${selectedAnimal.id}`}
                </Badge>
              </div>

              <ImageManager
                animalId={selectedAnimal.id}
                title={`Imágenes de ${selectedAnimal.record || `Animal #${selectedAnimal.id}`}`}
                compact={true}
                showControls={true}
              />
            </div>
          )}
        </div>
      )}
    </GenericModal>
  );
};
