import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AnimalActionModalInstance } from "./AnimalActionModalInstance";

const showToast = vi.fn();
const getControls = vi.fn();
const deleteControl = vi.fn();

vi.mock("@/app/providers/ToastContext", () => ({
  useToast: () => ({ showToast }),
}));

vi.mock("@/entities/field/api/field.service", () => ({
  fieldService: { getFields: vi.fn().mockResolvedValue({ data: [] }) },
}));
vi.mock("@/entities/disease/api/disease.service", () => ({
  diseaseService: { getDiseases: vi.fn().mockResolvedValue({ data: [] }) },
}));
vi.mock("@/entities/vaccine/api/vaccines.service", () => ({
  vaccinesService: { getVaccines: vi.fn().mockResolvedValue({ data: [] }) },
}));
vi.mock("@/entities/user/api/user.service", () => ({
  usersService: { getUsers: vi.fn().mockResolvedValue({ data: [] }) },
}));
vi.mock("@/entities/control/api/control.service", () => ({
  controlService: {
    getControls: (...args: unknown[]) => getControls(...args),
    deleteControl: (...args: unknown[]) => deleteControl(...args),
    clearCache: vi.fn(),
  },
}));
vi.mock("@/widgets/dashboard/FormRenderer", () => ({
  FormRenderer: ({ type }: { type: string }) => (
    <div data-testid="mock-form-renderer">Formulario {type}</div>
  ),
}));
vi.mock("./animals/ItemDetailModal", () => ({
  ItemDetailModal: ({ type }: { type: string }) => (
    <div data-testid="mock-item-detail">Detalle {type}</div>
  ),
}));
vi.mock("@/widgets/dashboard/treatments/TreatmentSuppliesModal", () => ({
  TreatmentSuppliesModal: () => null,
}));
vi.mock("@/shared/ui/common/GenericModal", () => ({
  GenericModal: ({ isOpen, title, footer, children }: any) =>
    isOpen ? (
      <div role="dialog" aria-label={title}>
        <h2>{title}</h2>
        <div>{children}</div>
        <div>{footer}</div>
      </div>
    ) : null,
}));

const sampleCow = {
  id: 5,
  record: "VL-005",
  sex: "Hembra",
  is_lactating: false,
} as any;

describe("AnimalActionModalInstance", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("muestra alerta de lactancia inactiva y bloquea el envío en modo ordeño", () => {
    render(
      <AnimalActionModalInstance
        type="milk_production"
        mode="create"
        animal={sampleCow}
        editingItem={null}
        zIndex={1000}
        onClose={vi.fn()}
      />,
    );

    expect(screen.getByRole("alert")).toHaveTextContent(/lactancia activa/i);
    expect(
      screen.getByRole("button", { name: /Guardar y Cerrar/i }),
    ).toBeDisabled();
  });

  it("muestra estado vacío en lista y permite cambiar a creación", async () => {
    const user = userEvent.setup();
    getControls.mockResolvedValue([]);

    render(
      <AnimalActionModalInstance
        type="control"
        mode="list"
        animal={sampleCow}
        editingItem={null}
        zIndex={1000}
        onClose={vi.fn()}
      />,
    );

    await waitFor(() => {
      expect(screen.getByText("No se encontraron registros")).toBeInTheDocument();
    });

    await user.click(screen.getByRole("button", { name: /Crear el primero/i }));
    expect(screen.getByTestId("mock-form-renderer")).toHaveTextContent("control");
  });

  it("renderiza ItemDetailModal cuando el modo inicial es view", () => {
    render(
      <AnimalActionModalInstance
        type="control"
        mode="view"
        animal={sampleCow}
        editingItem={{ id: 12, animal_id: 5, health_status: "Sano" }}
        zIndex={1000}
        onClose={vi.fn()}
      />,
    );

    expect(screen.getByTestId("mock-item-detail")).toHaveTextContent("control");
  });
});
