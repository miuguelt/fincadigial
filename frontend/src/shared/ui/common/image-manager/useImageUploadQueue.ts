import React, { useCallback, useEffect, useState } from 'react';
import { animalImageService } from '@/entities/animal/api/animalImage.service';
import { useToast } from '@/app/providers/ToastContext';
import {
  MAX_FILES_COUNT,
  validateImageFile,
  type FilePreview,
} from './types';

interface UseImageUploadQueueParams {
  animalId: number;
  onGalleryUpdate?: () => void;
}

export function useImageUploadQueue({
  animalId,
  onGalleryUpdate,
}: UseImageUploadQueueParams) {
  const { showToast } = useToast();
  const [files, setFiles] = useState<FilePreview[]>([]);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [dragActive, setDragActive] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadSuccess, setUploadSuccess] = useState<string | null>(null);

  const processFiles = useCallback(
    (selectedFiles: FileList | File[]) => {
      const fileArray = Array.from(selectedFiles);
      const validFiles: FilePreview[] = [];
      const errors: string[] = [];

      for (const file of fileArray) {
        const validationError = validateImageFile(file);
        if (validationError) {
          errors.push(validationError);
          continue;
        }
        if (files.length + validFiles.length >= MAX_FILES_COUNT) {
          errors.push(`Máximo ${MAX_FILES_COUNT} imágenes permitidas`);
          break;
        }
        validFiles.push({
          file,
          preview: URL.createObjectURL(file),
          id: `${Date.now()}-${Math.random()}`,
        });
      }

      setUploadError(errors.length > 0 ? errors.join('. ') : null);
      if (validFiles.length > 0) {
        setFiles((prev) => [...prev, ...validFiles]);
        setUploadSuccess(null);
      }
    },
    [files.length]
  );

  const handleDrop = useCallback(
    (e: React.DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      e.stopPropagation();
      setDragActive(false);
      if (e.dataTransfer.files?.length > 0) {
        processFiles(e.dataTransfer.files);
      }
    },
    [processFiles]
  );

  const handleDragOver = useCallback((e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
  }, []);

  const handleFileChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      if (e.target.files?.length) {
        processFiles(e.target.files);
      }
    },
    [processFiles]
  );

  const removeFile = useCallback((id: string) => {
    setFiles((prev) => {
      const target = prev.find((f) => f.id === id);
      if (target) URL.revokeObjectURL(target.preview);
      return prev.filter((f) => f.id !== id);
    });
    setUploadError(null);
    setUploadSuccess(null);
  }, []);

  const clearFiles = useCallback((resetSuccess = false) => {
    setFiles((prev) => {
      prev.forEach((f) => URL.revokeObjectURL(f.preview));
      return [];
    });
    setUploadError(null);
    if (resetSuccess) setUploadSuccess(null);
  }, []);

  useEffect(() => {
    return () => {
      files.forEach((f) => URL.revokeObjectURL(f.preview));
    };
  }, [files]);

  const handleUpload = useCallback(async () => {
    if (files.length === 0) {
      setUploadError('Debe seleccionar al menos una imagen');
      return;
    }

    setUploading(true);
    setUploadProgress(0);
    setUploadError(null);
    setUploadSuccess(null);

    try {
      const response = await animalImageService.uploadImages(
        animalId,
        files.map((f) => f.file),
        { onProgress: setUploadProgress }
      );

      if (!response.success) {
        throw new Error(response.message || 'Error al subir imágenes');
      }

      setUploadSuccess(
        `${response.data.total_uploaded} imagen(es) subida(s) exitosamente`
      );
      files.forEach((f) => URL.revokeObjectURL(f.preview));
      setFiles([]);
      setUploadProgress(0);
      onGalleryUpdate?.();
      showToast(
        `✅ ${response.data.total_uploaded} imagen(es) subida(s) correctamente`,
        'success'
      );

      try {
        const detail = { animalId, uploaded: response.data.uploaded };
        window.dispatchEvent(new CustomEvent('animal-images:updated', { detail }));
        setTimeout(() => {
          window.dispatchEvent(new CustomEvent('animal-images:updated', { detail }));
        }, 800);
      } catch (error) {
        if (process.env.NODE_ENV !== 'production') {
          console.warn('[ImageManager] Error emitiendo evento de actualización', error);
        }
      }
    } catch (err: any) {
      const errorMessage = err.message || 'Error al subir imágenes';
      setUploadError(errorMessage);
      showToast(`❌ ${errorMessage}`, 'error');
    } finally {
      setUploading(false);
    }
  }, [files, animalId, onGalleryUpdate, showToast]);

  return {
    files,
    uploading,
    uploadProgress,
    dragActive,
    uploadError,
    uploadSuccess,
    handleDrop,
    handleDragOver,
    handleDragLeave,
    handleFileChange,
    removeFile,
    clearFiles,
    handleUpload,
  };
}
