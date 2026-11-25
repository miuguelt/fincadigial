import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { AnimalsQuickFilters } from './AnimalsQuickFilters';

describe('AnimalsQuickFilters', () => {
  const counts = {
    all: 12,
    sick: 2,
    no_paddock: 3,
    stale_weight: 4,
  };

  it('renderiza los 4 filtros rápidos con sus contadores y objetivo táctil de 44 px', () => {
    const onSelectFilter = vi.fn();
    render(
      <AnimalsQuickFilters
        activeFilter="all"
        counts={counts}
        onSelectFilter={onSelectFilter}
      />
    );

    const todosBtn = screen.getByRole('button', { name: /todos/i });
    const enfermosBtn = screen.getByRole('button', { name: /enfermos/i });
    const sinPotreroBtn = screen.getByRole('button', { name: /sin potrero/i });
    const sinPesajeBtn = screen.getByRole('button', { name: /sin pesaje reciente/i });

    expect(todosBtn).toHaveAttribute('aria-pressed', 'true');
    expect(enfermosBtn).toHaveAttribute('aria-pressed', 'false');
    expect(todosBtn.className).toContain('h-11');
    expect(enfermosBtn.className).toContain('h-11');
    expect(sinPotreroBtn.className).toContain('h-11');
    expect(sinPesajeBtn.className).toContain('h-11');

    expect(screen.getByText('12')).toBeInTheDocument();
    expect(screen.getByText('2')).toBeInTheDocument();
    expect(screen.getByText('3')).toBeInTheDocument();
    expect(screen.getByText('4')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /reiniciar/i })).not.toBeInTheDocument();
  });

  it('selecciona un filtro al hacer clic y permite reiniciar a Todos', () => {
    const onSelectFilter = vi.fn();
    const { rerender } = render(
      <AnimalsQuickFilters
        activeFilter="all"
        counts={counts}
        onSelectFilter={onSelectFilter}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: /enfermos/i }));
    expect(onSelectFilter).toHaveBeenCalledWith('sick');

    rerender(
      <AnimalsQuickFilters
        activeFilter="sick"
        counts={counts}
        onSelectFilter={onSelectFilter}
      />
    );

    expect(screen.getByRole('button', { name: /enfermos/i })).toHaveAttribute(
      'aria-pressed',
      'true'
    );

    const resetBtn = screen.getByRole('button', { name: /reiniciar/i });
    fireEvent.click(resetBtn);
    expect(onSelectFilter).toHaveBeenCalledWith('all');
  });
});
