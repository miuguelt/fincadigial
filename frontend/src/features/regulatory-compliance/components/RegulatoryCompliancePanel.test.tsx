import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { RegulatoryCompliancePanel } from './RegulatoryCompliancePanel';
import { regulatoryService } from '@/entities/regulatory';

vi.mock('@/entities/regulatory', () => ({
  regulatoryService: {
    getAlerts: vi.fn(),
    getProfile: vi.fn(),
    upsertProfile: vi.fn(),
    listBrands: vi.fn(),
    createBrand: vi.fn(),
    updateBrand: vi.fn(),
    listRuvCycles: vi.fn(),
    createRuvCycle: vi.fn(),
    updateRuvCycle: vi.fn(),
    listDocuments: vi.fn(),
    uploadDocument: vi.fn(),
    triggerDocumentDownload: vi.fn(),
    deleteDocument: vi.fn(),
    listReconciliationBatches: vi.fn(),
    uploadReconciliationBatch: vi.fn(),
    getReconciliationBatchDetail: vi.fn(),
    resolveReconciliationItem: vi.fn(),
    applyReconciliationBatch: vi.fn(),
  },
}));

describe('RegulatoryCompliancePanel', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(regulatoryService.getAlerts).mockResolvedValue({
      reference_date: '2026-12-26',
      warning_days: 30,
      total: 1,
      blocking: false,
      alerts: [
        {
          code: 'RSPP_EXPIRING',
          severity: 'medium',
          title: 'RSPP próximo a vencer',
          message: 'El registro vence pronto.',
          due_date: '2027-01-10',
          days_remaining: 15,
        },
      ],
    });
    vi.mocked(regulatoryService.getProfile).mockResolvedValue({
      id: 1,
      finca_id: 9,
      finca_name: 'Hacienda Norte',
      rspp_code: '123456789012',
      rspp_status: 'ACTIVO',
    });
    vi.mocked(regulatoryService.upsertProfile).mockResolvedValue({
      id: 1,
      finca_id: 9,
      finca_name: 'Hacienda Norte',
      rspp_code: '987654321098',
      rspp_status: 'ACTIVO',
    });
    vi.mocked(regulatoryService.listDocuments).mockResolvedValue([
      {
        id: 3,
        finca_id: 9,
        doc_type: 'RSPP',
        original_filename: 'rspp_predio.pdf',
        mime_type: 'application/pdf',
        size_bytes: 2048,
        sha256_hash: 'abcdef1234567890abcdef1234567890abcdef1234567890abcdef1234567890',
        uploaded_at: '2026-12-20T10:00:00',
      },
    ]);
    vi.mocked(regulatoryService.triggerDocumentDownload).mockResolvedValue(undefined);
    vi.mocked(regulatoryService.listReconciliationBatches).mockResolvedValue([
      {
        id: 4,
        finca_id: 9,
        source_format: 'CSV',
        status: 'PARSED',
        total_rows: 1,
        matched_count: 0,
        mismatch_count: 1,
        missing_local_count: 0,
        missing_official_count: 0,
      },
    ]);
    vi.mocked(regulatoryService.getReconciliationBatchDetail).mockResolvedValue({
      id: 4,
      finca_id: 9,
      source_format: 'CSV',
      status: 'PARSED',
      total_rows: 1,
      matched_count: 0,
      mismatch_count: 1,
      missing_local_count: 0,
      missing_official_count: 0,
      items: [
        {
          id: 41,
          batch_id: 4,
          row_number: 2,
          official_code: '170000111222333',
          match_status: 'MISMATCH',
          raw_payload: {},
          diff_payload: { weight: { local: 300, official: 320 } },
          resolution: 'PENDING',
        },
      ],
    });
    vi.mocked(regulatoryService.resolveReconciliationItem).mockResolvedValue({
      id: 41,
      batch_id: 4,
      row_number: 2,
      official_code: '170000111222333',
      match_status: 'MISMATCH',
      raw_payload: {},
      diff_payload: { weight: { local: 300, official: 320 } },
      resolution: 'ACCEPT_OFFICIAL',
    });
    vi.mocked(regulatoryService.applyReconciliationBatch).mockResolvedValue({
      id: 4,
      finca_id: 9,
      source_format: 'CSV',
      status: 'APPLIED',
      total_rows: 1,
      matched_count: 0,
      mismatch_count: 1,
      missing_local_count: 0,
      missing_official_count: 0,
      items: [],
      applied_updates: 1,
      created_drafts: 0,
    });
  });

  it('muestra alertas preventivas reales con severidad en español', async () => {
    render(<RegulatoryCompliancePanel />);
    expect(await screen.findByText('RSPP próximo a vencer')).toBeInTheDocument();
    expect(screen.getByText('Media')).toBeInTheDocument();
    expect(screen.getByText(/faltan 15 día/i)).toBeInTheDocument();
  });

  it('carga y actualiza el perfil RSPP validando 12 dígitos', async () => {
    const user = userEvent.setup();
    render(<RegulatoryCompliancePanel />);

    await user.click(screen.getByRole('tab', { name: /perfil rspp/i }));
    const rsppInput = await screen.findByLabelText(/código rspp/i);
    expect(rsppInput).toHaveValue('123456789012');

    await user.clear(rsppInput);
    await user.type(rsppInput, '12345');
    await user.click(screen.getByRole('button', { name: /guardar perfil rspp/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/12 dígitos/i);

    await user.clear(rsppInput);
    await user.type(rsppInput, '987654321098');
    await user.click(screen.getByRole('button', { name: /guardar perfil rspp/i }));
    await waitFor(() => {
      expect(regulatoryService.upsertProfile).toHaveBeenCalledWith(
        expect.objectContaining({ rspp_code: '987654321098' }),
      );
    });
    expect(await screen.findByRole('status')).toHaveTextContent(/guardado/i);
  });

  it('muestra hash SHA-256 abreviado y descarga autenticada en documentos', async () => {
    const user = userEvent.setup();
    render(<RegulatoryCompliancePanel />);

    await user.click(screen.getByRole('tab', { name: /documentos/i }));
    expect(await screen.findByText('rspp_predio.pdf')).toBeInTheDocument();
    expect(screen.getByText(/SHA-256: abcdef12…567890/)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /descargar/i }));
    expect(regulatoryService.triggerDocumentDownload).toHaveBeenCalledWith(
      3,
      'rspp_predio.pdf',
    );
  });

  it('permite resolver y aplicar un lote de conciliación mostrando applied_updates', async () => {
    const user = userEvent.setup();
    render(<RegulatoryCompliancePanel />);

    await user.click(screen.getByRole('tab', { name: /conciliación/i }));
    await user.click(await screen.findByRole('button', { name: /lote #4/i }));

    expect(await screen.findByText(/170000111222333/)).toBeInTheDocument();
    expect(screen.getByText(/nunca|ningún animal/i)).toBeInTheDocument();

    await user.selectOptions(
      screen.getByLabelText(/resolución para fila 2/i),
      'ACCEPT_OFFICIAL',
    );
    await waitFor(() => {
      expect(regulatoryService.resolveReconciliationItem).toHaveBeenCalledWith(
        4,
        41,
        { resolution: 'ACCEPT_OFFICIAL' },
      );
    });

    await user.click(screen.getByRole('button', { name: /aplicar resoluciones/i }));
    expect(await screen.findByRole('status')).toHaveTextContent(
      /1 actualización\(es\) y 0 borrador\(es\)/i,
    );
  });
});
