import React, { useRef } from 'react';
import { AlertCircle, Image as ImageIcon, Upload, X } from 'lucide-react';
import { Alert, AlertDescription } from '@/shared/ui/alert';
import { Button } from '@/shared/ui/button';
import { Progress } from '@/shared/ui/progress';
import { MAX_FILES_COUNT, type FilePreview } from './types';

interface ImageUploadPanelProps {
  files: FilePreview[];
  uploading: boolean;
  uploadProgress: number;
  dragActive: boolean;
  uploadError: string | null;
  uploadSuccess: string | null;
  onClose: () => void;
  onDrop: (e: React.DragEvent<HTMLDivElement>) => void;
  onDragOver: (e: React.DragEvent<HTMLDivElement>) => void;
  onDragLeave: (e: React.DragEvent<HTMLDivElement>) => void;
  onFileChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onRemoveFile: (id: string) => void;
  onClearFiles: (resetSuccess?: boolean) => void;
  onUpload: () => void;
}

export function ImageUploadPanel({
  files,
  uploading,
  uploadProgress,
  dragActive,
  uploadError,
  uploadSuccess,
  onClose,
  onDrop,
  onDragOver,
  onDragLeave,
  onFileChange,
  onRemoveFile,
  onClearFiles,
  onUpload,
}: ImageUploadPanelProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  return (
    <div className="bg-card rounded-lg p-4 border shadow-sm">
      <div className="flex items-center justify-between mb-3">
        <h4 className="text-sm font-bold">Cargar imágenes</h4>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          aria-label="Cerrar panel de carga"
          onClick={onClose}
        >
          <X className="w-4 h-4" />
        </Button>
      </div>

      {/* Zona de drop */}
      <div
        className={`relative border-2 border-dashed rounded-xl p-8 transition-all ${
          dragActive
            ? 'border-primary bg-primary/5 scale-[1.02]'
            : 'border-border hover:border-primary/50 hover:bg-accent/5'
        } ${uploading ? 'opacity-50 pointer-events-none' : ''}`}
        onDrop={onDrop}
        onDragOver={onDragOver}
        onDragLeave={onDragLeave}
      >
        <input
          ref={inputRef}
          type="file"
          multiple
          accept=".jpg,.jpeg,.png,.webp,.gif"
          aria-label="Seleccionar archivos de imagen"
          onChange={onFileChange}
          className="hidden"
          disabled={uploading}
        />

        <div className="flex flex-col items-center justify-center gap-4 text-center">
          <div
            className={`p-4 rounded-full transition-colors ${
              dragActive ? 'bg-primary text-primary-foreground' : 'bg-accent'
            }`}
          >
            <Upload className="w-8 h-8" />
          </div>

          <div>
            <p className="text-lg font-medium mb-1">
              {dragActive
                ? 'Suelta las imágenes aquí'
                : 'Arrastra y suelta imágenes aquí'}
            </p>
            <p className="text-sm text-muted-foreground mb-4">
              o haz clic para seleccionar archivos
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => inputRef.current?.click()}
              disabled={uploading}
            >
              <ImageIcon className="w-4 h-4 mr-2" />
              Seleccionar Imágenes
            </Button>
          </div>

          <p className="text-xs text-muted-foreground">
            JPG, PNG, WEBP, GIF - Máximo 5MB por archivo - Hasta {MAX_FILES_COUNT}{' '}
            imágenes
          </p>
        </div>
      </div>

      {/* Preview de archivos seleccionados */}
      {files.length > 0 && (
        <div className="mt-4 space-y-3">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium">
              {files.length} imagen(es) seleccionada(s)
            </p>
            {!uploading && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => onClearFiles(false)}
              >
                Limpiar todo
              </Button>
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
            {files.map((filePreview) => (
              <div
                key={filePreview.id}
                className="relative group aspect-square rounded-lg overflow-hidden border bg-accent/5"
              >
                <img
                  src={filePreview.preview}
                  alt={filePreview.file.name}
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-black/0 group-hover:bg-black/60 transition-colors flex items-center justify-center">
                  {!uploading && (
                    <Button
                      type="button"
                      variant="destructive"
                      size="icon"
                      aria-label={`Quitar ${filePreview.file.name}`}
                      className="opacity-0 group-hover:opacity-100 transition-opacity"
                      onClick={() => onRemoveFile(filePreview.id)}
                    >
                      <X className="w-4 h-4" />
                    </Button>
                  )}
                </div>
                <div className="absolute bottom-0 left-0 right-0 p-2 bg-gradient-to-t from-black/80 to-transparent">
                  <p className="text-xs text-white fit-clamp">
                    {filePreview.file.name}
                  </p>
                  <p className="text-xs text-white/70">
                    {(filePreview.file.size / 1024).toFixed(0)} KB
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {uploading && (
        <div className="mt-4 space-y-2">
          <div className="flex items-center justify-between text-sm">
            <span>Subiendo imágenes...</span>
            <span className="font-medium">{uploadProgress}%</span>
          </div>
          <Progress value={uploadProgress} className="h-2" />
        </div>
      )}

      {uploadError && (
        <Alert variant="destructive" className="mt-4">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>{uploadError}</AlertDescription>
        </Alert>
      )}

      {uploadSuccess && (
        <Alert className="mt-4 border-success bg-success/10">
          <AlertCircle className="h-4 w-4 text-success" />
          <AlertDescription className="text-success dark:text-success">
            {uploadSuccess}
          </AlertDescription>
        </Alert>
      )}

      {files.length > 0 && !uploading && (
        <div className="flex justify-end gap-2 mt-4">
          <Button
            type="button"
            variant="outline"
            onClick={() => onClearFiles(true)}
          >
            Cancelar
          </Button>
          <Button type="button" onClick={onUpload}>
            <Upload className="w-4 h-4 mr-2" />
            Subir {files.length} Imagen(es)
          </Button>
        </div>
      )}
    </div>
  );
}
