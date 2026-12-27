import { apiClient } from '@/shared/api/client';

export type ReportFormat = 'json' | 'csv' | 'xlsx' | 'pdf';
export type ReportType = 'inventory' | 'movements' | 'health';
export type ReportSchema = 'standard' | 'sinigan_v6';

export interface ReportParams {
  date_from?: string;
  date_to?: string;
  format?: ReportFormat;
  schema?: ReportSchema;
  type?: string;
  species?: string;
}

const MIME_BY_FORMAT: Record<ReportFormat, string> = {
  json: 'application/json',
  csv: 'text/csv;charset=utf-8',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  pdf: 'application/pdf',
};

export const regulatoryApi = {
  getInventory: (params: ReportParams) =>
    apiClient.get('/api/v1/regulatory-reports/inventory', { params }),

  getMovements: (params: ReportParams) =>
    apiClient.get('/api/v1/regulatory-reports/movements', { params }),

  getHealth: (params: ReportParams) =>
    apiClient.get('/api/v1/regulatory-reports/health', { params }),

  getFormats: () =>
    apiClient.get('/api/v1/regulatory-reports/formats'),

  downloadReport: async (reportType: ReportType, params: ReportParams) => {
    const format: ReportFormat = params.format || 'csv';
    const response = await apiClient.get(`/api/v1/regulatory-reports/${reportType}`, {
      params: { ...params, format },
      responseType: 'blob',
    });

    const schemaSuffix = params.schema === 'sinigan_v6' ? '_sinigan_v6' : '';
    const date = new Date().toISOString().split('T')[0];
    const blob = new Blob([response.data], {
      type: response.data?.type || MIME_BY_FORMAT[format],
    });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `reporte_${reportType}${schemaSuffix}_${date}.${format}`);
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
  },
};
