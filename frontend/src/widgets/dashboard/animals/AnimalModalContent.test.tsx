import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { AnimalModalContent } from './AnimalModalContent';

vi.mock('@/app/providers/ToastContext', () => ({
  useToast: () => ({ showToast: vi.fn() }),
}));

vi.mock('./AnimalImageBanner', () => ({
  AnimalImageBanner: () => <div data-testid="animal-image-banner" />,
}));

vi.mock('@/widgets/dashboard/AnimalActionsMenu', () => ({
  AnimalActionsMenu: () => <div data-testid="animal-actions-menu" />,
}));

vi.mock('@/widgets/dashboard/AnimalActionModalInstance', () => ({
  AnimalActionModalInstance: (props: any) => (
    <div data-testid={`action-modal-${props.type}`}>{props.type}</div>
  ),
}));

vi.mock('../treatments/TreatmentSuppliesModal', () => ({
  TreatmentSuppliesModal: () => null,
}));

vi.mock('./tabs', () => ({
  AnimalOverviewTab: () => <div data-testid="tab-overview">Overview</div>,
  AnimalGrowthTab: () => <div data-testid="tab-growth">Growth</div>,
  AnimalMilkTab: () => <div data-testid="tab-milk">Milk</div>,
  AnimalHealthTab: () => <div data-testid="tab-health">Health</div>,
  AnimalReproductionTab: () => <div data-testid="tab-reproduction">Reproduction</div>,
  AnimalPastureTab: () => <div data-testid="tab-pasture">Pasture</div>,
  AnimalFinancesTab: () => <div data-testid="tab-finances">Finances</div>,
  AnimalTimelineTab: () => <div data-testid="tab-timeline">Timeline</div>,
}));

vi.mock('@/entities/genetic-improvement/api/geneticImprovements.service', () => ({
  geneticImprovementsService: { getGeneticImprovements: vi.fn().mockResolvedValue([]) },
}));
vi.mock('@/entities/animal-disease/api/animalDiseases.service', () => ({
  animalDiseasesService: { getAnimalDiseases: vi.fn().mockResolvedValue([]) },
}));
vi.mock('@/entities/animal-field/api/animalFields.service', () => ({
  animalFieldsService: { getAnimalFields: vi.fn().mockResolvedValue([]) },
}));
vi.mock('@/entities/vaccination/api/vaccinations.service', () => ({
  vaccinationsService: { getVaccinations: vi.fn().mockResolvedValue([]) },
}));
vi.mock('@/entities/treatment/api/treatments.service', () => ({
  treatmentsService: { getTreatments: vi.fn().mockResolvedValue([]) },
}));
vi.mock('@/entities/control/api/control.service', () => ({
  controlService: { getControls: vi.fn().mockResolvedValue([]) },
}));
vi.mock('@/entities/animal/api/animalImage.service', () => ({
  animalImageService: { getAnimalImages: vi.fn().mockResolvedValue({ data: { images: [] } }) },
}));
vi.mock('@/entities/reproduction/api/reproduction.service', () => ({
  reproductionService: { getAnimalHistory: vi.fn().mockResolvedValue(null) },
}));
vi.mock('@/entities/milk/api/milk.service', () => ({
  milkService: { getByAnimal: vi.fn().mockResolvedValue([]) },
}));
vi.mock('@/entities/disease/api/disease.service', () => ({
  diseaseService: { getDiseases: vi.fn().mockResolvedValue({ data: [] }) },
}));
vi.mock('@/entities/field/api/field.service', () => ({
  fieldService: { getFields: vi.fn().mockResolvedValue({ data: [] }) },
}));
vi.mock('@/entities/vaccine/api/vaccines.service', () => ({
  vaccinesService: { getVaccines: vi.fn().mockResolvedValue({ data: [] }) },
}));
vi.mock('@/entities/user/api/user.service', () => ({
  usersService: { getUsers: vi.fn().mockResolvedValue({ data: [] }) },
}));

function activateTab(tab: HTMLElement) {
  fireEvent.mouseDown(tab, { button: 0 });
  fireEvent.click(tab);
}

describe('AnimalModalContent - Consolidación de pestañas y acciones rápidas', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  const sampleFemale = {
    id: 7,
    record: 'VACA-007',
    sex: 'Hembra',
    status: 'Vivo',
    weight: 410,
  } as any;

  it('renderiza exactamente las 5 pestañas consolidadas y permite navegar entre ellas', async () => {
    render(
      <AnimalModalContent
        animal={sampleFemale}
        breedLabel="Jersey"
        fatherLabel="TORO-1"
        motherLabel="VACA-2"
      />
    );

    const tabs = screen.getAllByRole('tab');
    expect(tabs).toHaveLength(5);
    expect(screen.getByRole('tab', { name: /Resumen/i })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /Crecimiento y Leche/i })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /Sanidad y Reproducción/i })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /Potreros/i })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /Finanzas y Bitácora/i })).toBeInTheDocument();

    // Navegar a Crecimiento y Leche (hembra muestra ambos subcomponentes)
    activateTab(screen.getByRole('tab', { name: /Crecimiento y Leche/i }));
    await waitFor(() => {
      expect(screen.getByTestId('tab-growth')).toBeInTheDocument();
      expect(screen.getByTestId('tab-milk')).toBeInTheDocument();
    });

    // Navegar a Sanidad y Reproducción
    activateTab(screen.getByRole('tab', { name: /Sanidad y Reproducción/i }));
    await waitFor(() => {
      expect(screen.getByTestId('tab-health')).toBeInTheDocument();
      expect(screen.getByTestId('tab-reproduction')).toBeInTheDocument();
    });

    // Navegar a Potreros
    activateTab(screen.getByRole('tab', { name: /Potreros/i }));
    await waitFor(() => {
      expect(screen.getByTestId('tab-pasture')).toBeInTheDocument();
    });

    // Navegar a Finanzas y Bitácora
    activateTab(screen.getByRole('tab', { name: /Finanzas y Bitácora/i }));
    await waitFor(() => {
      expect(screen.getByTestId('tab-finances')).toBeInTheDocument();
      expect(screen.getByTestId('tab-timeline')).toBeInTheDocument();
    });
  });

  it('conecta la barra de acciones rápidas con openCreateModal', async () => {
    render(
      <AnimalModalContent
        animal={sampleFemale}
        breedLabel="Jersey"
        fatherLabel="TORO-1"
        motherLabel="VACA-2"
      />
    );

    fireEvent.click(screen.getByRole('button', { name: /^Pesar$/i }));
    await waitFor(() => {
      expect(screen.getByTestId('action-modal-control')).toBeInTheDocument();
    });
  });
});
