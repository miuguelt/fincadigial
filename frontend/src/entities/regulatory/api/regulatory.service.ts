import api, { unwrapApi } from '@/shared/api/client';
import { unwrapArray } from '@/shared/utils/apiUnwrap';
import type {
  ApplyReconciliationBatchResult,
  FarmBrand,
  FarmBrandInput,
  FarmBrandUpdateInput,
  FarmRegulatoryProfile,
  FarmRegulatoryProfileInput,
  RegulatoryAlertsResponse,
  RegulatoryDocType,
  RegulatoryDocument,
  RegulatoryDocumentListParams,
  ResolveReconciliationItemInput,
  RuvCycle,
  RuvCycleInput,
  RuvCycleUpdateInput,
  SiniganReconciliationBatch,
  SiniganReconciliationBatchDetail,
  SiniganReconciliationItem,
} from '../model/types';

function assertOnlineConfirmation(response: { status?: number; data?: any }): void {
  if (
    response.status === 202 ||
    response.data?.__offlineQueued === true ||
    response.data?.queued === true
  ) {
    throw new Error(
      'Esta operación regulatoria requiere conexión en línea con el servidor y no se encola sin conexión.',
    );
  }
}

const SKIP_OFFLINE = { skipOffline: true } as any;

class RegulatoryService {
  private readonly base = '/regulatory';

  // --- Perfil regulatorio (RSPP) ---

  async getProfile(): Promise<FarmRegulatoryProfile | null> {
    const response = await api.get(`${this.base}/profile`, {
      skipErrorToast: true,
    } as any);
    const data = unwrapApi<FarmRegulatoryProfile | null>(response);
    return data ?? null;
  }

  async upsertProfile(
    payload: FarmRegulatoryProfileInput,
  ): Promise<FarmRegulatoryProfile> {
    const response = await api.put(
      `${this.base}/profile`,
      payload,
      SKIP_OFFLINE,
    );
    assertOnlineConfirmation(response);
    return unwrapApi<FarmRegulatoryProfile>(response);
  }

  // --- Hierros / marcas municipales ---

  async listBrands(activeOnly?: boolean): Promise<FarmBrand[]> {
    const response = await api.get(`${this.base}/brands`, {
      params: activeOnly ? { active_only: true } : undefined,
    });
    return unwrapArray<FarmBrand>(response);
  }

  async createBrand(payload: FarmBrandInput): Promise<FarmBrand> {
    const response = await api.post(
      `${this.base}/brands`,
      payload,
      SKIP_OFFLINE,
    );
    assertOnlineConfirmation(response);
    return unwrapApi<FarmBrand>(response);
  }

  async updateBrand(
    brandId: number,
    payload: FarmBrandUpdateInput,
  ): Promise<FarmBrand> {
    const response = await api.patch(
      `${this.base}/brands/${brandId}`,
      payload,
      SKIP_OFFLINE,
    );
    assertOnlineConfirmation(response);
    return unwrapApi<FarmBrand>(response);
  }

  // --- Ciclos de vacunación RUV / APNV ---

  async listRuvCycles(): Promise<RuvCycle[]> {
    const response = await api.get(`${this.base}/ruv-cycles`);
    return unwrapArray<RuvCycle>(response);
  }

  async createRuvCycle(payload: RuvCycleInput): Promise<RuvCycle> {
    const response = await api.post(
      `${this.base}/ruv-cycles`,
      payload,
      SKIP_OFFLINE,
    );
    assertOnlineConfirmation(response);
    return unwrapApi<RuvCycle>(response);
  }

  async updateRuvCycle(
    cycleId: number,
    payload: RuvCycleUpdateInput,
  ): Promise<RuvCycle> {
    const response = await api.patch(
      `${this.base}/ruv-cycles/${cycleId}`,
      payload,
      SKIP_OFFLINE,
    );
    assertOnlineConfirmation(response);
    return unwrapApi<RuvCycle>(response);
  }

  // --- Bóveda privada de documentos regulatorios ---

  async listDocuments(
    params?: RegulatoryDocumentListParams,
  ): Promise<RegulatoryDocument[]> {
    const response = await api.get(`${this.base}/documents`, { params });
    return unwrapArray<RegulatoryDocument>(response);
  }

  async uploadDocument(
    file: File,
    docType: RegulatoryDocType,
    expiresAt?: string | null,
  ): Promise<RegulatoryDocument> {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('doc_type', docType);
    if (expiresAt) formData.append('expires_at', expiresAt);

    const response = await api.post(`${this.base}/documents`, formData, {
      ...SKIP_OFFLINE,
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    assertOnlineConfirmation(response);
    return unwrapApi<RegulatoryDocument>(response);
  }

  async downloadDocumentBlob(docId: number): Promise<Blob> {
    const response = await api.get(`${this.base}/documents/${docId}/download`, {
      responseType: 'blob',
    });
    return response.data as Blob;
  }

  async triggerDocumentDownload(
    docId: number,
    fallbackFilename = `documento_regulatorio_${docId}`,
  ): Promise<void> {
    const blob = await this.downloadDocumentBlob(docId);
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', fallbackFilename);
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
  }

  async deleteDocument(docId: number): Promise<void> {
    const response = await api.delete(
      `${this.base}/documents/${docId}`,
      SKIP_OFFLINE,
    );
    assertOnlineConfirmation(response);
  }

  // --- Alertas preventivas no bloqueantes ---

  async getAlerts(warningDays?: number): Promise<RegulatoryAlertsResponse> {
    const response = await api.get(`${this.base}/alerts`, {
      params: warningDays ? { warning_days: warningDays } : undefined,
      skipErrorToast: true,
    } as any);
    const data = unwrapApi<RegulatoryAlertsResponse | any>(response);
    if (Array.isArray(data)) {
      return { alerts: data };
    }
    return {
      reference_date: data?.reference_date,
      warning_days: data?.warning_days,
      generated_at: data?.generated_at,
      total: data?.total,
      blocking: data?.blocking,
      alerts: Array.isArray(data?.alerts) ? data.alerts : [],
    };
  }

  // --- Lotes de conciliación SINIGAN V6 ---

  async uploadReconciliationBatch(
    file: File,
  ): Promise<SiniganReconciliationBatchDetail> {
    const formData = new FormData();
    formData.append('file', file);

    const response = await api.post(
      `${this.base}/reconciliation/batches`,
      formData,
      {
        ...SKIP_OFFLINE,
        headers: { 'Content-Type': 'multipart/form-data' },
      },
    );
    assertOnlineConfirmation(response);
    return unwrapApi<SiniganReconciliationBatchDetail>(response);
  }

  async listReconciliationBatches(): Promise<SiniganReconciliationBatch[]> {
    const response = await api.get(`${this.base}/reconciliation/batches`);
    return unwrapArray<SiniganReconciliationBatch>(response);
  }

  async getReconciliationBatchDetail(
    batchId: number,
  ): Promise<SiniganReconciliationBatchDetail> {
    const response = await api.get(
      `${this.base}/reconciliation/batches/${batchId}`,
    );
    return unwrapApi<SiniganReconciliationBatchDetail>(response);
  }

  async resolveReconciliationItem(
    batchId: number,
    itemId: number,
    payload: ResolveReconciliationItemInput,
  ): Promise<SiniganReconciliationItem> {
    const response = await api.patch(
      `${this.base}/reconciliation/batches/${batchId}/items/${itemId}`,
      payload,
      SKIP_OFFLINE,
    );
    assertOnlineConfirmation(response);
    return unwrapApi<SiniganReconciliationItem>(response);
  }

  async applyReconciliationBatch(
    batchId: number,
  ): Promise<ApplyReconciliationBatchResult> {
    const response = await api.post(
      `${this.base}/reconciliation/batches/${batchId}/apply`,
      {},
      SKIP_OFFLINE,
    );
    assertOnlineConfirmation(response);
    return unwrapApi<ApplyReconciliationBatchResult>(response);
  }
}

export const regulatoryService = new RegulatoryService();
