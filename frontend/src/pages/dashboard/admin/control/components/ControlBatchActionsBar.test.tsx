import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { ControlBatchActionsBar } from './ControlBatchActionsBar';
import { controlService } from '@/entities/control/api/control.service';

vi.mock('@/entities/control/api/control.service', () => ({
  controlService: {
    delete: vi.fn(),
  },
}));

vi.mock('@/shared/utils/dataRefresh', () => ({
  emitDataRefresh: vi.fn(),
}));

describe('ControlBatchActionsBar', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('no renderiza nada cuando no hay elementos seleccionados', () => {
    const { container } = render(
      <ControlBatchActionsBar selectedIds={[]} clearSelection={vi.fn()} />,
    );
    expect(container.firstChild).toBeNull();
  });

  it('muestra el conteo en singular y plural correctamente', () => {
    const { rerender } = render(
      <ControlBatchActionsBar selectedIds={[1]} clearSelection={vi.fn()} />,
    );
    expect(screen.getByText('1 revisión seleccionada')).toBeInTheDocument();

    rerender(
      <ControlBatchActionsBar selectedIds={[1, 2, 3]} clearSelection={vi.fn()} />,
    );
    expect(screen.getByText('3 revisiones seleccionadas')).toBeInTheDocument();
  });

  it('llama clearSelection al hacer clic en Deseleccionar', () => {
    const clearSelection = vi.fn();
    render(
      <ControlBatchActionsBar selectedIds={[10, 20]} clearSelection={clearSelection} />,
    );
    fireEvent.click(screen.getByRole('button', { name: /deseleccionar/i }));
    expect(clearSelection).toHaveBeenCalledTimes(1);
  });

  it('permite cancelar antes de eliminar y elimina tras confirmar', async () => {
    const clearSelection = vi.fn();
    const onDeleted = vi.fn();
    vi.mocked(controlService.delete).mockResolvedValue(undefined as any);

    render(
      <ControlBatchActionsBar
        selectedIds={[101, 102]}
        clearSelection={clearSelection}
        onDeleted={onDeleted}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: /eliminar seleccionadas/i }));
    expect(screen.getByText('¿Eliminar 2?')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /cancelar/i }));
    expect(controlService.delete).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: /eliminar seleccionadas/i }));
    fireEvent.click(screen.getByRole('button', { name: /sí, eliminar/i }));

    await waitFor(() => {
      expect(controlService.delete).toHaveBeenCalledTimes(2);
      expect(controlService.delete).toHaveBeenCalledWith(101);
      expect(controlService.delete).toHaveBeenCalledWith(102);
      expect(clearSelection).toHaveBeenCalledTimes(1);
      expect(onDeleted).toHaveBeenCalledTimes(1);
    });
  });
});
