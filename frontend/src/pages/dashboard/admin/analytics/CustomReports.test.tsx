import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import CustomReports from './CustomReports';
import * as apiFetchModule from '@/shared/api/apiFetch';

vi.mock('@/widgets/layout/DataScreenHeader', () => ({
  DataScreenHeader: ({ title, description }: { title: React.ReactNode; description: string }) => (
    <header>
      <h1>{title}</h1>
      <p>{description}</p>
    </header>
  ),
}));

const renderWithQuery = (ui: React.ReactElement) => {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
};

const samplePayload = {
  metadata: {
    user: 'Administrador Prueba',
    generated_at: '2026-12-26T15:00:00Z',
  },
  report: {
    summary: {
      total_animales: 120,
      balance_cop: 4500000,
    },
    details: {
      inventario_animales: {
        estados: { vivo: 110, vendido: 10 },
        sexo: { machos_vivos: 40, hembras_vivas: 70 },
      },
      distribucion_razas: { Brahman: 60, Holstein: 50 },
      historial_salud: {
        total_vacunaciones: 8,
        total_tratamientos: 3,
        ultimos_tratamientos: [],
      },
      inventario_insumos: {
        total_lotes: 2,
        unidades_disponibles: 50,
        bajo_stock: 1,
        vencidos: 0,
        lotes: [
          {
            producto: 'Vitamina B',
            lote: 'L-001',
            cantidad: 10,
            unidad: 'frascos',
            vencimiento: '2027-01-01',
            estado: 'Disponible',
          },
        ],
      },
      agrupaciones: {
        raza: { Brahman: 60 },
      },
    },
  },
};

describe('CustomReports', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('renderiza encabezado completo en modo standalone y omite encabezado en modo embedded', () => {
    const { unmount } = renderWithQuery(<CustomReports />);
    expect(screen.getByText(/Configuración del Reporte/i)).toBeInTheDocument();
    expect(screen.getByText(/Personalizados/i)).toBeInTheDocument();
    expect(screen.getByText('Inventario')).toBeInTheDocument();
    unmount();

    renderWithQuery(<CustomReports embedded />);
    expect(screen.queryByRole('heading', { name: /Reportes Personalizados/i })).not.toBeInTheDocument();
    expect(screen.getByText(/Configuración Seleccionada/i)).toBeInTheDocument();
  });

  it('valida que al menos una métrica esté seleccionada antes de permitir generar', () => {
    renderWithQuery(<CustomReports embedded />);
    const animalsCheckbox = screen.getByRole('checkbox', { name: /Animales/i });
    fireEvent.click(animalsCheckbox);

    expect(
      screen.getByText(/Selecciona al menos una métrica para generar el reporte/i)
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Generar Reporte Analítico/i })).toBeDisabled();
  });

  it('muestra estado de carga y luego resultados completos al generar un reporte', async () => {
    let resolveFn!: (value: unknown) => void;
    const apiSpy = vi.spyOn(apiFetchModule, 'apiFetch').mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveFn = resolve;
        }) as Promise<any>
    );

    renderWithQuery(<CustomReports embedded />);
    fireEvent.click(screen.getByRole('button', { name: '3 meses' }));
    fireEvent.click(screen.getByRole('button', { name: 'Raza' }));
    fireEvent.click(screen.getByRole('checkbox', { name: /^Inventario\b/i }));
    fireEvent.click(screen.getByRole('button', { name: /Generar Reporte Analítico/i }));

    expect(await screen.findByText(/Generando Reporte.../i)).toBeInTheDocument();
    expect(apiSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        url: '/analytics/reports/custom',
        method: 'POST',
        data: expect.objectContaining({
          period: '3m',
          metrics: ['animals', 'inventory'],
          groupBy: ['breed'],
        }),
      })
    );

    resolveFn({ data: samplePayload });

    expect(await screen.findByText(/Reporte Generado Exitosamente/i)).toBeInTheDocument();
    expect(screen.getByText('Resultados del Análisis')).toBeInTheDocument();
    expect(screen.getByText('Administrador Prueba')).toBeInTheDocument();
    expect(screen.getByText('Vitamina B')).toBeInTheDocument();
    expect(screen.getByText('Machos')).toBeInTheDocument();
    expect(screen.getByText('Hembras')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'JSON' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'CSV' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'PDF' })).toBeInTheDocument();
  });

  it('muestra alerta de error accesible cuando falla la petición', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(apiFetchModule, 'apiFetch').mockRejectedValue(new Error('Fallo simulado del servidor'));

    renderWithQuery(<CustomReports embedded />);
    fireEvent.click(screen.getByRole('button', { name: /Generar Reporte Analítico/i }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('Fallo simulado del servidor');
    });
  });

  it('dispara descargas JSON y CSV sin errores tras generar datos', async () => {
    vi.spyOn(apiFetchModule, 'apiFetch').mockResolvedValue({ data: samplePayload } as any);
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    const createUrlSpy = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:mock');
    const revokeUrlSpy = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});

    renderWithQuery(<CustomReports embedded />);
    fireEvent.click(screen.getByRole('button', { name: /Generar Reporte Analítico/i }));

    fireEvent.click(await screen.findByRole('button', { name: 'JSON' }));
    fireEvent.click(screen.getByRole('button', { name: 'CSV' }));

    expect(clickSpy).toHaveBeenCalledTimes(2);
    expect(createUrlSpy).toHaveBeenCalledTimes(1);
    expect(revokeUrlSpy).toHaveBeenCalledTimes(1);
  });
});
