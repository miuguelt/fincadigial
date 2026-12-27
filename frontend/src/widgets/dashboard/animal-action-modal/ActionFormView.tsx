import { AlertCircle, AlertTriangle, XCircle } from "lucide-react";
import type { AnimalResponse } from "@/shared/api/generated/swaggerTypes";
import type { ModalType } from "../AnimalActionsMenu.types";
import { FormRenderer } from "../FormRenderer";
import type { ActionCatalogs } from "./actions";

interface ActionFormViewProps {
  type: ModalType;
  animal: AnimalResponse;
  formData: any;
  setFormData: React.Dispatch<React.SetStateAction<any>>;
  modalStateId: string;
  editingItem: any | null;
  listCount: number;
  pendingBulkItems: any[];
  setPendingBulkItems: React.Dispatch<React.SetStateAction<any[]>>;
  catalogs: ActionCatalogs;
  error: string | null;
  validationErrors: any | null;
  setError: (value: string | null) => void;
  onBackToList: () => void;
}

export function ActionFormView({
  type,
  animal,
  formData,
  setFormData,
  modalStateId,
  editingItem,
  listCount,
  pendingBulkItems,
  setPendingBulkItems,
  catalogs,
  error,
  validationErrors,
  setError,
  onBackToList,
}: ActionFormViewProps) {
  return (
    <>
      {listCount > 0 && (
        <div className="flex justify-start">
          <button
            type="button"
            onClick={onBackToList}
            className="text-xs font-bold text-primary hover:underline"
          >
            ← Volver a la lista
          </button>
        </div>
      )}

      {type === "milk_production" && !editingItem && !(animal as any).is_lactating && (
        <div
          className="rounded-xl border border-amber-300/70 bg-amber-50 p-3.5 text-xs text-amber-900 dark:border-amber-800/40 dark:bg-amber-950/30 dark:text-amber-200 flex items-center gap-2"
          role="alert"
        >
          <AlertTriangle className="w-4 h-4 shrink-0 text-amber-600" aria-hidden="true" />
          <span>
            Esta res no figura en estado de lactancia activa. El ordeño solo se registra a vacas
            que han tenido parto y no han entrado en periodo de secado.
          </span>
        </div>
      )}

      <div className="[&_form]:grid [&_form]:grid-cols-1 [&_form]:sm:grid-cols-2 [&_form]:gap-4 [&_.space-y-4]:grid [&_.space-y-4]:grid-cols-1 [&_.space-y-4]:sm:grid-cols-2 [&_.space-y-4]:gap-4 [&_.space-y-4]:space-y-0">
        <FormRenderer
          type={type}
          formData={formData}
          setFormData={setFormData}
          idPrefix={`form-${type}-${modalStateId}`}
          editingItem={editingItem}
          pendingBulkItems={pendingBulkItems}
          setPendingBulkItems={setPendingBulkItems}
          animal={animal}
          setError={setError}
          fieldOptions={catalogs.fieldOptions}
          diseaseOptions={catalogs.diseaseOptions}
          vaccineOptions={catalogs.vaccineOptions}
          userOptions={catalogs.userOptions}
        />
      </div>

      {(error || validationErrors) && (
        <div className="rounded-xl overflow-hidden" role="alert">
          <div
            className={`p-4 border-l-4 ${
              validationErrors ? "bg-orange-50 border-orange-500" : "bg-red-50 border-red-500"
            }`}
          >
            <div className="flex items-start gap-3">
              <div className="shrink-0 mt-0.5">
                {validationErrors ? (
                  <AlertCircle className="h-5 w-5 text-orange-500" aria-hidden="true" />
                ) : (
                  <XCircle className="h-5 w-5 text-red-500" aria-hidden="true" />
                )}
              </div>
              <div>
                <p className="text-sm font-bold">{error || "Ha ocurrido un error"}</p>
                {validationErrors && (
                  <ul className="space-y-1.5 mt-2">
                    {Array.isArray(validationErrors)
                      ? validationErrors.map((errText: string, idx: number) => (
                          <li key={idx} className="text-xs">
                            • {errText}
                          </li>
                        ))
                      : Object.entries(validationErrors).map(([field], idx) => (
                          <li key={idx} className="text-xs">
                            • {field}
                          </li>
                        ))}
                  </ul>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
