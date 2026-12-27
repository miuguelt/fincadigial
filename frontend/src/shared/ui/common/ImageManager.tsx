import { useState } from 'react';
import { AlertCircle, Image as ImageIcon, Loader2, Upload } from 'lucide-react';
import { Alert, AlertDescription } from '@/shared/ui/alert';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { getAnimalImageId } from '@/entities/animal/lib/animalImageUtils';
import { ImageGalleryCard } from './image-manager/ImageGalleryCard';
import { ImageLightboxDialog } from './image-manager/ImageLightboxDialog';
import { ImageUploadPanel } from './image-manager/ImageUploadPanel';
import { triggerDownloadImage, type ImageManagerProps } from './image-manager/types';
import { useImageManagerState } from './image-manager/useImageManagerState';
import { useImageUploadQueue } from './image-manager/useImageUploadQueue';

export function ImageManager({
  animalId,
  title = 'Galería de Imágenes',
  onGalleryUpdate,
  showControls = true,
  refreshTrigger = 0,
  bannerHeight: _bannerHeight = '300px',
  compact = false,
  allowMultipleSelection = false,
  onSelectionChange,
  initialImages,
}: ImageManagerProps) {
  const [showUpload, setShowUpload] = useState(false);

  const state = useImageManagerState({
    animalId,
    initialImages,
    refreshTrigger,
    onGalleryUpdate,
    allowMultipleSelection,
    onSelectionChange,
  });

  const upload = useImageUploadQueue({ animalId, onGalleryUpdate });

  const selectedImageId = state.selectedImage
    ? getAnimalImageId(state.selectedImage)
    : null;
  const selectedImageHasError =
    selectedImageId !== null && state.imageErrors.has(selectedImageId);

  if (state.loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="text-center space-y-3">
          <Loader2 className="w-8 h-8 animate-spin mx-auto text-primary" />
          <p className="text-sm text-muted-foreground">Cargando imágenes...</p>
        </div>
      </div>
    );
  }

  if (state.error && state.images.length === 0) {
    return (
      <Alert variant="destructive">
        <AlertCircle className="h-4 w-4" />
        <AlertDescription>{state.error}</AlertDescription>
      </Alert>
    );
  }

  return (
    <div className={`space-y-4 ${compact ? 'space-y-3' : ''}`}>
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold">{title}</h3>
        <div className="flex items-center gap-2">
          <Badge variant="secondary" className="text-xs">
            {state.images.length} imagen(es)
          </Badge>
          {showControls && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setShowUpload((prev) => !prev)}
              className="flex items-center gap-2"
            >
              <Upload className="w-4 h-4" />
              {showUpload ? 'Cancelar' : 'Subir'}
            </Button>
          )}
        </div>
      </div>

      {showUpload && (
        <ImageUploadPanel
          files={upload.files}
          uploading={upload.uploading}
          uploadProgress={upload.uploadProgress}
          dragActive={upload.dragActive}
          uploadError={upload.uploadError}
          uploadSuccess={upload.uploadSuccess}
          onClose={() => setShowUpload(false)}
          onDrop={upload.handleDrop}
          onDragOver={upload.handleDragOver}
          onDragLeave={upload.handleDragLeave}
          onFileChange={upload.handleFileChange}
          onRemoveFile={upload.removeFile}
          onClearFiles={upload.clearFiles}
          onUpload={upload.handleUpload}
        />
      )}

      {state.images.length === 0 && !showUpload ? (
        <div className="flex justify-center py-8">
          <Button
            type="button"
            variant="outline"
            size="lg"
            onClick={() => setShowUpload(true)}
            className="flex items-center gap-2 px-6 py-3 border-2 border-dashed hover:border-primary hover:bg-primary/5 transition-all rounded-lg"
          >
            <ImageIcon className="w-5 h-5" />
            Cargar nuevas imágenes
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
          {state.images.map((image, index) => {
            const numericId = getAnimalImageId(image);
            const key =
              numericId !== null
                ? `manager-image-${numericId}`
                : `manager-image-${index}`;
            return (
              <ImageGalleryCard
                key={key}
                image={image}
                numericId={numericId}
                allowMultipleSelection={allowMultipleSelection}
                isSelected={
                  allowMultipleSelection &&
                  numericId !== null &&
                  state.selectedImages.has(numericId)
                }
                hasError={numericId !== null && state.imageErrors.has(numericId)}
                isDeleting={numericId !== null && state.deletingId === numericId}
                isSettingPrimary={
                  numericId !== null && state.settingPrimaryId === numericId
                }
                showControls={showControls}
                onSelect={state.handleImageSelect}
                onOpenPreview={state.setSelectedImage}
                onImageError={state.markImageError}
                onDownload={triggerDownloadImage}
                onSetPrimary={state.handleSetPrimary}
                onDelete={state.handleDelete}
              />
            );
          })}
        </div>
      )}

      <ImageLightboxDialog
        selectedImage={state.selectedImage}
        selectedImageId={selectedImageId}
        hasError={selectedImageHasError}
        showControls={showControls}
        deletingId={state.deletingId}
        settingPrimaryId={state.settingPrimaryId}
        onClose={() => state.setSelectedImage(null)}
        onImageError={state.markImageError}
        onDownload={triggerDownloadImage}
        onSetPrimary={state.handleSetPrimary}
        onDelete={state.handleDelete}
      />
    </div>
  );
}
