import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import QuickMilk from './QuickMilk';

const {
  mockShowToast,
  mockGetAnimals,
  mockApiPost,
  mockEnqueue,
} = vi.hoisted(() => ({
  mockShowToast: vi.fn(),
  mockGetAnimals: vi.fn(),
  mockApiPost: vi.fn(),
  mockEnqueue: vi.fn(),
}));

vi.mock('@/app/providers/ToastContext', () => ({
  useToast: () => ({ showToast: mockShowToast }),
}));

vi.mock('@/shared/hooks/useOnlineStatus', () => ({
  useOnlineStatus: () => ({ isOnline: true, totalOperations: 0 }),
}));

vi.mock('@/shared/api/offline/offlineQueue', () => ({
  offlineQueue: { enqueue: mockEnqueue },
}));

vi.mock('@/entities/animal/api/animal.service', () => ({
  animalsService: { getAnimals: mockGetAnimals },
}));

vi.mock('@/shared/api/client', () => ({
  default: { post: mockApiPost },
}));

vi.mock('@/shared/utils/dataRefresh', () => ({
  emitDataRefresh: vi.fn(),
}));

describe('QuickMilk', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetAnimals.mockResolvedValue([
      { id: 11, record: 'VACA-011', is_lactating: true, breed: { name: 'Holstein' } },
      { id: 12, record: 'VACA-012', is_lactating: true, breed: { name: 'Normando' } },
    ]);
    mockApiPost.mockResolvedValue({ status: 201, data: { id: 99 } });
  });

  it('carga vacas lactantes respetando caché (sin cache_bust) al montar', async () => {
    render(
      <MemoryRouter initialEntries={['/operario/dashboard?quick=milk']}>
        <QuickMilk />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(mockGetAnimals).toHaveBeenCalledWith(
        expect.objectContaining({
          is_lactating: true,
          cache_bust: undefined,
        }),
      );
    });
  });

  it('permite guardar y seguir con otra vaca conservando el formulario abierto', async () => {
    render(
      <MemoryRouter initialEntries={['/operario/dashboard?quick=milk']}>
        <QuickMilk />
      </MemoryRouter>
    );

    const select = await screen.findByLabelText(/¿De qué vaca estás ordeñando\?/i);
    await waitFor(() => {
      expect(screen.getByRole('option', { name: /VACA-011/i })).toBeInTheDocument();
    });

    fireEvent.change(select, { target: { value: '11' } });
    fireEvent.change(screen.getByLabelText(/¿Cuántos litros dio\?/i), { target: { value: '14' } });
    fireEvent.click(screen.getByRole('button', { name: /Guardar y seguir con otra vaca/i }));

    await waitFor(() => {
      expect(mockApiPost).toHaveBeenCalledWith('/milk-production', expect.objectContaining({
        animal_id: 11,
        liters: 14,
        milking_session: 'AM',
      }));
    });

    expect((select as HTMLSelectElement).value).toBe('');
    expect(mockShowToast).toHaveBeenCalledWith(
      expect.stringContaining('Selecciona la siguiente vaca'),
      'success',
    );
  });
});
