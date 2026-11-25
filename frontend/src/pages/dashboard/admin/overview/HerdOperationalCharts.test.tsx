import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import HerdOperationalCharts from './HerdOperationalCharts';
import type { OperationalOverviewData } from './useOperationalOverviewData';

const mockNavigate = vi.fn();

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual<typeof import('react-router-dom')>('react-router-dom');
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  };
});

function renderCharts(data: Partial<OperationalOverviewData>) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <HerdOperationalCharts data={data} />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('HerdOperationalCharts', () => {
  beforeEach(() => {
    mockNavigate.mockReset();
  });

  it('renderiza los 3 gráficos operativos cuando existen datos reales', () => {
    renderCharts({
      milkPoints: [
        { date: '2026-05-10', label: '10 may', liters: 140, records: 10, animals: 8 },
        { date: '2026-05-11', label: '11 may', liters: 155, records: 11, animals: 8 },
      ],
      milkTotalLiters: 295,
      milkAvgDailyLiters: 147.5,
      pasturePoints: [
        { id: 1, name: 'Potrero 1', animals: 18, capacity: 25, occupancyPct: 72 },
        { id: 2, name: 'Potrero 2', animals: 10, capacity: 20, occupancyPct: 50 },
      ],
      totalFields: 4,
      occupiedFields: 2,
      fieldUtilizationPct: 62.2,
      weightTrends: [
        { period: 'Abr', avgWeight: 320 },
        { period: 'May', avgWeight: 334 },
      ],
      gdpSummary: {
        averageDailyGainKg: 0.72,
        bestDailyGainKg: 1.15,
        animalsAnalyzed: 24,
        periodLabel: 'Últimos 30 días',
      },
      isLoading: false,
    });

    expect(screen.getByText('Gráficos Operativos del Ganado')).toBeInTheDocument();
    expect(screen.getByText('Producción de leche')).toBeInTheDocument();
    expect(screen.getByText('Ocupación de potreros')).toBeInTheDocument();
    expect(screen.getByText('Ganancia diaria de peso')).toBeInTheDocument();
    expect(screen.getByText(/Total semana: 295 L/)).toBeInTheDocument();
    expect(screen.getByText('2 de 4 ocupados')).toBeInTheDocument();
    expect(screen.getByText('24 animales analizados')).toBeInTheDocument();
    expect(document.querySelectorAll('.recharts-responsive-container')).toHaveLength(3);
  });

  it('muestra estados vacíos claros cuando no hay registros', () => {
    renderCharts({
      milkPoints: [],
      milkTotalLiters: 0,
      milkAvgDailyLiters: 0,
      pasturePoints: [],
      totalFields: 0,
      occupiedFields: 0,
      fieldUtilizationPct: null,
      weightTrends: [],
      gdpSummary: {
        averageDailyGainKg: null,
        bestDailyGainKg: null,
        animalsAnalyzed: 0,
        periodLabel: null,
      },
      isLoading: false,
    });

    expect(screen.getByText('Sin registros de ordeño recientes')).toBeInTheDocument();
    expect(screen.getByText('Sin potreros registrados')).toBeInTheDocument();
    expect(screen.getByText('Sin controles de peso suficientes')).toBeInTheDocument();
    expect(document.querySelectorAll('.recharts-responsive-container')).toHaveLength(0);
  });

  it('navega a /admin/milk-production, /admin/animals?vista=potreros y /admin/animals desde los accesos de cada tarjeta', () => {
    renderCharts({
      milkPoints: [],
      milkTotalLiters: 0,
      milkAvgDailyLiters: 0,
      pasturePoints: [],
      totalFields: 0,
      occupiedFields: 0,
      fieldUtilizationPct: null,
      weightTrends: [],
      gdpSummary: {
        averageDailyGainKg: null,
        bestDailyGainKg: null,
        animalsAnalyzed: 0,
        periodLabel: null,
      },
      isLoading: false,
    });

    fireEvent.click(screen.getByRole('button', { name: /Ver leche/i }));
    expect(mockNavigate).toHaveBeenCalledWith('/admin/milk-production');

    fireEvent.click(screen.getByRole('button', { name: /Ver potreros/i }));
    expect(mockNavigate).toHaveBeenCalledWith('/admin/animals?vista=potreros');

    fireEvent.click(screen.getByRole('button', { name: /Ver ganado/i }));
    expect(mockNavigate).toHaveBeenCalledWith('/admin/animals');
  });
});
