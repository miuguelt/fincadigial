import { Plus, PlusCircle, Save } from "lucide-react";
import type { AnimalResponse } from "@/shared/api/generated/swaggerTypes";
import { Button } from "@/shared/ui/button";
import type { ModalMode, ModalType } from "../AnimalActionsMenu.types";

interface ActionModalFooterProps {
  modalMode: ModalMode;
  type: ModalType;
  animal: AnimalResponse;
  editingItem: any | null;
  listCount: number;
  loading: boolean;
  onClose: () => void;
  onNewEntry: () => void;
  onBackToList: () => void;
  onSubmit: (stayInCreateMode: boolean) => void;
}

export function ActionModalFooter({
  modalMode,
  type,
  animal,
  editingItem,
  listCount,
  loading,
  onClose,
  onNewEntry,
  onBackToList,
  onSubmit,
}: ActionModalFooterProps) {
  if (modalMode === "list") {
    return (
      <div className="flex flex-wrap items-center justify-end gap-3 px-5 sm:px-6 py-3 border-t border-border/60 bg-muted/25 rounded-b-2xl">
        <Button variant="outline" onClick={onClose} className="rounded-xl px-6">
          Cerrar
        </Button>
        <Button onClick={onNewEntry} className="rounded-xl px-6 bg-primary text-white">
          <Plus className="h-4 w-4 mr-2" aria-hidden="true" />
          Nueva Entrada
        </Button>
      </div>
    );
  }

  const milkBlocked = type === "milk_production" && !(animal as any).is_lactating;

  return (
    <div className="flex flex-col sm:flex-row items-center justify-end gap-3 px-5 sm:px-6 py-3 border-t border-border/60 bg-muted/25 rounded-b-2xl">
      <Button
        variant="outline"
        onClick={() => (listCount > 0 ? onBackToList() : onClose())}
        disabled={loading}
        className="w-full sm:w-auto rounded-xl px-6"
      >
        {listCount > 0 ? "Cancelar" : "Cerrar"}
      </Button>
      {!editingItem && (
        <Button
          onClick={() => onSubmit(true)}
          disabled={loading || milkBlocked}
          variant="outline"
          className="w-full sm:w-auto rounded-xl px-6 border-emerald-500/30 text-emerald-600"
        >
          <PlusCircle className="h-4 w-4 mr-2" aria-hidden="true" />
          Guardar y añadir otro
        </Button>
      )}
      <Button
        onClick={() => onSubmit(false)}
        disabled={loading || (!editingItem && milkBlocked)}
        className="w-full sm:w-auto rounded-xl px-8 bg-emerald-600 text-white"
      >
        <Save className="h-4 w-4 mr-2 sm:hidden" aria-hidden="true" />
        {loading ? "Procesando..." : editingItem ? "Actualizar Registro" : "Guardar y Cerrar"}
      </Button>
    </div>
  );
}
