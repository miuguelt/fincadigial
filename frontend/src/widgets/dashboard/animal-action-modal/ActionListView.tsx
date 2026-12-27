import { ClipboardList } from "lucide-react";
import { IconEdit, IconTrash } from "@/shared/ui/icons";
import { resolveRecordId } from "@/shared/utils/recordIdUtils";
import type { ModalType } from "../AnimalActionsMenu.types";
import { ActionListItem } from "./ActionListItem";
import { ACTION_BORDER_MAP } from "./constants";

interface ActionListViewProps {
  type: ModalType;
  listData: any[];
  loadingList: boolean;
  deletingItemId: string | number | null;
  confirmingDeleteId: string | number | null;
  fieldMap: Record<number, string>;
  diseaseMap: Record<number, string>;
  vaccineMap: Record<number, string>;
  onCreateFirst: () => void;
  onView: (item: any) => void;
  onEdit: (item: any) => void;
  onDelete: (item: any) => void;
}

export function ActionListView({
  type,
  listData,
  loadingList,
  deletingItemId,
  confirmingDeleteId,
  fieldMap,
  diseaseMap,
  vaccineMap,
  onCreateFirst,
  onView,
  onEdit,
  onDelete,
}: ActionListViewProps) {
  if (loadingList) {
    return (
      <div className="py-10 text-center" role="status" aria-live="polite">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto mb-4" />
        <p>Cargando registros...</p>
      </div>
    );
  }

  if (listData.length === 0) {
    return (
      <div className="py-10 text-center bg-muted/5 rounded-lg border-2 border-dashed border-border/40">
        <ClipboardList className="w-12 h-12 mx-auto text-muted-foreground/20 mb-3" aria-hidden="true" />
        <p className="text-sm font-medium text-muted-foreground">No se encontraron registros</p>
        <button
          type="button"
          onClick={onCreateFirst}
          className="mt-4 px-4 py-2 text-sm font-semibold rounded-lg bg-primary text-white"
        >
          Crear el primero
        </button>
      </div>
    );
  }

  const borderColor = (type && ACTION_BORDER_MAP[type]) || "border-l-primary";

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
      {listData.map((item, index) => {
        const recordId = resolveRecordId(item);
        const isDeleting = deletingItemId !== null && deletingItemId === recordId;
        const isConfirming = confirmingDeleteId === recordId;
        return (
          <div
            key={item.id || index}
            role="button"
            tabIndex={0}
            onClick={() => onView(item)}
            onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                onView(item);
              }
            }}
            className={`relative bg-card border border-border/60 rounded-xl p-4 group hover:shadow-md hover:border-border transition-all duration-200 border-l-4 ${borderColor} cursor-pointer hover:bg-muted/50`}
          >
            <div className="absolute -top-2 -right-2 bg-muted text-muted-foreground text-[11px] font-bold px-2 py-0.5 rounded-full border border-border/50 shadow-sm">
              #{listData.length - index}
            </div>
            <div className="flex items-start justify-between gap-3">
              <div className="flex-1 min-w-0">
                <ActionListItem
                  item={item}
                  type={type}
                  fieldMap={fieldMap}
                  diseaseMap={diseaseMap}
                  vaccineMap={vaccineMap}
                />
              </div>
              <div className="flex flex-col gap-1 opacity-60 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                <button
                  type="button"
                  onClick={(event) => {
                    event.stopPropagation();
                    onEdit(item);
                  }}
                  className="p-2 rounded-lg bg-blue-500/10 text-blue-600 hover:bg-blue-500/20"
                  title="Editar"
                  aria-label="Editar registro"
                >
                  <IconEdit className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={(event) => {
                    event.stopPropagation();
                    onDelete(item);
                  }}
                  disabled={isDeleting}
                  className={`p-2 rounded-lg transition-all duration-200 ${
                    isConfirming
                      ? "bg-red-600 text-white animate-pulse scale-110"
                      : "bg-destructive/10 text-destructive hover:bg-destructive/20"
                  } disabled:opacity-50`}
                  title="Eliminar"
                  aria-label="Eliminar registro"
                >
                  {isDeleting ? (
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  ) : isConfirming ? (
                    <span className="text-xs font-bold">✓</span>
                  ) : (
                    <IconTrash className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
