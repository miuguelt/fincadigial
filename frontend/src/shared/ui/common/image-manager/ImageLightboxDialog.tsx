import { Download, Image as ImageIcon, Loader2, Star, Trash2, X } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/shared/ui/dialog';
import type { AnimalImage } from '@/entities/animal/api/animalImage.service';

interface ImageLightboxDialogProps {
  selectedImage: AnimalImage | null;
  selectedImageId: number | null;
  hasError: boolean;
  showControls: boolean;
  deletingId: number | null;
  settingPrimaryId: number | null;
  onClose: () => void;
  onImageError: (imageId: number) => void;
  onDownload: (image: AnimalImage) => void;
  onSetPrimary: (imageId: number) => void;
  onDelete: (image: AnimalImage) => void;
}

export function ImageLightboxDialog({
  selectedImage,
  selectedImageId,
  hasError,
  showControls,
  deletingId,
  settingPrimaryId,
  onClose,
  onImageError,
  onDownload,
  onSetPrimary,
  onDelete,
}: ImageLightboxDialogProps) {
  return (
    <Dialog open={selectedImage !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        hideCloseButton
        className="max-w-[100vw] max-h-[100vh] w-screen h-screen p-0 bg-black border-none overflow-hidden rounded-none m-0 fixed inset-0 left-0 top-0 translate-x-0 translate-y-0"
      >
        <DialogHeader className="sr-only">
          <DialogTitle className="flex items-center gap-2">
            {selectedImage?.is_primary && (
              <Star className="w-5 h-5 text-warning fill-current" />
            )}
            {selectedImage?.filename}
          </DialogTitle>
          <DialogDescription>
            {selectedImage &&
              `${(selectedImage.file_size / 1024).toFixed(2)} KB - ${selectedImage.mime_type} - Subida el ${new Date(
                selectedImage.created_at
              ).toLocaleDateString('es-CO')}`}
          </DialogDescription>
        </DialogHeader>

        {selectedImage && (
          <div className="absolute inset-0 w-full h-full flex items-center justify-center overflow-hidden bg-black group">
            {hasError ? (
              <div className="w-full h-full flex items-center justify-center">
                <div className="text-center">
                  <ImageIcon className="w-16 h-16 mx-auto text-muted-foreground mb-2" />
                  <p className="text-sm text-muted-foreground">
                    No se pudo cargar la imagen
                  </p>
                </div>
              </div>
            ) : (
              <img
                src={selectedImage.url}
                alt={selectedImage.filename}
                className="w-full h-full"
                style={{
                  objectFit: 'contain',
                  objectPosition: 'center',
                  imageRendering: '-webkit-optimize-contrast',
                  WebkitFontSmoothing: 'antialiased',
                  MozOsxFontSmoothing: 'grayscale',
                  backfaceVisibility: 'hidden',
                  transform: 'translateZ(0)',
                  willChange: 'transform',
                  maxWidth: '100%',
                  maxHeight: '100%',
                  width: 'auto',
                  height: 'auto',
                }}
                decoding="async"
                fetchPriority="high"
                onError={() => {
                  if (selectedImageId !== null) onImageError(selectedImageId);
                }}
              />
            )}

            <div className="absolute bottom-20 left-0 right-0 flex justify-center z-10 pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity duration-300">
              <div className="bg-black/80 backdrop-blur-md text-white px-6 py-2.5 rounded-full text-sm font-medium shadow-2xl border border-white/10">
                {selectedImage.filename} • {(selectedImage.file_size / 1024).toFixed(0)} KB •{' '}
                {selectedImage.mime_type}
                {selectedImage.is_primary && (
                  <span className="ml-2 text-yellow-400">⭐ Principal</span>
                )}
              </div>
            </div>

            <div className="absolute bottom-4 left-0 right-0 flex justify-center z-20 opacity-0 group-hover:opacity-100 transition-opacity duration-300">
              <div className="flex items-center gap-2 bg-black/80 backdrop-blur-md px-4 py-2 rounded-full shadow-2xl border border-white/10">
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-10 w-10 text-white hover:bg-card/20 hover:text-white rounded-full"
                  onClick={() => onDownload(selectedImage)}
                  title="Descargar"
                  aria-label="Descargar imagen"
                >
                  <Download className="h-5 w-5" />
                </Button>

                {showControls && !selectedImage.is_primary && (
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-10 w-10 text-white hover:bg-card/20 hover:text-yellow-400 rounded-full"
                    onClick={() => {
                      if (selectedImageId !== null) onSetPrimary(selectedImageId);
                    }}
                    disabled={
                      selectedImageId !== null && settingPrimaryId === selectedImageId
                    }
                    title="Establecer como principal"
                    aria-label="Establecer como principal"
                  >
                    {selectedImageId !== null && settingPrimaryId === selectedImageId ? (
                      <Loader2 className="h-5 w-5 animate-spin" />
                    ) : (
                      <Star className="h-5 w-5" />
                    )}
                  </Button>
                )}

                {showControls && <div className="w-px h-6 bg-card/20 mx-1" />}

                {showControls && (
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-10 w-10 text-white hover:bg-destructive/20 hover:text-destructive/80 rounded-full"
                    onClick={() => onDelete(selectedImage)}
                    disabled={selectedImageId !== null && deletingId === selectedImageId}
                    title="Eliminar imagen"
                    aria-label="Eliminar imagen"
                  >
                    {selectedImageId !== null && deletingId === selectedImageId ? (
                      <Loader2 className="h-5 w-5 animate-spin" />
                    ) : (
                      <Trash2 className="h-5 w-5" />
                    )}
                  </Button>
                )}
              </div>
            </div>

            <div className="absolute top-4 right-4 z-20 opacity-0 group-hover:opacity-100 transition-opacity duration-300">
              <Button
                variant="ghost"
                size="icon"
                className="h-10 w-10 rounded-full bg-black/50 text-white hover:bg-destructive hover:text-white backdrop-blur-sm border border-white/10"
                onClick={onClose}
                title="Cerrar (ESC)"
                aria-label="Cerrar vista previa"
              >
                <X className="h-5 w-5" />
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
