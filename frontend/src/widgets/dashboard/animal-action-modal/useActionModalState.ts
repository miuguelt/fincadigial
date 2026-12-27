import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ApiFetchError } from "@/shared/api/apiFetch";
import {
  formatMessageFromCode,
  readStandardErrorPayload,
} from "@/shared/api/error-parser";
import type { AnimalResponse } from "@/shared/api/generated/swaggerTypes";
import { getTodayColombia } from "@/shared/utils/dateUtils";
import { resolveRecordId } from "@/shared/utils/recordIdUtils";
import type { ModalMode, ModalType } from "../AnimalActionsMenu.types";
import {
  deleteActionRecord,
  fetchActionCatalogs,
  fetchActionListData,
  submitActionRecord,
  type ActionCatalogs,
} from "./actions";
import { REPLICATE_DATE_FIELDS, getDefaultFormData } from "./constants";

const EMPTY_CATALOGS: ActionCatalogs = {
  fieldOptions: [],
  diseaseOptions: [],
  vaccineOptions: [],
  userOptions: [],
  fieldMap: {},
  diseaseMap: {},
  vaccineMap: {},
  userMap: {},
};

interface UseActionModalStateParams {
  type: ModalType;
  mode: ModalMode;
  animal: AnimalResponse;
  currentUserId?: number;
  initialEditingItem: any | null;
  onClose: () => void;
  onRefreshParent?: (type?: string) => void;
  showToast: (message: string, type?: "success" | "error" | "warning" | "info") => void;
}

export function useActionModalState({
  type,
  mode,
  animal,
  currentUserId,
  initialEditingItem,
  onClose,
  onRefreshParent,
  showToast,
}: UseActionModalStateParams) {
  const [modalMode, setModalMode] = useState<ModalMode>(mode === "edit" ? "create" : mode);
  const [editingItem, setEditingItem] = useState<any | null>(initialEditingItem);
  const [formData, setFormData] = useState<any>(initialEditingItem || {});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [validationErrors, setValidationErrors] = useState<any | null>(null);
  const [listData, setListData] = useState<any[]>([]);
  const [pendingBulkItems, setPendingBulkItems] = useState<any[]>([]);
  const [loadingList, setLoadingList] = useState(false);
  const [deletingItemId, setDeletingItemId] = useState<string | number | null>(null);
  const [confirmingDeleteId, setConfirmingDeleteId] = useState<string | number | null>(null);
  const [catalogs, setCatalogs] = useState<ActionCatalogs>(EMPTY_CATALOGS);
  const submitInFlightRef = useRef(false);
  const modalStateId = useMemo(() => Math.random().toString(36).substring(2, 9), []);

  useEffect(() => {
    let isMounted = true;
    fetchActionCatalogs()
      .then((result) => {
        if (isMounted) setCatalogs(result);
      })
      .catch((err) => {
        console.error("[AnimalActionModalInstance] Error loading catalogs:", err);
      });
    return () => {
      isMounted = false;
    };
  }, []);

  const loadListData = useCallback(
    async (forceRefresh = false) => {
      setLoadingList(true);
      try {
        setListData(await fetchActionListData(type, animal.id, forceRefresh));
      } catch (err) {
        console.error("[AnimalActionModalInstance] Error loading list data:", err);
        setError("Error al cargar los registros");
      } finally {
        setLoadingList(false);
      }
    },
    [animal.id, type],
  );

  useEffect(() => {
    if (modalMode === "create" && !editingItem) {
      const defaults = getDefaultFormData(type, animal.id, currentUserId);
      if (defaults) setFormData(defaults);
    }
  }, [type, modalMode, animal.id, currentUserId, editingItem]);

  useEffect(() => {
    if (modalMode === "list") void loadListData();
  }, [modalMode, loadListData]);

  const handleSubmit = async (stayInCreateMode = false) => {
    if (submitInFlightRef.current) return;
    submitInFlightRef.current = true;
    setLoading(true);
    setError(null);
    try {
      const isEditing = Boolean(editingItem);
      const targetId = isEditing ? resolveRecordId(editingItem) : null;
      if (isEditing && !targetId) {
        throw new Error("Error interno: No se pudo identificar el registro a actualizar (ID desconocido).");
      }

      const dataToSend = await submitActionRecord({
        type,
        animal,
        formData,
        isEditing,
        targetId,
        pendingBulkItems,
      });
      setPendingBulkItems([]);

      if (stayInCreateMode && !isEditing) {
        const prevDate =
          dataToSend.checkup_date ||
          dataToSend.date ||
          dataToSend.vaccination_date ||
          dataToSend.treatment_date ||
          dataToSend.diagnosis_date ||
          dataToSend.assignment_date;
        setFormData({
          animal_id: animal.id,
          checkup_date: prevDate,
          health_status: "Sano",
          weight: "",
          height: "",
          description: "",
        });
        showToast("Registro guardado exitosamente. Puede continuar agregando.", "success");
      } else {
        onClose();
        showToast(
          isEditing
            ? "Registro actualizado correctamente"
            : type === "animal_field"
              ? "Potrero asignado correctamente"
              : "Registro creado correctamente",
          "success",
        );
      }
      setTimeout(() => onRefreshParent?.(type || undefined), 600);
    } catch (err: any) {
      console.error("[AnimalActionModalInstance] Error saving:", err);
      const parsedError = readStandardErrorPayload(err);
      let msg = formatMessageFromCode(parsedError);
      if (type === "animal_disease" && parsedError.status === 409) {
        msg = "Esta enfermedad ya está registrada para el animal en esa fecha.";
      }
      setValidationErrors(null);
      if (err instanceof ApiFetchError && err.validationErrors) {
        setValidationErrors(err.validationErrors);
        msg = "Por favor, corrige los siguientes errores:";
      }
      setError(msg || err.message);
    } finally {
      submitInFlightRef.current = false;
      setLoading(false);
    }
  };

  const handleEdit = (item: any) => {
    setEditingItem(item);
    setFormData(item);
    setModalMode("create");
  };

  const handleDeleteConfirm = async (item: any) => {
    const itemId = resolveRecordId(item);
    if (!itemId) {
      showToast("No se pudo determinar el ID del registro para eliminar", "error");
      return;
    }
    if (deletingItemId === itemId) return;
    setConfirmingDeleteId(null);
    setDeletingItemId(itemId);
    try {
      const result = await deleteActionRecord(type, itemId, animal.id);
      if (result.blockedMessage) {
        showToast(result.blockedMessage, "error");
        return;
      }
      const deletedId = String(itemId);
      setListData((prev) => prev.filter((i) => String(resolveRecordId(i)) !== deletedId));
      showToast("Registro eliminado correctamente", "success");
      setTimeout(() => onRefreshParent?.(type || undefined), 600);
    } catch (err: any) {
      const errorStatus = err.status ?? err.response?.status;
      const errorMessage = err.message || err.response?.data?.message || "Error desconocido";
      const isNotFound =
        errorStatus === 404 ||
        String(errorMessage).toLowerCase().includes("no encontrado") ||
        String(errorMessage).toLowerCase().includes("not found");
      if (isNotFound) {
        showToast("El registro ya fue eliminado", "info");
        setListData((prev) => prev.filter((i) => String(resolveRecordId(i)) !== String(itemId)));
      } else {
        showToast("Error al eliminar: " + errorMessage, "error");
      }
    } finally {
      setDeletingItemId(null);
    }
  };

  const handleDelete = (item: any) => {
    const itemId = resolveRecordId(item);
    if (!itemId) {
      showToast("No se pudo determinar el ID del registro", "error");
      return;
    }
    if (confirmingDeleteId === itemId) {
      void handleDeleteConfirm(item);
    } else {
      setConfirmingDeleteId(itemId);
      showToast("Haz clic de nuevo para confirmar la eliminación", "warning");
      setTimeout(() => setConfirmingDeleteId((c) => (c === itemId ? null : c)), 3000);
    }
  };

  const handleReplicate = () => {
    if (!editingItem) return;
    const replicated = { ...editingItem };
    delete replicated.id;
    delete replicated.created_at;
    delete replicated.updated_at;
    const today = getTodayColombia();
    REPLICATE_DATE_FIELDS.forEach((field) => {
      if (replicated[field]) replicated[field] = today;
    });
    replicated.animal_id = animal.id;
    setFormData(replicated);
    setEditingItem(null);
    setModalMode("create");
    showToast("Modo replicación: Datos copiados. Ajuste la fecha si es necesario.", "info");
  };

  return {
    modalMode,
    setModalMode,
    editingItem,
    setEditingItem,
    formData,
    setFormData,
    loading,
    error,
    setError,
    validationErrors,
    listData,
    pendingBulkItems,
    setPendingBulkItems,
    loadingList,
    deletingItemId,
    confirmingDeleteId,
    catalogs,
    modalStateId,
    handleSubmit,
    handleEdit,
    handleDelete,
    handleReplicate,
  };
}
