import {
  Download,
  Image as ImageIcon,
  Loader2,
  MoreVertical,
  Star,
  Trash2,
  ZoomIn,
} from 'lucide-react';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/shared/ui/dropdown-menu';
import type { AnimalImage } from '@/entities/animal/api/animalImage.service';

interface ImageGalleryCardProps {
  image: AnimalImage;
  numericId: number | null;
  allowMultipleSelection: boolean;
  isSelected: boolean;
  hasError: boolean;
  isDeleting: boolean;
  isSettingPrimary: boolean;
  showControls: boolean;
  onSelect: (image: AnimalImage, isSelected: boolean) => void;
  onOpenPreview: (image: AnimalImage) => void;
  onImageError: (imageId: number) => void;
  onDownload: (image: AnimalImage) => void;
  onSetPrimary: (imageId: number) => void;
  onDelete: (image: AnimalImage) => void;
}

export function ImageGalleryCard({
  image,
  numericId,
  allowMultipleSelection,
  isSelected,
  hasError,
  isDeleting,
  isSettingPrimary,
  showControls,
  onSelect,
  onOpenPreview,
  onImageError,
  onDownload,
  onSetPrimary,
  onDelete,
}: ImageGalleryCardProps) {
  return (
    <div
      className={`relative group aspect-square rounded-lg overflow-hidden border bg-accent/5 hover:shadow-lg transition-all ${
        isSelected ? 'ring-2 ring-primary' : ''
      }`}
    >
      {allowMultipleSelection && (
        <div className="absolute top-2 left-2 z-10">
          <input
            type="checkbox"
            aria-label={`Seleccionar ${image.filename}`}
            checked={isSelected}
            onChange={(e) => onSelect(image, e.target.checked)}
            className="w-4 h-4 rounded border-2 border-primary/50"
            disabled={numericId === null}
          />
        </div>
      )}

      {hasError ? (
        <div
          className="w-full h-full flex items-center justify-center bg-muted/20 cursor-pointer"
          onClick={() => onOpenPreview(image)}
        >
          <div className="text-center">
            <ImageIcon className="w-8 h-8 mx-auto text-muted-foreground mb-1" />
            <p className="text-xs text-muted-foreground">Error</p>
          </div>
        </div>
      ) : (
        <img
          src={image.url}
          alt={image.filename}
          className="w-full h-full object-cover cursor-pointer transition-transform duration-300 hover:scale-110"
          onClick={() => onOpenPreview(image)}
          loading="lazy"
          style={{ imageRendering: 'auto' }}
          onError={() => {
            if (numericId !== null) onImageError(numericId);
          }}
        />
      )}

      {image.is_primary && (
        <div className="absolute top-2 right-2">
          <Badge className="bg-warning hover:bg-yellow-600 text-white">
            <Star className="w-3 h-3 mr-1 fill-current" />
            Principal
          </Badge>
        </div>
      )}

      <div
        className="absolute inset-0 bg-black/0 group-hover:bg-black/40 transition-colors flex items-center justify-center cursor-pointer"
        onClick={() => onOpenPreview(image)}
      >
        <div className="flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
          <Button
            type="button"
            variant="secondary"
            size="icon"
            className="h-9 w-9 bg-card/90 hover:bg-card text-black rounded-full shadow-lg"
            title="Ver en grande"
            aria-label={`Ver ${image.filename} en grande`}
            onClick={(e) => {
              e.stopPropagation();
              onOpenPreview(image);
            }}
          >
            <ZoomIn className="w-5 h-5" />
          </Button>

          {showControls && (
            <Button
              type="button"
              variant="destructive"
              size="icon"
              className="h-9 w-9 bg-destructive/90 hover:bg-destructive text-white rounded-full shadow-lg"
              title="Eliminar imagen"
              aria-label={`Eliminar ${image.filename}`}
              disabled={isDeleting}
              onClick={(e) => {
                e.stopPropagation();
                onDelete(image);
              }}
            >
              {isDeleting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Trash2 className="w-5 h-5" />
              )}
            </Button>
          )}
        </div>
      </div>

      {showControls && (
        <div className="absolute top-2 right-2 z-10">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                type="button"
                variant="secondary"
                size="icon"
                aria-label={`Más opciones para ${image.filename}`}
                className="h-8 w-8 opacity-0 group-hover:opacity-100 transition-opacity shadow-lg"
                onClick={(e) => e.stopPropagation()}
              >
                <MoreVertical className="w-4 h-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48">
              <DropdownMenuItem
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenPreview(image);
                }}
              >
                <ZoomIn className="w-4 h-4 mr-2" />
                Ver en grande
              </DropdownMenuItem>

              <DropdownMenuItem
                onClick={(e) => {
                  e.stopPropagation();
                  onDownload(image);
                }}
              >
                <Download className="w-4 h-4 mr-2" />
                Descargar
              </DropdownMenuItem>

              {!image.is_primary && (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    onClick={(e) => {
                      e.stopPropagation();
                      if (numericId !== null) onSetPrimary(numericId);
                    }}
                    disabled={isSettingPrimary}
                  >
                    {isSettingPrimary ? (
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    ) : (
                      <Star className="w-4 h-4 mr-2" />
                    )}
                    Establecer como principal
                  </DropdownMenuItem>
                </>
              )}

              <DropdownMenuSeparator />
              <DropdownMenuItem
                onClick={(e) => {
                  e.stopPropagation();
                  onDelete(image);
                }}
                disabled={isDeleting}
                className="text-destructive focus:text-destructive"
              >
                {isDeleting ? (
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                ) : (
                  <Trash2 className="w-4 h-4 mr-2" />
                )}
                Eliminar
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      )}

      <div className="absolute bottom-0 left-0 right-0 p-2 bg-gradient-to-t from-black/80 to-transparent opacity-0 group-hover:opacity-100 transition-opacity">
        <p className="text-xs text-white fit-clamp" title={image.filename}>
          {image.filename}
        </p>
        <p className="text-xs text-white/70">
          {(image.file_size / 1024).toFixed(0)} KB
        </p>
      </div>
    </div>
  );
}
