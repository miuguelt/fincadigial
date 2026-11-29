import React from 'react';
import { HeartPulse } from 'lucide-react';
import { GenericModal } from '@/shared/ui/common/GenericModal';
import { Button } from '@/shared/ui/button';
import { DiseaseFollowupContent } from './DiseaseFollowupContent';

interface DiseaseFollowupModalProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  episodeId?: number | string | null;
  episodeLabel?: string;
  onEpisodeChange?: () => void;
  zIndex?: number;
  enableAnimalLink?: boolean;
}

/**
 * Modal del seguimiento de un episodio de enfermedad. Se abre desde el
 * detalle del animal (tarjetas de enfermedad) para ver y registrar la
 * evolución completa del caso: avances, tratamientos, vacunas, recomendaciones.
 */
export const DiseaseFollowupModal: React.FC<DiseaseFollowupModalProps> = ({
  isOpen,
  onOpenChange,
  episodeId,
  episodeLabel,
  onEpisodeChange,
  zIndex,
  enableAnimalLink = false,
}) => {
  return (
    <GenericModal
      isOpen={isOpen && !!episodeId}
      onOpenChange={onOpenChange}
      title="Seguimiento de la enfermedad"
      icon={<HeartPulse className="h-4 w-4 text-rose-200" />}
      subtitle={episodeLabel}
      size="4xl"
      variant="compact"
      allowFullScreenToggle
      enableBackdropBlur
      footer={
        <div className="flex justify-end px-5 sm:px-6 py-3 border-t border-border/60 bg-muted/25 rounded-b-2xl">
          <Button type="button" variant="outline" size="sm" onClick={() => onOpenChange(false)}>
            Cerrar
          </Button>
        </div>
      }
      className="bg-card text-card-foreground border-border shadow-lg"
      zIndex={zIndex}
    >
      <div>
        {episodeId ? (
          <DiseaseFollowupContent
            episodeId={episodeId}
            onEpisodeChange={onEpisodeChange}
            enableAnimalLink={enableAnimalLink}
          />
        ) : (
          <div className="text-center py-8 text-xs text-muted-foreground italic">
            No hay un episodio seleccionado.
          </div>
        )}
      </div>
    </GenericModal>
  );
};
