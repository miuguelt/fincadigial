import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ChatWidget } from './ChatWidget';
import { openFloatingChat } from '@/features/chat/model/floatingChat';

const showToastMock = vi.fn();
const getContactsMock = vi.fn();
const getUnreadCountMock = vi.fn();
const loadHistoryMock = vi.fn();
const markAsReadMock = vi.fn();
const sendMock = vi.fn();

const mockUser = { id: 1, fullname: 'Carlos Ruiz' };

vi.mock('@/features/auth/model/useAuth', () => ({
  useAuth: () => ({ user: mockUser }),
}));

vi.mock('@/app/providers/ToastContext', () => ({
  useToast: () => ({ showToast: showToastMock }),
}));

vi.mock('@/entities/user/api/chat.service', () => ({
  chatService: {
    getContacts: (...args: unknown[]) => getContactsMock(...args),
    getUnreadCount: (...args: unknown[]) => getUnreadCountMock(...args),
    uploadFile: vi.fn(),
  },
}));

vi.mock('@/shared/api/offline/OfflineChatService', () => ({
  OfflineChatService: {
    setCurrentUser: vi.fn(),
    subscribe: vi.fn(() => () => {}),
    getConversation: vi.fn(() => []),
    loadHistory: (...args: unknown[]) => loadHistoryMock(...args),
    loadOlderMessages: vi.fn(async () => ({ hasMore: false })),
    markAsRead: (...args: unknown[]) => markAsReadMock(...args),
    send: (...args: unknown[]) => sendMock(...args),
  },
}));

const mockFieldNode = { probe: { status: 'idle' } };

vi.mock('./FieldNodeSettings', () => ({
  useFieldNode: () => mockFieldNode,
  FieldNodeToggle: () => <div data-testid="field-node-toggle" />,
  FieldNodePanel: () => <div data-testid="field-node-panel" />,
}));

describe('ChatWidget', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getContactsMock.mockResolvedValue({
      data: [
        { id: 2, fullname: 'Ana Gómez', role: 'Veterinaria', email: 'ana@finca.co', unread_count: 2 },
        { id: 3, fullname: 'Luis Pérez', role: 'Operario', email: 'luis@finca.co', unread_count: 0 },
      ],
    });
    getUnreadCountMock.mockResolvedValue({ data: { unread_count: 2 } });
    loadHistoryMock.mockResolvedValue([
      {
        id: 10,
        senderId: 2,
        senderName: 'Ana Gómez',
        recipientId: 1,
        content: 'La vaca 14 necesita revisión',
        status: 'synced',
        createdAt: '2026-12-26T15:00:00Z',
      },
    ]);
    markAsReadMock.mockResolvedValue(undefined);
    sendMock.mockResolvedValue(undefined);
  });

  it('muestra el botón flotante con contador de no leídos y abre la lista de contactos', async () => {
    render(<ChatWidget />);
    await waitFor(() => expect(screen.getByText('2')).toBeInTheDocument());

    fireEvent.click(screen.getByRole('button', { name: 'Abrir chat' }));
    expect(await screen.findByText('Comunicaciones')).toBeInTheDocument();
    expect(await screen.findByText('Ana Gómez')).toBeInTheDocument();
    expect(screen.getByText('Luis Pérez')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Buscar compañero'), { target: { value: 'zzz' } });
    expect(screen.getByText('No se encontraron contactos')).toBeInTheDocument();
  });

  it('abre conversación vía openFloatingChat, muestra role="log" y permite enviar mensaje', async () => {
    render(<ChatWidget hideToggleButton />);

    act(() => {
      openFloatingChat({ id: 2, fullname: 'Ana Gómez', role: 'Veterinaria', unread_count: 2 });
    });

    const log = await screen.findByRole('log', { name: /Conversación con Ana Gómez/i });
    expect(log).toBeInTheDocument();
    expect(await screen.findByText('La vaca 14 necesita revisión')).toBeInTheDocument();

    const input = screen.getByLabelText('Escribe un mensaje');
    fireEvent.change(input, { target: { value: 'En camino' } });
    fireEvent.click(screen.getByRole('button', { name: 'Enviar mensaje' }));

    await waitFor(() => {
      expect(sendMock).toHaveBeenCalledWith(1, 'Carlos Ruiz', 2, 'En camino', undefined);
    });
  });
});
