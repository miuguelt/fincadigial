import type { ComponentProps, ReactElement } from 'react';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { AnimalResponse } from '@/shared/api/generated/swaggerTypes';
import { AnimalActionsMenu } from './AnimalActionsMenu';

vi.mock('./AnimalActionModalInstance', () => ({
  AnimalActionModalInstance: ({ type, mode }: { type: string; mode: string }) => (
    <div data-testid="animal-action-modal" data-type={type} data-mode={mode} />
  ),
}));

vi.mock('@/widgets/animals/AnimalExitModal', () => ({
  AnimalExitModal: ({ open }: { open: boolean }) => (open ? <div data-testid="animal-exit-modal" /> : null),
}));

vi.mock('@/widgets/animals/WeaningModal', () => ({
  WeaningModal: ({ open }: { open: boolean }) => (open ? <div data-testid="weaning-modal" /> : null),
}));

const animal = {
  id: 42,
  record: 'Luna 042',
  breed_name: 'Normando',
  sex: 'Hembra',
  age_in_days: 1_948,
} as unknown as AnimalResponse;

async function openMenu(
  props: Partial<ComponentProps<typeof AnimalActionsMenu>> = {},
  wrapper?: (ui: ReactElement) => ReactElement,
) {
  const user = userEvent.setup();
  const target = props.animal ?? animal;
  const label = target.record || `#${target.id}`;
  const ui = <AnimalActionsMenu animal={target} {...props} />;
  const result = render(wrapper ? wrapper(ui) : ui);
  await user.click(screen.getByRole('button', { name: `Abrir acciones de ${label}` }));
  return { user, panel: screen.getByRole('dialog', { name: `Acciones de ${label}` }), ...result };
}

describe('AnimalActionsMenu', () => {
  beforeEach(() => { vi.clearAllMocks(); });

  it('keeps the animal context visible and exposes one accessible section at a time', async () => {
    const { user, panel } = await openMenu();
    const header = within(panel).getByTestId('animal-actions-header');
    const scrollArea = within(panel).getByTestId('animal-actions-scroll');
    const healthSection = within(panel).getByRole('button', { name: 'Salud y bienestar' });
    const productionSection = within(panel).getByRole('button', { name: 'Producción' });

    expect(scrollArea).not.toContainElement(header);
    expect(header).toHaveTextContent('Normando');
    expect(within(panel).queryByRole('button', { name: 'Destetar ternero' })).not.toBeInTheDocument();
    expect(healthSection).toHaveAttribute('aria-expanded', 'true');
    expect(productionSection).toHaveAttribute('aria-expanded', 'false');
    expect(within(panel).getByRole('button', { name: 'Registrar tratamiento' })).toBeVisible();

    await user.click(productionSection);

    expect(healthSection).toHaveAttribute('aria-expanded', 'false');
    expect(productionSection).toHaveAttribute('aria-expanded', 'true');
    expect(within(panel).getByRole('button', { name: 'Ver registros de producción lechera' })).toBeVisible();
  });

  it('offers weaning only when the animal is within the 200–250 day window', async () => {
    const calf = { ...animal, record: 'Ternera 220', age_in_days: 220 } as AnimalResponse;
    await openMenu({ animal: calf });
    expect(screen.getByRole('button', { name: 'Destetar ternero' })).toBeVisible();
  });

  it('closes the panel and opens the selected module action', async () => {
    const { user } = await openMenu();
    await user.click(screen.getByRole('button', { name: 'Registrar tratamiento' }));

    expect(screen.queryByRole('dialog', { name: 'Acciones de Luna 042' })).not.toBeInTheDocument();
    expect(screen.getByTestId('animal-action-modal')).toHaveAttribute('data-type', 'treatment');
    expect(screen.getByTestId('animal-action-modal')).toHaveAttribute('data-mode', 'create');
  });

  it('closes the panel after running an external action', async () => {
    const onOpenHistory = vi.fn();
    const { user } = await openMenu({ onOpenHistory });
    await user.click(screen.getByRole('button', { name: 'Abrir historial completo' }));

    expect(onOpenHistory).toHaveBeenCalledOnce();
    expect(screen.queryByRole('dialog', { name: 'Acciones de Luna 042' })).not.toBeInTheDocument();
  });

  it('keeps wheel scrolling enabled when the menu is nested inside a modal', async () => {
    const blockOuterScroll = (event: Event) => event.preventDefault();
    await openMenu();

    const scrollArea = screen.getByTestId('animal-actions-scroll');
    const scrollLock = scrollArea.parentElement as HTMLElement;
    Object.defineProperties(scrollArea, {
      clientHeight: { configurable: true, value: 300 },
      scrollHeight: { configurable: true, value: 1_000 },
    });
    scrollLock.addEventListener('wheel', blockOuterScroll, { capture: true });

    try {
      const wheelEvent = new WheelEvent('wheel', { bubbles: true, cancelable: true, deltaY: 120 });
      scrollArea.dispatchEvent(wheelEvent);

      expect(wheelEvent.defaultPrevented).toBe(true);
      expect(scrollArea.scrollTop).toBe(120);
    } finally {
      scrollLock.removeEventListener('wheel', blockOuterScroll, { capture: true });
    }
  });

  it('renders bovine glyphs in the header (calf in 200-250 day window, cow otherwise) without Beef', async () => {
    const { rerender } = await openMenu();
    let header = screen.getByTestId('animal-actions-header');

    expect(within(header).getByTestId('animal-glyph-cow')).toBeInTheDocument();
    expect(within(header).queryByTestId('animal-glyph-calf')).not.toBeInTheDocument();
    expect(header.querySelector('.lucide-beef')).toBeNull();

    const calf = { ...animal, record: 'Ternera 200', age_in_days: 200 } as AnimalResponse;
    rerender(<AnimalActionsMenu animal={calf} />);

    header = screen.getByTestId('animal-actions-header');
    expect(within(header).getByTestId('animal-glyph-calf')).toBeInTheDocument();
    expect(within(header).queryByTestId('animal-glyph-cow')).not.toBeInTheDocument();
    expect(header.querySelector('.lucide-beef')).toBeNull();
  });

  it('places quick actions outside the scroll area when available and omits the strip in AnimalCard mode', async () => {
    const calf = { ...animal, record: 'Ternera 220', age_in_days: 220 } as AnimalResponse;
    const { user, panel, unmount } = await openMenu({
      animal: calf, onOpenHistory: vi.fn(), onEditAnimal: vi.fn(), onDeleteAnimal: vi.fn(),
    });
    const scrollArea = within(panel).getByTestId('animal-actions-scroll');
    const quickActions = within(panel).getByTestId('animal-quick-actions');

    expect(scrollArea).not.toContainElement(quickActions);
    expect(within(quickActions).getByRole('button', { name: 'Abrir historial completo' })).toBeVisible();
    expect(within(quickActions).getByRole('button', { name: 'Destetar ternero' })).toBeVisible();
    expect(within(quickActions).getByRole('button', { name: 'Editar animal' })).toBeVisible();
    expect(within(quickActions).getByRole('button', { name: 'Eliminar animal' })).toBeVisible();

    await user.click(within(quickActions).getByRole('button', { name: 'Destetar ternero' }));
    expect(screen.queryByRole('dialog', { name: 'Acciones de Ternera 220' })).not.toBeInTheDocument();
    expect(screen.getByTestId('weaning-modal')).toBeInTheDocument();

    unmount();
    const { panel: cardPanel } = await openMenu();
    expect(within(cardPanel).queryByTestId('animal-quick-actions')).not.toBeInTheDocument();
  });

  it('keeps Registrar salida accessible in a fixed footer outside the scroll area', async () => {
    const { user, panel } = await openMenu();
    const scrollArea = within(panel).getByTestId('animal-actions-scroll');
    const footer = within(panel).getByTestId('animal-actions-footer');
    const exitButton = within(footer).getByRole('button', { name: 'Dar de baja o registrar salida' });

    expect(scrollArea).not.toContainElement(footer);
    expect(scrollArea).toHaveClass('flex-1', 'min-h-0');
    expect(scrollArea.parentElement).toHaveClass('flex', 'flex-col', 'min-h-0');
    expect(exitButton).toBeVisible();

    await user.click(exitButton);
    expect(screen.queryByRole('dialog', { name: 'Acciones de Luna 042' })).not.toBeInTheDocument();
    expect(screen.getByTestId('animal-exit-modal')).toBeInTheDocument();
  });

  it('supports accessible accordion navigation, aria-controls regions, and row list buttons', async () => {
    const { user, panel } = await openMenu({
      onOpenAncestorsTree: vi.fn(), onOpenDescendantsTree: vi.fn(),
    });
    const healthTrigger = within(panel).getByRole('button', { name: 'Salud y bienestar' });
    const geneticsTrigger = within(panel).getByRole('button', { name: 'Genética y linaje' });
    const healthRegionId = healthTrigger.getAttribute('aria-controls');
    const geneticsRegionId = geneticsTrigger.getAttribute('aria-controls');

    expect(healthRegionId).toBeTruthy();
    expect(geneticsRegionId).toBeTruthy();
    expect(document.getElementById(healthRegionId!)).toHaveAttribute('role', 'region');
    expect(document.getElementById(geneticsRegionId!)).toBeNull();

    geneticsTrigger.focus();
    await user.keyboard('{Enter}');

    expect(healthTrigger).toHaveAttribute('aria-expanded', 'false');
    expect(geneticsTrigger).toHaveAttribute('aria-expanded', 'true');
    const geneticsRegion = document.getElementById(geneticsRegionId!);
    expect(geneticsRegion).toHaveAttribute('role', 'region');
    expect(within(geneticsRegion!).getByRole('button', { name: 'Abrir árbol de antepasados' })).toBeVisible();
    expect(within(geneticsRegion!).getByRole('button', { name: 'Abrir árbol de descendientes' })).toBeVisible();

    await user.click(within(geneticsRegion!).getByRole('button', { name: 'Ver mejoras genéticas' }));
    expect(screen.queryByRole('dialog', { name: 'Acciones de Luna 042' })).not.toBeInTheDocument();
    expect(screen.getByTestId('animal-action-modal')).toHaveAttribute('data-type', 'genetic_improvement');
    expect(screen.getByTestId('animal-action-modal')).toHaveAttribute('data-mode', 'list');
  });

  it('handles wheel scroll inside a Radix-style outer scroll-lock wrapper and respects scroll bounds', async () => {
    const outerWheelSpy = vi.fn((event: Event) => event.preventDefault());
    await openMenu({}, (ui) => <div data-testid="modal-scroll-lock">{ui}</div>);
    const modalLock = screen.getByTestId('modal-scroll-lock');
    modalLock.addEventListener('wheel', outerWheelSpy, { capture: true });

    try {
      const scrollArea = screen.getByTestId('animal-actions-scroll');
      Object.defineProperties(scrollArea, {
        clientHeight: { configurable: true, value: 250 },
        scrollHeight: { configurable: true, value: 900 },
      });

      const atTopUp = new WheelEvent('wheel', { bubbles: true, cancelable: true, deltaY: -40 });
      scrollArea.dispatchEvent(atTopUp);
      expect(scrollArea.scrollTop).toBe(0);

      const lineScrollDown = new WheelEvent('wheel', { bubbles: true, cancelable: true, deltaMode: 1, deltaY: 5 });
      scrollArea.dispatchEvent(lineScrollDown);

      expect(lineScrollDown.defaultPrevented).toBe(true);
      expect(scrollArea.scrollTop).toBe(80);
    } finally {
      modalLock.removeEventListener('wheel', outerWheelSpy, { capture: true });
    }
  });
});
