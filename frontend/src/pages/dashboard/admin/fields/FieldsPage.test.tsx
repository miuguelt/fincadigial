import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  INITIAL_FIELD_FORM_DATA,
  validateFieldForm,
} from './fields-page/formConfig';
import {
  computeFieldsHeaderMetrics,
  getFieldCapacityInfo,
  getOccupancyPalette,
  parseArea,
} from './fields-page/helpers';
import { PotreroCard } from './fields-page/PotreroCard';

const setViewModeMock = vi.fn();
let mockViewMode: 'table' | 'cards' = 'cards';
let mockItems: any[] = [];
let mockUserRole = 'Administrador';

vi.mock('@/shared/hooks/useGlobalViewMode', () => ({
  useGlobalViewMode: () => [mockViewMode, setViewModeMock],
}));

vi.mock('@/features/auth/model/useAuth', () => ({
  useAuth: () => ({ userRole: mockUserRole, user: { id: 1 } }),
}));

vi.mock('@/entities/food-type/api/foodTypes.service', () => ({
  foodTypesService: {
    getFoodTypes: vi.fn().mockResolvedValue([
      { id: 10, food_type: 'Kikuyo' },
    ]),
  },
}));

vi.mock('@/entities/field/api/field.service', () => ({
  fieldService: { getAll: vi.fn().mockResolvedValue([]) },
}));

vi.mock('@/widgets/admin-crud', () => ({
  AdminCRUDPage: ({ config }: any) => (
    <div data-testid="mock-crud-page">
      {config.headerLeading}
      {config.customToolbar}
      {config.customHeader}
      {mockItems.length === 0 ? (
        <div>{config.emptyStateMessage}</div>
      ) : (
        mockItems.map((item) => (
          <div key={item.id}>{config.renderCard(item)}</div>
        ))
      )}
    </div>
  ),
}));

vi.mock('@/widgets/analytics/FieldDetailsModal', () => ({
  FieldDetailsModal: ({ isOpen, initialTab }: any) =>
    isOpen ? (
      <div data-testid="field-details-modal">Tab: {initialTab}</div>
    ) : null,
}));

vi.mock('@/widgets/dashboard/FieldActionsMenu', () => ({
  FieldActionsMenu: () => <span>Acciones</span>,
}));

vi.mock('@/features/potreros', () => ({
  PotrerosBoardPage: ({ viewSwitcher }: any) => (
    <div data-testid="rotation-board">
      {viewSwitcher}
      Tablero de rotación
    </div>
  ),
  AforoCalculatorModal: ({ isOpen }: any) =>
    isOpen ? <div data-testid="aforo-modal">Aforo</div> : null,
  PastureRestModal: ({ isOpen }: any) =>
    isOpen ? <div data-testid="rest-modal">Reposo</div> : null,
  getStandardRestDays: () => 30,
}));

const { default: AdminFieldsPage } = await import('./index');

describe('fields-page helpers y validación', () => {
  it('parsea áreas con o sin unidad y calcula capacidad estimada', () => {
    expect(parseArea('71 hectáreas')).toEqual({ value: '71', unit: 'ha' });
    expect(parseArea('3.5')).toEqual({ value: '3.5', unit: 'ha' });
    expect(parseArea('')).toBeNull();

    const estimated = getFieldCapacityInfo(5, '', '4');
    expect(estimated.effectiveCapacity).toBe(8);
    expect(estimated.isEstimated).toBe(true);
    expect(getOccupancyPalette(105, true, 10).label).toBe('Sobrecargado');
  });

  it('valida campos obligatorios y capacidad numérica entera positiva', () => {
    expect(validateFieldForm(INITIAL_FIELD_FORM_DATA)).toBe(
      'El nombre es obligatorio.',
    );
    expect(
      validateFieldForm({
        ...INITIAL_FIELD_FORM_DATA,
        name: 'El Mango',
        area: '3.5',
        capacity: 'abc',
      }),
    ).toBe('La capacidad debe ser un número entero válido (ej: 50).');
    expect(
      validateFieldForm({
        ...INITIAL_FIELD_FORM_DATA,
        name: 'El Mango',
        area: '3.5',
        capacity: '0',
      }),
    ).toBe('La capacidad debe ser mayor a 0.');
    expect(
      validateFieldForm({
        ...INITIAL_FIELD_FORM_DATA,
        name: 'El Mango',
        area: '3.5',
        capacity: '40',
      }),
    ).toBeNull();
  });

  it('calcula métricas del encabezado ignorando potreros inactivos', () => {
    const metrics = computeFieldsHeaderMetrics([
      { id: 1, name: 'Norte', state: 'Disponible', capacity: '10', animal_count: 12 } as any,
      { id: 2, name: 'Sur', state: 'Inactivo', capacity: '50', animal_count: 20 } as any,
    ]);
    expect(metrics.totalFields).toBe(1);
    expect(metrics.totalAnimals).toBe(12);
    expect(metrics.overCapacityCount).toBe(1);
  });
});

describe('AdminFieldsPage y PotreroCard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockViewMode = 'cards';
    mockItems = [];
    mockUserRole = 'Administrador';
  });

  it('renderiza estado vacío y permite abrir modales de aforo y reposo', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <AdminFieldsPage />
      </MemoryRouter>,
    );

    expect(screen.getByText('No hay potreros creados')).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Vista en tabla' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Aforo de Pastos/i }));
    expect(screen.getByTestId('aforo-modal')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Semáforo de Reposo/i }));
    expect(screen.getByTestId('rest-modal')).toBeInTheDocument();
  });

  it('renderiza el tablero de rotación cuando ?view=rotation', () => {
    render(
      <MemoryRouter initialEntries={['/admin/fields?view=rotation']}>
        <AdminFieldsPage />
      </MemoryRouter>,
    );

    expect(screen.getByTestId('rotation-board')).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Vista de rotación' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
  });

  it('renderiza tarjeta de potrero y ejecuta callbacks de detalle, ganado y aforo', async () => {
    const user = userEvent.setup();
    const onVerAnimales = vi.fn();
    const onOpenDetail = vi.fn();
    const onOpenAforo = vi.fn();

    render(
      <PotreroCard
        potrero={
          {
            id: 7,
            name: 'Potrero Alto',
            ubication: 'Sector Norte',
            area: '5 ha',
            capacity: '20',
            animal_count: 8,
            state: 'Disponible',
          } as any
        }
        foodTypeLabel="Kikuyo"
        onVerAnimales={onVerAnimales}
        onOpenDetail={onOpenDetail}
        onOpenAforo={onOpenAforo}
      />,
    );

    await waitFor(() => {
      expect(screen.getByText('Potrero Alto')).toBeInTheDocument();
    });
    expect(screen.getByText('Kikuyo')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Detalle/i }));
    await user.click(screen.getByRole('button', { name: /Ganado \(8\)/i }));
    await user.click(screen.getByRole('button', { name: /Aforar/i }));

    expect(onOpenDetail).toHaveBeenCalledTimes(1);
    expect(onVerAnimales).toHaveBeenCalledTimes(1);
    expect(onOpenAforo).toHaveBeenCalledTimes(1);
  });
});
