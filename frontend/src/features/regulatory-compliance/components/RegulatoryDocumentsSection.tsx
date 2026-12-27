import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileText,
  Loader2,
  Trash2,
  Upload,
} from 'lucide-react';
import { regulatoryService } from '@/entities/regulatory';
import type { RegulatoryDocType, RegulatoryDocument } from '@/entities/regulatory';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { Label } from '@/shared/ui/label';
import {
  DOC_TYPE_LABELS,
  extractRegulatoryError,
  formatFileSize,
  formatSha256Short,
} from '../lib/complianceHelpers';

export const RegulatoryDocumentsSection: React.FC = () => {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [docs, setDocs] = useState<RegulatoryDocument[]>([]);
  const [docType, setDocType] = useState<RegulatoryDocType>('RSPP');
  const [expiresAt, setExpiresAt] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const loadDocs = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setDocs(await regulatoryService.listDocuments());
    } catch (err) {
      setError(extractRegulatoryError(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDocs();
  }, [loadDocs]);

  const handleUpload = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!selectedFile) {
      setError('Selecciona un archivo PDF o imagen (máximo 10 MB).');
      return;
    }
    setUploading(true);
    setError(null);
    setSuccess(null);
    try {
      await regulatoryService.uploadDocument(
        selectedFile,
        docType,
        expiresAt || null,
      );
      setSelectedFile(null);
      setExpiresAt('');
      if (fileRef.current) fileRef.current.value = '';
      setSuccess('Documento cargado en la bóveda privada con hash SHA-256.');
      await loadDocs();
    } catch (err) {
      setError(extractRegulatoryError(err));
    } finally {
      setUploading(false);
    }
  };

  const handleDownload = async (doc: RegulatoryDocument) => {
    setBusyId(doc.id);
    setError(null);
    try {
      await regulatoryService.triggerDocumentDownload(
        doc.id,
        doc.original_filename,
      );
    } catch (err) {
      setError(extractRegulatoryError(err));
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (doc: RegulatoryDocument) => {
    setBusyId(doc.id);
    setError(null);
    setSuccess(null);
    try {
      await regulatoryService.deleteDocument(doc.id);
      setSuccess('Documento eliminado de la vista activa.');
      await loadDocs();
    } catch (err) {
      setError(extractRegulatoryError(err));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-4">
      <form onSubmit={handleUpload} className="p-4 sm:p-5 rounded-2xl border border-border/80 bg-card space-y-3">
        <div className="space-y-0.5">
          <h4 className="text-sm font-bold text-foreground">
            Bóveda documental privada
          </h4>
          <p className="text-xs text-muted-foreground">
            Sube soportes PDF, JPG, PNG o WEBP (máximo 10 MB). Solo se descargan
            con sesión autenticada de tu finca y se registra su integridad
            SHA-256.
          </p>
        </div>
        {error && (
          <div role="alert" className="p-3 rounded-xl border border-rose-300 bg-rose-50 dark:bg-rose-950/30 text-xs text-rose-800 dark:text-rose-200 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}
        {success && (
          <div role="status" className="p-3 rounded-xl border border-emerald-300 bg-emerald-50 dark:bg-emerald-950/30 text-xs text-emerald-900 dark:text-emerald-200 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{success}</span>
          </div>
        )}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <Label htmlFor="doc-type" className="text-xs font-bold">Tipo documental</Label>
            <select id="doc-type" value={docType} onChange={(e) => setDocType(e.target.value as RegulatoryDocType)} className="w-full min-h-[44px] rounded-md border border-input bg-background px-3 text-xs font-semibold">
              {Object.entries(DOC_TYPE_LABELS).map(([key, label]) => (
                <option key={key} value={key}>{label}</option>
              ))}
            </select>
          </div>
          <div>
            <Label htmlFor="doc-expires" className="text-xs font-bold">Vencimiento (opcional)</Label>
            <Input id="doc-expires" type="date" value={expiresAt} onChange={(e) => setExpiresAt(e.target.value)} className="min-h-[44px] text-xs" />
          </div>
          <div>
            <Label htmlFor="doc-file" className="text-xs font-bold">Archivo soporte</Label>
            <Input
              id="doc-file"
              ref={fileRef}
              type="file"
              accept="application/pdf,image/jpeg,image/png,image/webp"
              onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
              className="min-h-[44px] text-xs pt-2"
            />
          </div>
        </div>
        <div className="flex justify-end">
          <Button type="submit" disabled={uploading} className="min-h-[44px] gap-1.5 text-xs font-bold rounded-xl">
            {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
            Subir documento
          </Button>
        </div>
      </form>

      {loading ? (
        <div className="p-8 text-center text-xs text-muted-foreground flex items-center justify-center gap-2 rounded-2xl border border-border bg-card">
          <Loader2 className="w-4 h-4 animate-spin" />
          Cargando bóveda documental...
        </div>
      ) : docs.length === 0 ? (
        <div className="p-8 text-center text-xs text-muted-foreground rounded-2xl border border-dashed border-border">
          Aún no hay documentos cargados en la bóveda privada.
        </div>
      ) : (
        <div className="space-y-2.5">
          {docs.map((doc) => (
            <div key={doc.id} className="p-4 rounded-2xl border border-border bg-card flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div className="flex items-start gap-3 min-w-0">
                <div className="p-2 rounded-xl bg-muted shrink-0">
                  <FileText className="w-4 h-4 text-primary" />
                </div>
                <div className="min-w-0 space-y-0.5">
                  <p className="text-sm font-bold text-foreground break-words">
                    {doc.original_filename}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {DOC_TYPE_LABELS[doc.doc_type] || doc.doc_type} · {formatFileSize(doc.size_bytes)} ·{' '}
                    {doc.uploaded_at ? doc.uploaded_at.slice(0, 10) : 'Sin fecha'}
                  </p>
                  <p
                    className="text-[11px] font-mono text-muted-foreground"
                    title={doc.sha256_hash}
                  >
                    SHA-256: {formatSha256Short(doc.sha256_hash)}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2 shrink-0">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => void handleDownload(doc)}
                  disabled={busyId === doc.id}
                  className="min-h-[44px] gap-1 text-xs font-bold rounded-xl"
                >
                  <Download className="w-3.5 h-3.5" />
                  Descargar
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => void handleDelete(doc)}
                  disabled={busyId === doc.id}
                  aria-label={`Eliminar documento ${doc.original_filename}`}
                  className="min-h-[44px] gap-1 text-xs font-bold text-rose-700 dark:text-rose-300 rounded-xl"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Eliminar
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
