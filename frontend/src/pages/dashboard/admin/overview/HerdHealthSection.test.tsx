import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import HerdHealthSection from './HerdHealthSection';
import type { OperationalOverviewData } from './useOperationalOverviewData';

const emptyOperationalData: OperationalOverviewData = {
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
};

function renderWithProviders(ui: React.ReactElement) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('HerdHealthSection', () => {
  it('explica que faltan controles cuando no existe evidencia para la tendencia', () => {
    renderWithProviders(
      <HerdHealthSection
        cards={[
          {
            id: 'health_index',
            titulo: 'Índice de Salud',
            valor: 80,
            unidad: '%',
          },
        ]}
        ventanaDias={30}
        trend={[
          { name: 'Sem 1', value: null },
          { name: 'Sem 2', value: null },
          { name: 'Sem 3', value: null },
          { name: 'Sem 4', value: null },
        ]}
        onOpenAnalytics={vi.fn()}
        operationalData={emptyOperationalData}
      />,
    );

    expect(
      screen.getByText('Aún no hay controles suficientes para mostrar una tendencia.'),
    ).toBeInTheDocument();
    expect(screen.getByText(/Registra controles para comenzar/i)).toBeInTheDocument();
    expect(document.querySelector('.recharts-responsive-container')).toBeNull();
  });

  it('no muestra una variación si la API no entrega una comparación', () => {
    renderWithProviders(
      <HerdHealthSection
        cards={[
          {
            id: 'health_index',
            titulo: 'Índice de Salud',
            valor: 80,
            unidad: '%',
          },
        ]}
        trend={[]}
        onOpenAnalytics={vi.fn()}
        operationalData={emptyOperationalData}
      />,
    );

    expect(screen.queryByText('0%')).toBeNull();
  });

  it('usa la ventana entregada por la API en el texto de la tendencia', () => {
    renderWithProviders(
      <HerdHealthSection
        cards={[]}
        ventanaDias={14}
        trend={[{ name: 'Sem 1', value: 70 }, { name: 'Sem 2', value: 75 }]}
        onOpenAnalytics={vi.fn()}
        operationalData={emptyOperationalData}
      />,
    );

    expect(screen.getByText('Evolución de los últimos 14 días')).toBeInTheDocument();
  });
});
