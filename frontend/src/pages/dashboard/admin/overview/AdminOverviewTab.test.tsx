import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AdminOverviewTab } from './AdminOverviewTab';

const mockNavigate = vi.fn();

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual<typeof import('react-router-dom')>('react-router-dom');
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  };
});

vi.mock('@/widgets/dashboard/ExecutiveIntelligence', () => ({
  ExecutiveIntelligence: () => <div data-testid="executive-intelligence">ExecutiveIntelligence</div>,
}));

vi.mock('@/widgets/dashboard/DailyFarmGuide', () => ({
  default: () => <div data-testid="daily-farm-guide">DailyFarmGuide</div>,
}));

vi.mock('@/widgets/dashboard/UpcomingEventsPanel', () => ({
  default: () => <div data-testid="upcoming-events">UpcomingEventsPanel</div>,
}));

vi.mock('@/features/dashboard/model/useCompleteDashboardStats', async () => {
  const actual = await vi.importActual<typeof import('@/features/dashboard/model/useCompleteDashboardStats')>(
    '@/features/dashboard/model/useCompleteDashboardStats',
  );
  return {
    ...actual,
    useCompleteDashboardStats: () => ({
      stats: {
        animales_activos: { valor: 42, cambio_porcentual: 5 },
        alertas_sistema: { valor: 2 },
        campos_registrados: { valor: 6 },
        controles_realizados: { valor: 19 },
      },
      loading: false,
      error: null,
      refetch: vi.fn(),
      lastUpdated: new Date(),
    }),
  };
});

vi.mock('./useOperationalOverviewData', () => ({
  useOperationalOverviewData: () => ({
    milkPoints: [{ date: '2026-05-10', label: '10 may', liters: 180, records: 12, animals: 9 }],
    milkTotalLiters: 180,
    milkAvgDailyLiters: 180,
    pasturePoints: [{ id: 1, name: 'Potrero 1', animals: 14, capacity: 20, occupancyPct: 70 }],
    totalFields: 6,
    occupiedFields: 3,
    fieldUtilizationPct: 70,
    weightTrends: [{ period: 'May', avgWeight: 340 }],
    gdpSummary: {
      averageDailyGainKg: 0.65,
      bestDailyGainKg: 1.05,
      animalsAnalyzed: 15,
      periodLabel: 'Últimos 30 días',
    },
    isLoading: false,
  }),
}));

function renderOverviewTab() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <AdminOverviewTab />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('AdminOverviewTab', () => {
  beforeEach(() => {
    mockNavigate.mockReset();
  });

  it('muestra los KPIs operativos reales y los gráficos del ganado', () => {
    renderOverviewTab();

    expect(screen.getByText('Resumen operativo del ganado')).toBeInTheDocument();
    expect(screen.getByText('Ganado activo')).toBeInTheDocument();
    expect(screen.getByText('Leche semanal')).toBeInTheDocument();
    expect(screen.getByText('Gráficos Operativos del Ganado')).toBeInTheDocument();
  });

  it('permite navegar desde los KPIs hacia /admin/animals, /admin/milk-production y /admin/animals?vista=potreros', () => {
    renderOverviewTab();

    fireEvent.click(screen.getByRole('button', { name: /Ganado activo/i }));
    expect(mockNavigate).toHaveBeenCalledWith('/admin/animals');

    fireEvent.click(screen.getByRole('button', { name: /Leche semanal/i }));
    expect(mockNavigate).toHaveBeenCalledWith('/admin/milk-production');

    fireEvent.click(screen.getByRole('button', { name: /Potreros:/i }));
    expect(mockNavigate).toHaveBeenCalledWith('/admin/animals?vista=potreros');
  });
});
