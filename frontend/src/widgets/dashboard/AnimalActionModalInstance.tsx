import React, { useState } from "react";
import { useToast } from "@/app/providers/ToastContext";
import type { AnimalResponse } from "@/shared/api/generated/swaggerTypes";
import { GenericModal } from "@/shared/ui/common/GenericModal";
import { TreatmentSuppliesModal } from "@/widgets/dashboard/treatments/TreatmentSuppliesModal";
import type { ModalMode, ModalType } from "./AnimalActionsMenu.types";
import { ItemDetailModal } from "./animals/ItemDetailModal";
import { ActionFormView } from "./animal-action-modal/ActionFormView";
import { ActionListView } from "./animal-action-modal/ActionListView";
import { ActionModalFooter } from "./animal-action-modal/ActionModalFooter";
import { ACTION_TYPE_LABELS } from "./animal-action-modal/constants";
import { useActionModalState } from "./animal-action-modal/useActionModalState";

interface AnimalActionModalInstanceProps {
  type: ModalType;
  mode: ModalMode;
  animal: AnimalResponse;
  currentUserId?: number;
  editingItem: any | null;
  zIndex: number;
  onClose: () => void;
  onRefreshParent?: (type?: string) => void;
}

export const AnimalActionModalInstance: React.FC<AnimalActionModalInstanceProps> = ({
  type,
  mode,
  animal,
  currentUserId,
  editingItem: initialEditingItem,
  onClose,
  onRefreshParent,
  zIndex,
}) => {
  const { showToast } = useToast();
  const [suppliesModalOpen, setSuppliesModalOpen] = useState(false);
  const [selectedTreatmentForSupplies, setSelectedTreatmentForSupplies] = useState<any>(null);

  const state = useActionModalState({
    type,
    mode,
    animal,
    currentUserId,
    initialEditingItem,
    onClose,
    onRefreshParent,
    showToast,
  });

  if (state.modalMode === "view" && state.editingItem) {
    return (
      <ItemDetailModal
        type={type as string}
        item={state.editingItem}
        options={{
          fields: state.catalogs.fieldMap,
          diseases: state.catalogs.diseaseMap,
          vaccines: state.catalogs.vaccineMap,
          users: state.catalogs.userMap,
        }}
        onClose={onClose}
        onEdit={() => {
          state.setFormData(state.editingItem);
          state.setModalMode("create");
        }}
        onReplicate={state.handleReplicate}
        zIndex={zIndex}
      />
    );
  }

  const modeText =
    state.modalMode === "create"
      ? state.editingItem
        ? "Editar"
        : "Registrar"
      : "Historial de";
  const modalTitle = `${modeText} ${(type && ACTION_TYPE_LABELS[type]) || "Acción"} - Animal #${animal.record || animal.id}`;

  return (
    <>
      <GenericModal
        isOpen
        onOpenChange={(open) => !open && onClose()}
        title={modalTitle}
        description={`Gestión de ${(type && ACTION_TYPE_LABELS[type]) || type} para el animal ${animal.record || animal.id}`}
        size="2xl"
        enableBackdropBlur
        footer={
          <ActionModalFooter
            modalMode={state.modalMode}
            type={type}
            animal={animal}
            editingItem={state.editingItem}
            listCount={state.listData.length}
            loading={state.loading}
            onClose={onClose}
            onNewEntry={() => {
              state.setEditingItem(null);
              state.setModalMode("create");
            }}
            onBackToList={() => {
              state.setModalMode("list");
              state.setEditingItem(null);
              state.setError(null);
            }}
            onSubmit={state.handleSubmit}
          />
        }
        className="bg-card/95 backdrop-blur-md text-card-foreground border-border/10"
        zIndex={zIndex}
      >
        <div className="space-y-4">
          {state.modalMode === "list" ? (
            <ActionListView
              type={type}
              listData={state.listData}
              loadingList={state.loadingList}
              deletingItemId={state.deletingItemId}
              confirmingDeleteId={state.confirmingDeleteId}
              fieldMap={state.catalogs.fieldMap}
              diseaseMap={state.catalogs.diseaseMap}
              vaccineMap={state.catalogs.vaccineMap}
              onCreateFirst={() => state.setModalMode("create")}
              onView={(item) => {
                state.setEditingItem(item);
                state.setModalMode("view");
              }}
              onEdit={state.handleEdit}
              onDelete={state.handleDelete}
            />
          ) : (
            <ActionFormView
              type={type}
              animal={animal}
              formData={state.formData}
              setFormData={state.setFormData}
              modalStateId={state.modalStateId}
              editingItem={state.editingItem}
              listCount={state.listData.length}
              pendingBulkItems={state.pendingBulkItems}
              setPendingBulkItems={state.setPendingBulkItems}
              catalogs={state.catalogs}
              error={state.error}
              validationErrors={state.validationErrors}
              setError={state.setError}
              onBackToList={() => {
                state.setModalMode("list");
                state.setEditingItem(null);
                state.setError(null);
              }}
            />
          )}
        </div>
      </GenericModal>
      <TreatmentSuppliesModal
        isOpen={suppliesModalOpen}
        onClose={() => {
          setSuppliesModalOpen(false);
          setSelectedTreatmentForSupplies(null);
        }}
        treatment={selectedTreatmentForSupplies}
        className="z-[2000]"
        zIndex={zIndex ? zIndex + 20 : 2000}
      />
    </>
  );
};
