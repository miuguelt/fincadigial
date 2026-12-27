import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { GSMIAssistantModal } from './GSMIAssistantModal';
import { regulatoryService } from '@/entities/regulatory';
import { animalMovementsService } from '@/entities/animal/api/animalMovements.service';
import { treatmentsService } from '@/entities/treatment/api/treatments.service';

vi.mock('@/entities/regulatory', () => ({
  regulatoryService: {
    getProfile: vi.fn(),
  },
}));

vi.mock('@/entities/animal/api/animalMovements.service', () => ({
  animalMovementsService: {
    registerMovement: vi.fn(),
  },
}));

vi.mock('@/entities/animal/api/animal.service', () => ({
  animalsService: {
    getAnimals: vi.fn().mockResolvedValue({ data: [] }),
  },
}));

vi.mock('@/entities/treatment/api/treatments.service', () => ({
  treatmentsService: {
    getTreatments: vi.fn().mockResolvedValue({ data: [] }),
  },
}));

vi.mock('@/app/providers/ToastContext', () => ({
  useToast: () => ({
    showToast: vi.fn(),
  }),
}));

const sampleAnimals = [
  {
    id: 10,
    record: 'A-10',
    sex: 'Macho',
    weight: 450,
    breed_name: 'Brahman',
    arete_sinigan: '170000123456789',
    official_identity_status: 'UNVERIFIED',
  },
  {
    id: 11,
    record: 'A-11',
    sex: 'Hembra',
    weight: 380,
    breed_name: 'Gyr',
    official_code: '170000987654321',
    official_identity_status: 'VERIFIED',
  },
  {
    id: 12,
    record: 'A-12',
    sex: 'Macho',
    weight: 210,
    breed_name: 'Criollo',
  },
];

describe('GSMIAssistantModal', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(regulatoryService.getProfile).mockResolvedValue({
      id: 1,
      finca_id: 7,
      finca_name: 'Hacienda El Roble',
      rspp_code: '123456789012',
    });
    vi.mocked(treatmentsService.getTreatments).mockResolvedValue({
      data: [
        {
          id: 50,
          animal_id: 10,
          withdrawal_end_date: '2099-12-31',
        },
      ],
    } as any);
  });

  it('inicia sin datos de ejemplo y carga el perfil real del predio', async () => {
    render(
      <GSMIAssistantModal open={true} onClose={vi.fn()} animals={sampleAnimals} />,
    );

    expect(await screen.findByText('Hacienda El Roble')).toBeInTheDocument();
    expect(screen.getByText('123456789012')).toBeInTheDocument();

    const forbiddenDemoStrings = [
      'Finca Villa Luz',
      '050010012345',
      'Frigorífico Central Guadalupe',
      'Medellín, Antioquia',
      '050010098765',
      'Comercializadora de Ganados S.A.S.',
      '900.123.456-7',
      'WOB-456',
      'Carlos Mario Restrepo',
      '71.234.567',
    ];
    const bodyText = document.body.textContent ?? '';
    for (const demo of forbiddenDemoStrings) {
      expect(bodyText).not.toContain(demo);
    }

    expect(
      screen.getByLabelText(/nombre del predio o frigorífico destino/i),
    ).toHaveValue('');
    expect(screen.getByLabelText(/placa del vehículo/i)).toHaveValue('');
  });

  it('muestra etiquetas honestas de DIN/verificación y guarda borradores reales', async () => {
    const user = userEvent.setup();
    vi.mocked(animalMovementsService.registerMovement).mockResolvedValue({
      id: 77,
      animal_id: 10,
      finca_origen_id: 7,
      tipo_movimiento: 'Venta_Traslado_Externo',
      movement_status: 'BORRADOR',
      fecha_movimiento: '2026-12-26',
    });

    render(
      <GSMIAssistantModal open={true} onClose={vi.fn()} animals={sampleAnimals} />,
    );

    await screen.findByText('Hacienda El Roble');
    await user.type(
      screen.getByLabelText(/nombre del predio o frigorífico destino/i),
      'Predio Destino Real',
    );
    await user.type(screen.getByLabelText(/bono de venta/i), 'BV-001');
    await user.click(
      screen.getByRole('button', { name: /continuar a selección de ganado/i }),
    );

    expect(screen.getByText('Sin verificar por el ICA')).toBeInTheDocument();
    expect(screen.getByText('Verificado oficialmente')).toBeInTheDocument();
    expect(screen.getByText('Sin DIN')).toBeInTheDocument();
    expect(screen.queryByText(/Aftosa Vigente/i)).not.toBeInTheDocument();

    await user.click(screen.getByLabelText(/seleccionar animal a-10/i));
    expect(await screen.findByRole('alert')).toHaveTextContent(/retiro activo/i);

    await user.click(screen.getByRole('button', { name: /generar resumen \(1\)/i }));
    await user.click(
      screen.getByRole('button', { name: /guardar borrador en movimientos/i }),
    );

    await waitFor(() => {
      expect(animalMovementsService.registerMovement).toHaveBeenCalledWith(
        expect.objectContaining({
          animal_id: 10,
          movement_status: 'BORRADOR',
          tipo_movimiento: 'Venta_Traslado_Externo',
          finca_destino_externa: 'Predio Destino Real',
          arete_sinigan: '170000123456789',
          bono_venta_numero: 'BV-001',
        }),
      );
    });

    expect(await screen.findByRole('status')).toHaveTextContent(/ID: 77/i);
  });

  it('muestra error explícito cuando falla el guardado del borrador', async () => {
    const user = userEvent.setup();
    vi.mocked(animalMovementsService.registerMovement).mockRejectedValue(
      new Error('Sin conexión con el servidor'),
    );

    render(
      <GSMIAssistantModal open={true} onClose={vi.fn()} animals={sampleAnimals} />,
    );

    await screen.findByText('Hacienda El Roble');
    await user.click(
      screen.getByRole('button', { name: /continuar a selección de ganado/i }),
    );
    await user.click(screen.getByLabelText(/seleccionar animal a-12/i));
    await user.click(screen.getByRole('button', { name: /generar resumen \(1\)/i }));
    await user.click(
      screen.getByRole('button', { name: /guardar borrador en movimientos/i }),
    );

    expect(await screen.findByRole('alert')).toHaveTextContent(
      /no se guardó ningún borrador/i,
    );
  });
});
