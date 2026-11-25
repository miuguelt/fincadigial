import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { AnimalOverviewTab } from './AnimalOverviewTab';

vi.mock('recharts', () => {
  const MockContainer = ({ children }: any) => <div data-testid="recharts-responsive">{children}</div>;
  const MockChart = ({ children }: any) => <div data-testid="recharts-chart">{children}</div>;
  const Empty = () => null;
  return {
    ResponsiveContainer: MockContainer,
    ComposedChart: MockChart,
    BarChart: MockChart,
    Area: Empty,
    Line: Empty,
    Bar: Empty,
    Cell: Empty,
    XAxis: Empty,
    YAxis: Empty,
    CartesianGrid: Empty,
    Tooltip: Empty,
  };
});

vi.mock('../AlertsSection', () => ({
  AlertsSection: () => <div data-testid="alerts-section" />,
}));

vi.mock('../LivestockTagWidget', () => ({
  LivestockTagWidget: () => <div data-testid="livestock-tag" />,
}));

describe('AnimalOverviewTab', () => {
  const baseAnimal = {
    id: 42,
    record: 'TERNERO-042',
    sex: 'Macho',
    status: 'Vivo',
    weight: 58,
    age_in_months: 2,
    age_in_days: 60,
    is_adult: false,
    birth_date: '2026-09-25',
    idFather: 11,
    idMother: 22,
    pending_alerts_count: 0,
  };

  it('muestra los 4 KPIs esenciales, los 2 gráficos Recharts con 1 solo registro y genealogía compacta', () => {
    const onFatherClick = vi.fn();
    const onMotherClick = vi.fn();
    const onRegisterWeight = vi.fn();

    render(
      <AnimalOverviewTab
        animal={baseAnimal}
        breedLabel="Holstein"
        fatherLabel="TORO-011"
        motherLabel="VACA-022"
        currentPotreroName="Potrero La Palma"
        bentoDaysInField={12}
        controls={[{ checkup_date: '2026-11-20', weight: 58 }]}
        diseases={[]}
        healthAlerts={[]}
        bentoGdpStats={null}
        onFatherClick={onFatherClick}
        onMotherClick={onMotherClick}
        onRegisterWeight={onRegisterWeight}
        formatDate={(d) => d}
      />
    );

    // 4 KPIs esenciales
    const kpis = screen.getByTestId('overview-hero-kpis');
    expect(kpis).toHaveTextContent('Peso Actual');
    expect(kpis).toHaveTextContent('58 kg');
    expect(kpis).toHaveTextContent('Edad y Etapa');
    expect(kpis).toHaveTextContent('2 meses');
    expect(kpis).toHaveTextContent('Potrero Actual');
    expect(kpis).toHaveTextContent('Potrero La Palma');
    expect(kpis).toHaveTextContent('12 días de permanencia');
    expect(kpis).toHaveTextContent('Último Control / GDP');

    // Bento de 2 gráficos siempre visibles incluso con 1 registro
    expect(screen.getByTestId('overview-charts-bento')).toBeInTheDocument();
    expect(screen.getByTestId('growth-reference-chart-card')).toHaveTextContent('1 pesaje');
    expect(screen.getByTestId('health-score-chart-card')).toHaveTextContent('Score de Salud y Bienestar');

    // No deben existir las tarjetas duplicadas antiguas
    expect(screen.queryByText('Rendimiento y Métricas 360°')).not.toBeInTheDocument();

    // Genealogía compacta interactiva
    const genealogy = screen.getByTestId('overview-genealogy-block');
    expect(genealogy).toHaveTextContent('TORO-011');
    expect(genealogy).toHaveTextContent('VACA-022');
    fireEvent.click(screen.getByText('TORO-011'));
    expect(onFatherClick).toHaveBeenCalledWith(11);
    fireEvent.click(screen.getByText('VACA-022'));
    expect(onMotherClick).toHaveBeenCalledWith(22);
  });
});
