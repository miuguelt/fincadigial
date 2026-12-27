import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import AssistedCalvingForm from './AssistedCalvingForm';

const showToast = vi.fn();
const createEvent = vi.fn();
const createOffspring = vi.fn();
const registerCalfAnimal = vi.fn();

vi.mock('@/app/providers/ToastContext', () => ({
  useToast: () => ({ showToast }),
}));

vi.mock('@/entities/animal/model/useAnimals', () => ({
  useAnimals: () => ({
    animals: [
      { id: 10, record: 'V-142', alias: 'Canela', breed: { name: 'Holstein' } },
      { id: 11, record: 'V-205', breed: { name: 'Gyr' } },
    ],
    loading: false,
  }),
}));

vi.mock('@/entities/reproduction/api/reproduction.service', () => ({
  reproductionService: {
    create: (...args: unknown[]) => createEvent(...args),
    createOffspring: (...args: unknown[]) => createOffspring(...args),
    registerCalfAnimal: (...args: unknown[]) => registerCalfAnimal(...args),
  },
}));

describe('AssistedCalvingForm', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    createEvent.mockResolvedValue({ id: 77 });
    createOffspring.mockResolvedValue({ id: 91 });
    registerCalfAnimal.mockResolvedValue({ id: 500 });
  });

  it('permite seleccionar madre, sugerir arete y registrar parto completo', async () => {
    const user = userEvent.setup();
    const onComplete = vi.fn();
    render(<AssistedCalvingForm onComplete={onComplete} />);

    await user.click(screen.getByRole('button', { name: /V-142/i }));
    expect(screen.getByText('Arete #V-142')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Sugerir/i }));
    expect(screen.getByLabelText(/Arete \/ Orejera/i)).toHaveValue('142-1');

    await user.click(
      screen.getByRole('button', { name: /Guardar Registro de Parto/i }),
    );

    await waitFor(() => {
      expect(createEvent).toHaveBeenCalledTimes(1);
    });
    expect(createOffspring).toHaveBeenCalledWith(
      expect.objectContaining({
        birth_event_id: 77,
        sex: 'Hembra',
        alive: true,
        birth_weight: 35,
      }),
    );
    expect(registerCalfAnimal).toHaveBeenCalledWith(
      91,
      expect.objectContaining({ record: '142-1', sex: 'Hembra', weight: 35 }),
    );
    expect(onComplete).toHaveBeenCalledTimes(1);
  });

  it('sincroniza retención placentaria con complicaciones y permite mellizos / mortinato', async () => {
    const user = userEvent.setup();
    render(<AssistedCalvingForm motherId={10} />);

    await user.click(
      screen.getByRole('button', { name: /Placenta expulsada completamente/i }),
    );
    expect(
      screen.getByText('Retención de placenta (Pendiente)'),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Mellizos \(2\)/i }));
    expect(screen.getByText('Cría #1')).toBeInTheDocument();
    expect(screen.getByText('Cría #2')).toBeInTheDocument();

    const stillbirthButtons = screen.getAllByRole('button', {
      name: /Mortinato/i,
    });
    await user.click(stillbirthButtons[1]);
    expect(
      screen.getByText('Pérdida Perinatal Registrada'),
    ).toBeInTheDocument();
  });
});
