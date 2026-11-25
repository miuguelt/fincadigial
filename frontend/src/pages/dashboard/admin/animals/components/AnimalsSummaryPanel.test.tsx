import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
import { AnimalsSummaryPanel } from './AnimalsSummaryPanel';
import { computeAnimalSummary } from '../utils/animalSummary';

vi.mock('recharts', async () => {
  const actual = await vi.importActual<typeof import('recharts')>('recharts');
  return {
    ...actual,
    ResponsiveContainer: ({ children }: { children: ReactNode }) => (
      <div data-testid="recharts-responsive">{children}</div>
    ),
  };
});

describe('AnimalsSummaryPanel', () => {
  it('muestra KPIs, distribuciones y permite colapsar y expandir el panel', () => {
    const summary = computeAnimalSummary([
      {
        id: 1,
        record: 'BOV-01',
        birth_date: '2023-01-01',
        weight: 400,
        breeds_id: 1,
        sex: 'Hembra',
        status: 'Vivo',
        age_in_months: 40,
        is_adult: true,
        health_indicator: 'stable',
        current_field_id: 1,
      },
      {
        id: 2,
        record: 'BOV-02',
        birth_date: '2025-06-01',
        weight: 200,
        breeds_id: 1,
        sex: 'Hembra',
        status: 'Vivo',
        age_in_months: 17,
        is_adult: false,
        health_indicator: 'critical',
        current_field_id: undefined,
      },
    ]);

    render(<AnimalsSummaryPanel summary={summary} />);

    expect(screen.getByText('Resumen del inventario')).toBeInTheDocument();
    expect(screen.getByText('2 animales')).toBeInTheDocument();
    expect(screen.getByText('300 kg')).toBeInTheDocument();
    expect(screen.getByText('Estado sanitario')).toBeInTheDocument();
    expect(screen.getByText('Etapa productiva')).toBeInTheDocument();

    const toggleButton = screen.getByRole('button', { name: /ocultar resumen/i });
    expect(toggleButton).toHaveAttribute('aria-expanded', 'true');

    fireEvent.click(toggleButton);

    expect(screen.getByRole('button', { name: /mostrar resumen/i })).toHaveAttribute(
      'aria-expanded',
      'false'
    );
    expect(screen.queryByText('Estado sanitario')).not.toBeInTheDocument();
    // Los KPIs compactos siguen visibles en el encabezado colapsado
    expect(screen.getByText('2 animales')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /mostrar resumen/i }));
    expect(screen.getByText('Estado sanitario')).toBeInTheDocument();
  });

  it('muestra mensaje claro cuando el inventario está vacío', () => {
    const emptySummary = computeAnimalSummary([]);
    render(<AnimalsSummaryPanel summary={emptySummary} />);

    expect(screen.getByText('0 animales')).toBeInTheDocument();
    expect(
      screen.getByText(/No hay animales cargados para calcular indicadores/i)
    ).toBeInTheDocument();
  });
});
