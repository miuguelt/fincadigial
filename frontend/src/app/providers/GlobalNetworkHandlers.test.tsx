import { render, act } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { GlobalNetworkHandlers } from './GlobalNetworkHandlers';

const {
  mockShowToast,
  mockUseAuth,
  mockRefetchAllResources,
} = vi.hoisted(() => ({
  mockShowToast: vi.fn(),
  mockUseAuth: vi.fn(),
  mockRefetchAllResources: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('@/app/providers/ToastContext', () => ({
  useToast: () => ({ showToast: mockShowToast }),
}));

vi.mock('@/features/auth/model/useAuth', () => ({
  useAuth: () => mockUseAuth(),
}));

vi.mock('@/shared/hooks/useResource', () => ({
  refetchAllResources: (...args: unknown[]) => mockRefetchAllResources(...args),
}));

vi.mock('@/shared/api/offline/OfflineChatService', () => ({
  OfflineChatService: {
    setCurrentUser: vi.fn(),
    markMessagesRead: vi.fn(),
    receiveFromServer: vi.fn(),
  },
}));

vi.mock('@/lib/events', () => ({
  default: { subscribe: vi.fn(() => () => {}) },
  connectSSE: vi.fn(),
  closeSSE: vi.fn(),
}));

vi.mock('@/lib/eventsBridge', () => ({
  claimLeadership: vi.fn(() => ({ isLeader: false, release: vi.fn() })),
  publishEvent: vi.fn(),
  subscribeBridge: vi.fn(() => () => {}),
}));

describe('GlobalNetworkHandlers', () => {
  beforeEach(() => {
    mockShowToast.mockReset();
    mockRefetchAllResources.mockClear();
  });

  it('no dispara notificaciones ni refetch de red cuando el usuario no está autenticado', async () => {
    mockUseAuth.mockReturnValue({ isAuthenticated: false, user: null });

    render(<GlobalNetworkHandlers />);

    await act(async () => {
      window.dispatchEvent(new Event('offline'));
      window.dispatchEvent(new Event('online'));
    });

    expect(mockShowToast).not.toHaveBeenCalled();
    expect(mockRefetchAllResources).not.toHaveBeenCalled();
  });

  it('notifica y refresca recursos al perder y recuperar conexión con sesión activa', async () => {
    mockUseAuth.mockReturnValue({ isAuthenticated: true, user: { id: 1 } });

    render(<GlobalNetworkHandlers />);

    await act(async () => {
      window.dispatchEvent(new Event('offline'));
    });
    expect(mockShowToast).toHaveBeenCalledWith(
      'Sin conexión. Navegación sin conexión habilitada con datos guardados.',
      'warning',
    );

    await act(async () => {
      window.dispatchEvent(new Event('online'));
    });

    expect(mockRefetchAllResources).toHaveBeenCalledWith({ force: true });
    expect(mockShowToast).toHaveBeenCalledWith(
      'Datos actualizados tras recuperar la red.',
      'success',
    );
  });

  it('muestra aviso al completarse la sincronización offline (offline-queue-synced)', async () => {
    mockUseAuth.mockReturnValue({ isAuthenticated: true, user: { id: 1 } });

    render(<GlobalNetworkHandlers />);

    await act(async () => {
      window.dispatchEvent(new CustomEvent('offline-queue-synced', { detail: { remaining: 0 } }));
    });

    expect(mockShowToast).toHaveBeenCalledWith(
      'Sincronización sin conexión completada. Todo al día.',
      'success',
    );
  });
});
