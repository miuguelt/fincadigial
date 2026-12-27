import { useCallback, useEffect, useState } from 'react';
import {
  animalImageService,
  type AnimalImage,
} from '@/entities/animal/api/animalImage.service';
import { useToast } from '@/app/providers/ToastContext';
import {
  formatAnimalImageName,
  getAnimalImageId,
} from '@/entities/animal/lib/animalImageUtils';

interface UseImageManagerStateParams {
  animalId: number;
  initialImages?: AnimalImage[];
  refreshTrigger: number;
  onGalleryUpdate?: () => void;
  allowMultipleSelection: boolean;
  onSelectionChange?: (selectedImages: AnimalImage[]) => void;
}

export function useImageManagerState({
  animalId,
  initialImages,
  refreshTrigger,
  onGalleryUpdate,
  allowMultipleSelection,
  onSelectionChange,
}: UseImageManagerStateParams) {
  const { showToast } = useToast();
  const [images, setImages] = useState<AnimalImage[]>(initialImages || []);
  const [loading, setLoading] = useState(!initialImages);
  const [error, setError] = useState<string | null>(null);
  const [selectedImage, setSelectedImage] = useState<AnimalImage | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [settingPrimaryId, setSettingPrimaryId] = useState<number | null>(null);
  const [imageErrors, setImageErrors] = useState<Set<number>>(new Set());
  const [selectedImages, setSelectedImages] = useState<Set<number>>(new Set());

  const markImageError = useCallback((imageId: number) => {
    setImageErrors((prev) => {
      const next = new Set(prev);
      next.add(imageId);
      return next;
    });
  }, []);

  const fetchImages = useCallback(async () => {
    if (!animalId || animalId <= 0) {
      setError('ID de animal inválido');
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const response = await animalImageService.getAnimalImages(animalId);
      if (response.success) {
        setImages(response.data.images || []);
      } else {
        setImages([]);
        if (response.errorCode !== 'NOT_FOUND') {
          setError(response.message || 'Error al cargar imágenes');
        }
      }
    } catch (err: any) {
      if (err.response?.status === 404) {
        setImages([]);
        setError(null);
      } else {
        setError(
          err.response?.data?.message || err.message || 'Error al cargar imágenes'
        );
      }
    } finally {
      setLoading(false);
    }
  }, [animalId]);

  useEffect(() => {
    if (initialImages && refreshTrigger === 0) {
      setLoading(false);
      return;
    }
    fetchImages();
  }, [fetchImages, refreshTrigger, initialImages]);

  useEffect(() => {
    if (initialImages) {
      setImages(initialImages);
      setLoading(false);
    }
  }, [initialImages]);

  useEffect(() => {
    const handler = (e: Event) => {
      const detail = (e as CustomEvent).detail as
        | { animalId?: number; uploaded?: any[] }
        | undefined;
      if (!detail || detail.animalId === animalId) {
        setTimeout(fetchImages, 0);
        if (detail?.uploaded?.length) {
          setTimeout(fetchImages, 800);
          setTimeout(fetchImages, 1600);
        }
      }
    };
    window.addEventListener('animal-images:updated', handler as EventListener);
    return () => {
      window.removeEventListener('animal-images:updated', handler as EventListener);
    };
  }, [animalId, fetchImages]);

  const handleSetPrimary = useCallback(
    async (imageId: number) => {
      setSettingPrimaryId(imageId);
      setError(null);
      try {
        await animalImageService.setPrimaryImage(imageId);
        setImages((prev) =>
          prev.map((img) => ({
            ...img,
            is_primary: img.id === imageId,
          }))
        );
        onGalleryUpdate?.();
        showToast('Imagen principal establecida correctamente', 'success');
      } catch (err: any) {
        const errorMessage =
          err.response?.data?.message ||
          err.message ||
          'Error al establecer imagen principal';
        setError(errorMessage);
        showToast(errorMessage, 'error');
      } finally {
        setSettingPrimaryId(null);
      }
    },
    [onGalleryUpdate, showToast]
  );

  const handleDelete = useCallback(
    async (image: AnimalImage) => {
      const imageId = getAnimalImageId(image);
      if (imageId === null) {
        const fallbackMessage =
          'No se encontró un identificador válido para esta imagen.';
        setError(fallbackMessage);
        showToast(fallbackMessage, 'error');
        return;
      }

      const label = formatAnimalImageName(image);
      if (!confirm(`¿Está seguro de eliminar ${label}?`)) {
        return;
      }

      setDeletingId(imageId);
      setError(null);
      try {
        await animalImageService.deleteImage(imageId);
        setImages((prev) =>
          prev.filter((img) => getAnimalImageId(img) !== imageId)
        );
        onGalleryUpdate?.();
        showToast('Imagen eliminada correctamente', 'success');
        setTimeout(() => {
          window.dispatchEvent(
            new CustomEvent('animal-images:updated', { detail: { animalId } })
          );
        }, 0);
      } catch (err: any) {
        const status = err?.response?.status;
        const errorMessage =
          err?.message ||
          err?.response?.data?.message ||
          'No se pudo eliminar la imagen. Intenta nuevamente.';
        if (err?.code === 'AUTH_REQUIRED') {
          const authMessage =
            errorMessage ||
            'Tu sesión expiró. Vuelve a iniciar sesión para administrar las imágenes.';
          setError(authMessage);
          showToast(authMessage, 'error');
        } else {
          setError(errorMessage);
          showToast(
            status && status >= 500
              ? 'El servidor no pudo eliminar la imagen en este momento.'
              : errorMessage,
            'error'
          );
        }
      } finally {
        setDeletingId(null);
      }
    },
    [animalId, onGalleryUpdate, showToast]
  );

  const handleImageSelect = useCallback(
    (image: AnimalImage, isSelected: boolean) => {
      if (!allowMultipleSelection) return;
      const imageId = getAnimalImageId(image);
      if (imageId === null) return;
      setSelectedImages((prev) => {
        const next = new Set(prev);
        if (isSelected) next.add(imageId);
        else next.delete(imageId);
        return next;
      });
    },
    [allowMultipleSelection]
  );

  useEffect(() => {
    if (onSelectionChange && allowMultipleSelection) {
      const selectedList = images.filter((img) => {
        const imgId = getAnimalImageId(img);
        return imgId !== null && selectedImages.has(imgId);
      });
      onSelectionChange(selectedList);
    }
  }, [selectedImages, images, onSelectionChange, allowMultipleSelection]);

  return {
    images,
    loading,
    error,
    selectedImage,
    setSelectedImage,
    deletingId,
    settingPrimaryId,
    imageErrors,
    markImageError,
    selectedImages,
    handleSetPrimary,
    handleDelete,
    handleImageSelect,
  };
}
