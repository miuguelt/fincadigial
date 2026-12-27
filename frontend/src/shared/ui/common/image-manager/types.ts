import type { AnimalImage } from '@/entities/animal/api/animalImage.service';

export const ALLOWED_IMAGE_EXTENSIONS = ['jpg', 'jpeg', 'png', 'webp', 'gif'];
export const ALLOWED_IMAGE_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
];

export const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5MB
export const MAX_FILES_COUNT = 10;

export interface ImageManagerProps {
  /** ID del animal asociado */
  animalId: number;
  /** Título para mostrar en el header */
  title?: string;
  /** Callback cuando se actualiza la galería */
  onGalleryUpdate?: () => void;
  /** Mostrar controles de edición */
  showControls?: boolean;
  /** Trigger externo para recargar las imágenes */
  refreshTrigger?: number;
  /** Altura del banner de imágenes */
  bannerHeight?: string;
  /** Modo compacto para integrar en modales */
  compact?: boolean;
  /** Permitir selección múltiple de imágenes */
  allowMultipleSelection?: boolean;
  /** Callback cuando se seleccionan imágenes */
  onSelectionChange?: (selectedImages: AnimalImage[]) => void;
  /** Imágenes iniciales para evitar fetch redundante */
  initialImages?: AnimalImage[];
}

export interface FilePreview {
  file: File;
  preview: string;
  id: string;
}

export function isImageFile(file: File): boolean {
  if (file.type) return ALLOWED_IMAGE_MIME_TYPES.includes(file.type);
  const ext = file.name.split('.').pop()?.toLowerCase();
  return ext ? ALLOWED_IMAGE_EXTENSIONS.includes(ext) : false;
}

export function validateImageFile(file: File): string | null {
  if (!isImageFile(file)) {
    return `${file.name}: Solo se permiten JPG, JPEG, PNG, WEBP o GIF`;
  }
  if (file.size > MAX_FILE_SIZE_BYTES) {
    return `${file.name}: El archivo excede el tamaño máximo de 5MB`;
  }
  return null;
}

export function triggerDownloadImage(image: AnimalImage): void {
  const link = document.createElement('a');
  link.href = image.url;
  link.download = image.filename;
  link.target = '_blank';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
