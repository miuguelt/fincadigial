import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { AnimalQuickActionsBar } from './AnimalQuickActionsBar';

describe('AnimalQuickActionsBar', () => {
  it('renderiza las 4 acciones rápidas y dispara los tipos correctos', () => {
    const onAction = vi.fn();
    render(<AnimalQuickActionsBar onAction={onAction} />);

    fireEvent.click(screen.getByRole('button', { name: /Pesar/i }));
    expect(onAction).toHaveBeenCalledWith('control');

    fireEvent.click(screen.getByRole('button', { name: /Vacunar/i }));
    expect(onAction).toHaveBeenCalledWith('vaccination');

    fireEvent.click(screen.getByRole('button', { name: /Mover de potrero/i }));
    expect(onAction).toHaveBeenCalledWith('animal_field');
  });

  it('permite elegir entre tratamiento y enfermedad desde Tratar / Enfermedad', () => {
    const onAction = vi.fn();
    render(<AnimalQuickActionsBar onAction={onAction} />);

    const healthBtn = screen.getByRole('button', { name: /Tratar \/ Enfermedad/i });
    fireEvent.click(healthBtn);

    expect(screen.getByRole('menu')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('menuitem', { name: /Registrar Tratamiento/i }));
    expect(onAction).toHaveBeenCalledWith('treatment');
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();

    fireEvent.click(healthBtn);
    fireEvent.click(screen.getByRole('menuitem', { name: /Registrar Enfermedad/i }));
    expect(onAction).toHaveBeenCalledWith('animal_disease');
  });
});
