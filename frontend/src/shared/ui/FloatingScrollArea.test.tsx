import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { FloatingScrollArea } from './FloatingScrollArea';

describe('FloatingScrollArea', () => {
  it('se encoje como pista flexible dentro de contenedores con altura limitada', () => {
    render(
      <FloatingScrollArea data-testid="area" containerClassName="min-h-0 flex-1">
        <p>Contenido largo</p>
      </FloatingScrollArea>,
    );

    const area = screen.getByTestId('area');
    const frame = area.parentElement as HTMLElement;

    /* El marco debe ser una columna flex y el área con scroll su pista
       flexible. Con `h-full` la altura porcentual no se resuelve cuando el
       popover limita su alto con `max-height`, el contenido se desborda y el
       pie queda encima de la lista. */
    expect(frame).toHaveClass('flex', 'flex-col', 'min-h-0');
    expect(area).toHaveClass('flex-1', 'min-h-0', 'overflow-y-auto');
    expect(area).not.toHaveClass('h-full');
  });

  it('bloquea el eje horizontal cuando se desactiva', () => {
    render(
      <FloatingScrollArea data-testid="area" horizontal={false}>
        <p>Contenido</p>
      </FloatingScrollArea>,
    );

    expect(screen.getByTestId('area')).toHaveClass('overflow-x-hidden');
  });

  it('bloquea el eje vertical cuando se desactiva', () => {
    render(
      <FloatingScrollArea data-testid="area" vertical={false}>
        <p>Contenido</p>
      </FloatingScrollArea>,
    );

    expect(screen.getByTestId('area')).toHaveClass('overflow-y-hidden');
  });
});
