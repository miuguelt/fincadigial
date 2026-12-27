import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import DiseaseDetailModalContent from './DiseaseDetailModalContent';
import { computeDiseaseAnalytics, filterDiseaseRecords } from './disease-detail-modal/analytics';
import { animalDiseasesService } from '@/entities/animal-disease/api/animalDiseases.service';
import { vaccinesService } from '@/entities/vaccine/api/vaccines.service';

vi.mock('@/entities/animal/ui', () => ({
  AnimalLink: ({ label }: { label: string }) => <span>{label}</span>,
}));

vi.mock('@/entities/user/ui', () => ({
  UserLink: ({ label }: { label: string }) => <span>{label}</span>,
}));

const sampleRecords = [
  {
    id: 1,
    animal_id: 10,
    disease_id: 5,
    status: 'Activo',
    diagnosis_date: '2026-10-10',
    notes: 'Fiebre alta',
    instructor_id: 2,
    animal: { record: 'RES-010' },
    instructor: { fullname: 'Dra. Ana' },
  },
  {
    id: 2,
    animal_id: 11,
    disease_id: 5,
    status: 'En tratamiento',
    diagnosis_date: '2026-11-05',
    notes: 'Antibiótico',
    instructor_id: 2,
    animal: { record: 'RES-011' },
    instructor: { fullname: 'Dra. Ana' },
  },
  {
    id: 3,
    animal_id: 12,
    disease_id: 5,
    status: 'Observación',
    diagnosis_date: '2026-11-20',
    notes: 'Aislada',
    instructor_id: 2,
    animal: { record: 'RES-012' },
    instructor: { fullname: 'Dra. Ana' },
  },
  {
    id: 4,
    animal_id: 13,
    disease_id: 5,
    status: 'Recuperado',
    diagnosis_date: '2026-12-10',
    notes: 'Alta médica',
    instructor_id: 2,
    animal: { record: 'RES-013' },
    instructor: { fullname: 'Dra. Ana' },
  },
] as any[];

const sampleVaccines = [
  { id: 1, name: 'Vacuna Aftosa', type: 'Viral', dosis: '2 ml', vaccination_interval: 180 },
] as any[];

describe('DiseaseDetailModalContent', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(animalDiseasesService, 'getAnimalDiseases').mockResolvedValue({
      data: sampleRecords,
    } as any);
    vi.spyOn(vaccinesService, 'getPaginated').mockResolvedValue({
      data: sampleVaccines,
    } as any);
  });

  it('calcula analítica epidemiológica y filtra reses de forma determinista', () => {
    const stats = computeDiseaseAnalytics(sampleRecords);
    expect(stats.total).toBe(4);
    expect(stats.uniqueAnimals).toBe(4);
    expect(stats.activeTotal).toBe(3);
    expect(stats.recovered).toBe(1);
    expect(stats.recoveryRate).toBe(25);
    expect(stats.severityLevel).toBe('alerta');
    expect(stats.timelineData).toHaveLength(3);

    expect(filterDiseaseRecords(sampleRecords, 'recuperados', '')).toHaveLength(1);
    expect(filterDiseaseRecords(sampleRecords, 'activos', 'RES-011')).toHaveLength(1);
    expect(filterDiseaseRecords(sampleRecords, 'todos', 'inexistente')).toHaveLength(0);
  });

  it('renderiza hero, pestañas accesibles, navega entre vistas y filtra animales', async () => {
    render(
      <MemoryRouter>
        <DiseaseDetailModalContent
          disease={{ id: 5, name: 'Fiebre Aftosa', symptoms: 'Lesiones bucales' } as any}
        />
      </MemoryRouter>
    );

    expect(screen.getByText('Fiebre Aftosa')).toBeInTheDocument();
    expect(await screen.findByText(/Alerta Sanitaria \/ Brote/i)).toBeInTheDocument();
    expect(screen.getByRole('tablist', { name: /Secciones de detalle de enfermedad/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: /Reses Diagnosticadas/i }));
    expect(await screen.findByText('RES-010')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Buscar por chapa o notas'), {
      target: { value: 'RES-013' },
    });
    expect(screen.queryByText('RES-010')).not.toBeInTheDocument();
    expect(screen.getByText('RES-013')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: /Manejo & Vacunación/i }));
    await waitFor(() => {
      expect(screen.getByText('Vacuna Aftosa')).toBeInTheDocument();
      expect(screen.getByText(/Protocolo de Bioseguridad Ganadera Recomendado/i)).toBeInTheDocument();
    });
  });

  it('muestra estados vacíos cuando no hay diagnósticos ni vacunas', async () => {
    vi.spyOn(animalDiseasesService, 'getAnimalDiseases').mockResolvedValue({ data: [] } as any);
    vi.spyOn(vaccinesService, 'getPaginated').mockResolvedValue({ data: [] } as any);

    render(
      <MemoryRouter>
        <DiseaseDetailModalContent disease={{ id: 9, name: 'Mastitis' } as any} />
      </MemoryRouter>
    );

    expect(await screen.findByText(/Brote Controlado \(0 Activos\)/i)).toBeInTheDocument();
    expect(screen.getByText(/El ganado se encuentra actualmente libre/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: /Reses Diagnosticadas/i }));
    expect(await screen.findByText('No se encontraron reses registradas')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: /Manejo & Vacunación/i }));
    expect(
      await screen.findByText(/No hay vacunas preventivas asignadas/i)
    ).toBeInTheDocument();
  });
});
