import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { UserHistoryModal } from './UserHistoryModal';
import {
  buildUserTimelineActivities,
  computeUserHistoryStats,
  filterTimelineActivities,
  filterUserRecords,
} from './user-history-modal/buildActivities';

const mockSources = {
  animals: [
    {
      idAnimal: 1,
      record: 'RES-001',
      birth_date: '2026-12-20',
      gender: 'Hembra',
      status: 'Activo',
      breed: { name: 'Holstein', species: { name: 'Bovino' } },
      user: { identification: '1001' },
    },
  ],
  animalDiseases: [
    {
      id: 2,
      diagnosis_date: '2026-12-18',
      status: true,
      disease: { name: 'Mastitis' },
      animal: { record: 'RES-001' },
      instructor: { identification: '1001' },
    },
  ],
  animalFields: [
    {
      id: 3,
      treatment_date: '2026-12-10',
      end_date: null,
      animal: { record: 'RES-001', user: { identification: '1001' } },
      field: { name: 'Potrero Norte' },
    },
  ],
  treatments: [
    {
      id: 4,
      treatment_date: '2026-12-15',
      description: 'Antibiótico',
      animals: { record: 'RES-001', user: { identification: '1001' } },
    },
  ],
  controls: [
    {
      id: 5,
      checkup_date: '2026-12-22',
      healt_status: 'Bueno',
      description: 'Sin novedades',
      animals: { record: 'RES-001', user: { identification: '1001' } },
    },
  ],
  geneticImprovements: [
    {
      id: 6,
      date: '2026-11-01',
      genetic_event_techique: 'Inseminación',
      animal: { record: 'RES-001' },
      user: { identification: '1001' },
    },
  ],
};

vi.mock('@/entities/animal/model/useAnimals', () => ({
  useAnimals: () => ({ animals: mockSources.animals }),
}));
vi.mock('@/entities/animal-disease/model/useAnimalDiseases', () => ({
  useAnimalDiseases: () => ({ animalDiseases: mockSources.animalDiseases }),
}));
vi.mock('@/entities/animal-field/model/useAnimalFields', () => ({
  useAnimalFields: () => ({ animalFields: mockSources.animalFields }),
}));
vi.mock('@/entities/treatment/model/useTreatment', () => ({
  useTreatment: () => ({ treatments: mockSources.treatments }),
}));
vi.mock('@/entities/control/model/useControl', () => ({
  useControls: () => ({ controls: mockSources.controls }),
}));
vi.mock('@/entities/genetic-improvement/model/useGeneticImprovement', () => ({
  useGeneticImprovements: () => ({ geneticImprovements: mockSources.geneticImprovements }),
}));

const baseUser = {
  id: 1,
  identification: '1001',
  fullname: 'Carlos Ruiz',
  email: 'carlos@finca.co',
  role: 'Veterinario',
  status: true,
};

function activateTab(tab: HTMLElement) {
  fireEvent.mouseDown(tab, { button: 0 });
  fireEvent.click(tab);
}

describe('UserHistoryModal', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('filtra fuentes, construye timeline ordenado y calcula estadísticas', () => {
    const records = filterUserRecords(mockSources, '1001');
    const activities = buildUserTimelineActivities(records);
    const stats = computeUserHistoryStats(activities, records);

    expect(activities).toHaveLength(6);
    expect(activities[0].type).toBe('control_performed');
    expect(stats.totalActivities).toBe(6);
    expect(stats.animalsManaged).toBe(1);
    expect(filterTimelineActivities(activities, 'mastitis', 'all', 'all')).toHaveLength(1);
    expect(filterTimelineActivities(activities, '', 'treatment_applied', 'all')).toHaveLength(1);
    expect(filterTimelineActivities(activities, 'inexistente', 'all', 'all')).toHaveLength(0);
  });

  it('renderiza modal, permite filtrar, limpiar y navegar por las 4 pestañas', () => {
    render(<UserHistoryModal user={baseUser} onClose={vi.fn()} />);

    expect(screen.getByText(/Historial - Carlos Ruiz/i)).toBeInTheDocument();
    expect(screen.getByText('6 actividades')).toBeInTheDocument();

    const searchInput = screen.getByLabelText('Buscar actividades y animales');
    fireEvent.change(searchInput, { target: { value: 'zzzz' } });
    expect(
      screen.getByText('No se encontraron actividades que coincidan con los filtros.')
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Limpiar' }));
    expect(screen.getByText('6 actividades')).toBeInTheDocument();

    activateTab(screen.getByRole('tab', { name: 'Animales a Cargo' }));
    expect(screen.getByText('Holstein')).toBeInTheDocument();

    activateTab(screen.getByRole('tab', { name: 'Actividades Médicas' }));
    expect(screen.getByText('Mastitis')).toBeInTheDocument();

    activateTab(screen.getByRole('tab', { name: 'Gestión de Potreros' }));
    expect(screen.getByText('Potrero Norte')).toBeInTheDocument();
  });

  it('muestra estados vacíos cuando el usuario no tiene registros', () => {
    render(
      <UserHistoryModal
        user={{ ...baseUser, identification: '9999', fullname: 'Sin Datos' }}
        onClose={vi.fn()}
      />
    );

    expect(
      screen.getByText('No se encontraron actividades que coincidan con los filtros.')
    ).toBeInTheDocument();

    activateTab(screen.getByRole('tab', { name: 'Animales a Cargo' }));
    expect(screen.getByText('No hay animales asignados a este usuario.')).toBeInTheDocument();

    activateTab(screen.getByRole('tab', { name: 'Actividades Médicas' }));
    expect(screen.getByText('No hay diagnósticos registrados.')).toBeInTheDocument();
    expect(screen.getByText('No hay controles registrados.')).toBeInTheDocument();

    activateTab(screen.getByRole('tab', { name: 'Gestión de Potreros' }));
    expect(screen.getByText('No hay registros de gestión de Potreros.')).toBeInTheDocument();
  });
});
