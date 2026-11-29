import React, { useState } from 'react';

import { bulkDeleteAnimals, type BlockedAnimal } from '@/entities/animal/api/animalBulkDelete.service';
import { Button } from '@/shared/ui/button';
import { GenericModal } from '@/shared/ui/common/GenericModal';
import { IconLoader2, IconTrash } from '@/shared/ui/icons';

interface BatchDeleteModalProps {
  isOpen: boolean;
  onClose: () => void;
  selectedAnimalIds: number[];
  onDeleted: (message: string) => void;
}

interface Resultado {
  deletedIds: number[];
  blocked: BlockedAnimal[];
  message: string;
}

/**
 * Eliminación masiva de animales con el resultado a la vista.
 *
 * Los animales que la base de datos no deja eliminar se listan con su motivo
 * en lugar de perderse en un aviso genérico.
 */
export const BatchDeleteModal: React.FC<BatchDeleteModalProps> = ({
  isOpen,
  onClose,
  selectedAnimalIds,
  onDeleted,
}) => {
  const [loading, setLoading] = useState(false);
  const [resultado, setResultado] = useState<Resultado | null>(null);
  const [error, setError] = useState<string | null>(null);

  const total = selectedAnimalIds.length;

  const handleDelete = async () => {
    setLoading(true);
    setError(null);
    const respuesta = await bulkDeleteAnimals(selectedAnimalIds);
    setLoading(false);

    if (!respuesta.success && respuesta.deletedIds.length === 0 && respuesta.blocked.length === 0) {
      setError(respuesta.message);
      return;
    }

    setResultado({
      deletedIds: respuesta.deletedIds,
      blocked: respuesta.blocked,
      message: respuesta.message,
    });

    if (respuesta.blocked.length === 0) {
      onDeleted(respuesta.message);
    }
  };

  const cerrar = () => {
    const eliminados = resultado?.deletedIds.length ?? 0;
    setResultado(null);
    setError(null);
    if (eliminados > 0 && (resultado?.blocked.length ?? 0) > 0) {
      onDeleted(resultado!.message);
      return;
    }
    onClose();
  };

  return (
    <GenericModal
      isOpen={isOpen}
      onOpenChange={(open) => { if (!open) cerrar(); }}
      size="xl"
      themeColor="red"
      icon={<IconTrash className="h-4 w-4 text-white" />}
      title={resultado ? 'Resultado de la eliminación' : `Eliminar ${total} animal${total === 1 ? '' : 'es'}`}
      subtitle={
        resultado
          ? resultado.message
          : 'Se eliminarán también los registros que dependen de cada animal (controles, tratamientos, vacunaciones, alertas y asignaciones a potreros).'
      }
      description="Confirmación de eliminación masiva de animales del inventario ganadero"
      footer={
        <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 px-5 py-3.5 sm:px-6 bg-background">
          {resultado ? (
            <Button type="button" variant="primary" className="h-10 w-full sm:w-auto px-6" onClick={cerrar}>
              Entendido
            </Button>
          ) : (
            <>
              <Button
                type="button"
                variant="outline"
                className="h-10 w-full sm:w-auto px-5"
                onClick={cerrar}
                disabled={loading}
              >
                Cancelar
              </Button>
              <Button
                type="button"
                variant="destructive"
                className="h-10 w-full sm:w-auto px-5 gap-2"
                onClick={handleDelete}
                disabled={loading || total === 0}
              >
                {loading ? <IconLoader2 className="h-4 w-4 animate-spin" /> : <IconTrash className="h-4 w-4" />}
                Eliminar
              </Button>
            </>
          )}
        </div>
      }
    >
      <div className="space-y-3 rounded-xl border border-border/70 bg-muted/35 p-4 text-sm leading-6 text-muted-foreground">
        {error && <p className="font-medium text-destructive">{error}</p>}

        {!resultado && !error && (
          <p>
            Los animales con producción de leche, eventos reproductivos, tareas o transacciones
            asociadas no se pueden eliminar: la base de datos conserva esa información.
          </p>
        )}

        {resultado && (
          <div className="space-y-3">
            <p className="font-semibold text-foreground">
              Eliminados: {resultado.deletedIds.length} de {total}
            </p>
            {resultado.blocked.map((animal) => (
              <div key={animal.id} className="rounded-lg border border-border/60 bg-background p-3 space-y-1">
                <p className="font-semibold text-foreground">{animal.label}</p>
                <ul className="list-disc pl-5 text-xs space-y-0.5">
                  {animal.blocking.map((dependency) => (
                    <li key={`${animal.id}-${dependency.table ?? dependency.label}`}>
                      {dependency.message}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}
      </div>
    </GenericModal>
  );
};
