import { useCallback, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  AforoCalculatorModal,
  PastureRestModal,
  PotrerosBoardPage,
} from '@/features/potreros';
import type { FieldResponse } from '@/shared/api/generated/swaggerTypes';
import { FieldsCrudPage } from './fields-page/FieldsCrudPage';
import { FieldsViewSwitcher } from './fields-page/FieldsViewSwitcher';

/**
 * `?view=rotation` muestra el tablero de potreros, que carga su propio
 * inventario completo en lugar de la página paginada del CRUD.
 */
function AdminFieldsPage() {
  const [searchParams] = useSearchParams();
  const [isAforoOpen, setIsAforoOpen] = useState(false);
  const [aforoField, setAforoField] = useState<FieldResponse | null>(null);
  const [isRestModalOpen, setIsRestModalOpen] = useState(false);

  const openAforo = useCallback((field?: FieldResponse | null) => {
    setAforoField(field || null);
    setIsAforoOpen(true);
  }, []);

  const openRestModal = useCallback(() => {
    setIsRestModalOpen(true);
  }, []);

  const viewSwitcher = (
    <FieldsViewSwitcher
      onOpenAforo={() => openAforo(null)}
      onOpenRestModal={openRestModal}
    />
  );

  return (
    <>
      {searchParams.get('view') === 'rotation' ? (
        <PotrerosBoardPage viewSwitcher={viewSwitcher} />
      ) : (
        <FieldsCrudPage
          viewSwitcher={viewSwitcher}
          onOpenAforo={openAforo}
          onOpenRestModal={openRestModal}
        />
      )}

      <AforoCalculatorModal
        isOpen={isAforoOpen}
        onClose={() => setIsAforoOpen(false)}
        initialField={aforoField}
      />

      <PastureRestModal
        isOpen={isRestModalOpen}
        onClose={() => setIsRestModalOpen(false)}
      />
    </>
  );
}

export default AdminFieldsPage;
