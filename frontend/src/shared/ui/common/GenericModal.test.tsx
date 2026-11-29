import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { GenericModal } from './GenericModal';
import { Modal, ModalHeader, ModalBody, ModalFooter } from './UnifiedModal';

describe('GenericModal Keyboard Navigation', () => {
  it('navega al registro anterior y siguiente con las teclas de flecha (ArrowLeft y ArrowRight)', () => {
    const onNavigatePrevious = vi.fn();
    const onNavigateNext = vi.fn();

    render(
      <GenericModal
        isOpen={true}
        onOpenChange={vi.fn()}
        title="Expediente del Animal #101"
        enableNavigation={true}
        hasPrevious={true}
        hasNext={true}
        onNavigatePrevious={onNavigatePrevious}
        onNavigateNext={onNavigateNext}
      >
        <div>Contenido del animal</div>
      </GenericModal>
    );

    expect(screen.getByText('Expediente del Animal #101')).toBeInTheDocument();

    // Simular flecha izquierda
    fireEvent.keyDown(document, { key: 'ArrowLeft', code: 'ArrowLeft', keyCode: 37 });
    expect(onNavigatePrevious).toHaveBeenCalledTimes(1);

    // Simular flecha derecha
    fireEvent.keyDown(document, { key: 'ArrowRight', code: 'ArrowRight', keyCode: 39 });
    expect(onNavigateNext).toHaveBeenCalledTimes(1);
  });

  it('permite navegación con Alt + Flecha incluso dentro de campos de formulario', () => {
    const onNavigatePrevious = vi.fn();
    const onNavigateNext = vi.fn();

    render(
      <GenericModal
        isOpen={true}
        onOpenChange={vi.fn()}
        title="Formulario de Control"
        enableNavigation={true}
        hasPrevious={true}
        hasNext={true}
        onNavigatePrevious={onNavigatePrevious}
        onNavigateNext={onNavigateNext}
      >
        <input data-testid="test-input" defaultValue="Texto de prueba" />
      </GenericModal>
    );

    const input = screen.getByTestId('test-input');
    input.focus();

    // Flecha izquierda simple dentro de input NO debe disparar navegación (para permitir mover el cursor de texto)
    fireEvent.keyDown(document, { key: 'ArrowLeft', code: 'ArrowLeft', keyCode: 37 });
    expect(onNavigatePrevious).not.toHaveBeenCalled();

    // Alt + Flecha izquierda dentro de input SÍ debe disparar navegación
    fireEvent.keyDown(document, { key: 'ArrowLeft', code: 'ArrowLeft', keyCode: 37, altKey: true });
    expect(onNavigatePrevious).toHaveBeenCalledTimes(1);

    // Alt + Flecha derecha dentro de input SÍ debe disparar navegación
    fireEvent.keyDown(document, { key: 'ArrowRight', code: 'ArrowRight', keyCode: 39, altKey: true });
    expect(onNavigateNext).toHaveBeenCalledTimes(1);
  });

  it('respeta la nueva escala de anchos y respeta size="5xl" incluso cuando se pasa fullWidth', () => {
    const { rerender } = render(
      <GenericModal isOpen={true} onOpenChange={vi.fn()} title="Modal 5XL" size="5xl" fullWidth>
        <div>Contenido</div>
      </GenericModal>
    );

    let dialog = screen.getByRole('dialog');
    expect(dialog.className).toContain('w-[96vw]');
    expect(dialog.className).toContain('sm:w-[94vw]');
    expect(dialog.className).toContain('sm:max-w-[88vw]');
    expect(dialog.className).toContain('xl:max-w-[1400px]');
    expect(dialog.className).not.toContain('sm:max-w-[96vw]');

    rerender(
      <GenericModal isOpen={true} onOpenChange={vi.fn()} title="Modal 2XL" size="2xl">
        <div>Contenido</div>
      </GenericModal>
    );
    dialog = screen.getByRole('dialog');
    expect(dialog.className).toContain('sm:max-w-5xl');

    rerender(
      <GenericModal isOpen={true} onOpenChange={vi.fn()} title="Modal 7XL" size="7xl">
        <div>Contenido</div>
      </GenericModal>
    );
    dialog = screen.getByRole('dialog');
    expect(dialog.className).toContain('sm:max-w-[95vw]');
    expect(dialog.className).toContain('2xl:max-w-[1720px]');

    rerender(
      <GenericModal isOpen={true} onOpenChange={vi.fn()} title="Modal Full" fullWidth>
        <div>Contenido</div>
      </GenericModal>
    );
    dialog = screen.getByRole('dialog');
    expect(dialog.className).toContain('sm:max-w-[96vw]');
  });

  it('aplica contraste blanco en títulos compuestos, evita doble margen derecho en header y compensa padding en body con navegación', () => {
    render(
      <GenericModal
        isOpen={true}
        onOpenChange={vi.fn()}
        title={
          <span className="text-foreground" data-testid="nested-title">
            Potrero El Mirador
          </span>
        }
        headerExtra={<span data-testid="header-extra">ICA</span>}
        allowFullScreenToggle
        enableNavigation
        hasPrevious
        onNavigatePrevious={vi.fn()}
        footer={<button type="button">Guardar</button>}
      >
        <div data-testid="modal-body-child">Cuerpo del potrero</div>
      </GenericModal>
    );

    const titleEl = screen.getByTestId('nested-title').closest('h2');
    expect(titleEl?.className).toContain('text-white');
    expect(titleEl?.className).toContain("[&_*:not([class*='bg-']):not([class*='bg-']_*)]:text-white");

    const extraContainer = screen.getByTestId('header-extra').parentElement;
    expect(extraContainer?.className).not.toContain('mr-9');
    expect(extraContainer?.className).not.toContain('mr-10');

    const bodyWrapper = screen.getByTestId('modal-body-child').parentElement;
    expect(bodyWrapper?.className).toContain('sm:px-14');

    const footerWrapper = screen.getByRole('button', { name: 'Guardar' }).parentElement;
    expect(footerWrapper?.className).toContain('flex-shrink-0');
    expect(footerWrapper?.className).toContain('border-t');
    expect(footerWrapper?.className).toContain('bg-muted/25');
  });

  it('propaga className de ModalBody, ModalFooter, subtitle, themeColor e icon en UnifiedModal', () => {
    render(
      <Modal
        isOpen={true}
        onClose={vi.fn()}
        size="3xl"
        subtitle="Resumen de inventario ganadero"
        themeColor="emerald"
        icon={<span data-testid="custom-icon">🐄</span>}
      >
        <ModalHeader>Historial de Lote</ModalHeader>
        <ModalBody className="flex-1 overflow-hidden p-0">
          <div data-testid="unified-body">Contenido unificado</div>
        </ModalBody>
        <ModalFooter className="flex justify-end px-5 py-3">
          <button type="button">Cerrar historial</button>
        </ModalFooter>
      </Modal>
    );

    expect(screen.getByText('Historial de Lote')).toBeInTheDocument();
    expect(screen.getByText('Resumen de inventario ganadero')).toBeInTheDocument();
    expect(screen.getByTestId('custom-icon')).toBeInTheDocument();

    const dialog = screen.getByRole('dialog');
    expect(dialog.className).toContain('sm:max-w-6xl');

    const bodyWrapper = screen.getByTestId('unified-body').parentElement;
    expect(bodyWrapper?.className).toContain('flex-1');
    expect(bodyWrapper?.className).toContain('overflow-hidden');
    expect(bodyWrapper?.className).toContain('p-0');

    const closeBtn = screen.getByRole('button', { name: 'Cerrar historial' });
    expect(closeBtn.parentElement?.className).toContain('px-5');
    expect(closeBtn.parentElement?.parentElement?.className).toContain('border-t');
  });
});
