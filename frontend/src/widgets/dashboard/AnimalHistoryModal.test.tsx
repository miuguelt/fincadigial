import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  buildControlRows,
  buildDiseaseRows,
  buildFieldRows,
  buildTimelineEvents,
  buildTreatmentRows,
} from "./animal-history/builders";
import { belongsToAnimal, getDueInfo } from "./animal-history/helpers";
import type { AnimalHistorySubject } from "./animal-history/types";

const refetchDiseases = vi.fn().mockResolvedValue(undefined);
const refetchFields = vi.fn().mockResolvedValue(undefined);
const refetchTreatments = vi.fn().mockResolvedValue(undefined);
const refetchControls = vi.fn().mockResolvedValue(undefined);

const useAnimalDiseasesMock = vi.fn();
const useAnimalFieldsMock = vi.fn();
const useTreatmentMock = vi.fn();
const useControlsMock = vi.fn();
const getAnimalMedicalHistoryMock = vi.fn();

vi.mock("@/entities/animal-disease/model/useAnimalDiseases", () => ({
  useAnimalDiseases: () => useAnimalDiseasesMock(),
}));

vi.mock("@/entities/animal-field/model/useAnimalFields", () => ({
  useAnimalFields: () => useAnimalFieldsMock(),
}));

vi.mock("@/entities/treatment/model/useTreatment", () => ({
  useTreatment: () => useTreatmentMock(),
}));

vi.mock("@/entities/control/model/useControl", () => ({
  useControls: () => useControlsMock(),
}));

vi.mock("@/features/reporting/api/analytics.service", () => ({
  analyticsService: {
    getAnimalMedicalHistory: (...args: unknown[]) =>
      getAnimalMedicalHistoryMock(...args),
  },
}));

vi.mock("@/widgets/dashboard/ICAComplianceBadge", () => ({
  default: ({ animalId }: { animalId: number }) => (
    <span data-testid="ica-badge">ICA-{animalId}</span>
  ),
}));

vi.mock("@/shared/ui/common/UnifiedModal", () => ({
  Modal: ({
    isOpen,
    onClose,
    description,
    children,
  }: {
    isOpen: boolean;
    onClose: () => void;
    description?: string;
    children: React.ReactNode;
  }) =>
    isOpen ? (
      <div role="dialog" aria-label={description || "modal"}>
        <button type="button" onClick={onClose}>
          Cerrar modal
        </button>
        {children}
      </div>
    ) : null,
  ModalHeader: ({ children }: { children: React.ReactNode }) => (
    <h2>{children}</h2>
  ),
  ModalContent: ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
  ),
  ModalBody: ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
  ),
}));

const { AnimalHistoryModal } = await import("./AnimalHistoryModal");

const sampleAnimal: AnimalHistorySubject = {
  idAnimal: 42,
  record: "VL-042",
  name: "Lucero",
  breed: { name: "Gyr", species: { name: "Bovino" } },
  birth_date: "2023-01-15",
  sex: "Hembra",
  status: "Vivo",
};

function setupHookData({
  diseases = [] as any[],
  fields = [] as any[],
  treatments = [] as any[],
  controls = [] as any[],
} = {}) {
  useAnimalDiseasesMock.mockReturnValue({
    data: diseases,
    refetch: refetchDiseases,
  });
  useAnimalFieldsMock.mockReturnValue({
    data: fields,
    fetchAnimalFields: refetchFields,
  });
  useTreatmentMock.mockReturnValue({
    data: treatments,
    refetch: refetchTreatments,
  });
  useControlsMock.mockReturnValue({
    data: controls,
    refetch: refetchControls,
  });
}

describe("animal-history helpers y builders", () => {
  it("identifica pertenencia al animal en múltiples formas de respuesta", () => {
    expect(belongsToAnimal({ animal_id: 42 }, 42)).toBe(true);
    expect(belongsToAnimal({ animals: { id: "42" } }, 42)).toBe(true);
    expect(belongsToAnimal({ animal: { idAnimal: 42 } }, 42)).toBe(true);
    expect(belongsToAnimal({ animal_id: 99 }, 42)).toBe(false);
  });

  it("calcula vencimiento de vacunación para pasado, hoy, próximo y futuro", () => {
    const past = new Date(Date.now() - 3 * 86400000).toISOString();
    const soon = new Date(Date.now() + 5 * 86400000).toISOString();
    const far = new Date(Date.now() + 30 * 86400000).toISOString();

    expect(getDueInfo(past)?.status).toBe("overdue");
    expect(getDueInfo(soon)?.status).toBe("due_soon");
    expect(getDueInfo(far)?.status).toBe("ok");
    expect(getDueInfo(null)).toBeNull();
    expect(getDueInfo("fecha-invalida")).toBeNull();
  });

  it("construye y ordena filas y eventos combinando datos locales y remotos", () => {
    const diseases = [
      {
        id: 1,
        treatment_date: "2025-02-01",
        disease: { name: "Mastitis" },
        treatment: "Antibiótico",
        status: "activo",
      },
    ];
    const treatments = [
      {
        id: 2,
        treatment_date: "2025-02-05",
        description: "Vitamina AD3E",
        dosis: "5 ml",
        frequency: "Única",
      },
    ];
    const controls = [
      {
        id: 3,
        checkup_date: "2025-02-10",
        health_status: "Bueno",
        weight: 410,
        description: "Revisión rutinaria",
      },
    ];
    const fields = [
      {
        id: 4,
        assignment_date: "2025-01-15",
        field: { name: "Potrero Norte" },
        is_active: true,
      },
    ];
    const remoteHistory = {
      vaccinations: [
        {
          id: 5,
          vaccination_date: "2025-02-12",
          vaccine_name: "Aftosa",
          dose: "2 ml",
          status: "Completada",
        },
      ],
    };

    expect(buildTreatmentRows(treatments, remoteHistory)).toHaveLength(2);
    expect(buildFieldRows(fields)[0].status).toBe("Asignado");
    expect(buildDiseaseRows(diseases, null)).toHaveLength(1);
    expect(buildControlRows(controls, null)[0].weight).toBe(410);

    const events = buildTimelineEvents({
      diseases,
      treatments,
      controls,
      fields,
      remoteHistory,
    });
    expect(events[0].id).toBe("rh-vaccination-5");
    expect(events).toHaveLength(5);
  });
});

describe("AnimalHistoryModal", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    setupHookData();
  });

  it("muestra estado de carga mientras consulta el historial remoto", () => {
    getAnimalMedicalHistoryMock.mockReturnValue(new Promise(() => {}));

    render(<AnimalHistoryModal animal={sampleAnimal} onClose={vi.fn()} />);

    expect(screen.getByRole("status")).toHaveTextContent("Cargando historial...");
    expect(screen.getByTestId("ica-badge")).toHaveTextContent("ICA-42");
  });

  it("muestra estado de error si el historial remoto rechaza", async () => {
    getAnimalMedicalHistoryMock.mockImplementation(() => {
      throw new Error("Fallo de red");
    });

    render(<AnimalHistoryModal animal={sampleAnimal} onClose={vi.fn()} />);

    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent(
        "Error al cargar: Fallo de red",
      );
    });
  });

  it("muestra estados vacíos en todas las pestañas cuando no hay registros", async () => {
    const user = userEvent.setup();
    getAnimalMedicalHistoryMock.mockResolvedValue(null);

    render(<AnimalHistoryModal animal={sampleAnimal} onClose={vi.fn()} />);

    await waitFor(() => {
      expect(
        screen.getByText("Sin tratamientos registrados"),
      ).toBeInTheDocument();
    });
    expect(screen.getByText("Sano")).toBeInTheDocument();
    expect(screen.getByText("Sin potrero")).toBeInTheDocument();

    await user.click(screen.getByRole("tab", { name: /Línea de tiempo/i }));
    expect(screen.getByText("Sin eventos registrados")).toBeInTheDocument();

    await user.click(screen.getByRole("tab", { name: /Potreros/i }));
    expect(screen.getByText("Sin movimientos de campo")).toBeInTheDocument();

    await user.click(screen.getByRole("tab", { name: /Enfermedades/i }));
    expect(
      screen.getByText("¡Sin enfermedades registradas!"),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("tab", { name: /Controles/i }));
    expect(screen.getByText("Sin controles registrados")).toBeInTheDocument();

    await user.click(screen.getByRole("tab", { name: /Reproducción/i }));
    expect(
      screen.getByText(
        "No hay eventos reproductivos registrados para este animal.",
      ),
    ).toBeInTheDocument();
  });

  it("renderiza datos, banner de resumen, pestañas y permite abrir vista previa con teclado", async () => {
    const user = userEvent.setup();
    setupHookData({
      diseases: [
        {
          id: 10,
          animal_id: 42,
          disease: { name: "Fiebre" },
          treatment_date: "2025-03-01",
          treatment: "Analgésico",
          status: "activo",
          severity: "moderado",
        },
      ],
      fields: [
        {
          id: 20,
          animal_id: 42,
          field: { name: "Potrero Sur" },
          assignment_date: "2025-02-01",
          is_active: true,
        },
      ],
      treatments: [
        {
          id: 30,
          animal_id: 42,
          treatment_date: "2025-03-02",
          description: "Antibiótico X",
          dosis: "10 ml",
          frequency: "Diaria",
          status: "Completado",
          veterinarian: "Dr. Pérez",
        },
      ],
      controls: [
        {
          id: 40,
          animal_id: 42,
          checkup_date: "2025-03-03",
          health_status: "Bueno",
          weight: 425,
          temperature: 38.5,
          description: "Control normal",
        },
      ],
    });
    getAnimalMedicalHistoryMock.mockResolvedValue({
      timeline: [
        {
          type: "reproductive",
          icon: "🐮",
          title: "Servicio registrado",
          date: "2025-02-20",
          subtitle: "Inseminación artificial",
        },
      ],
    });

    render(<AnimalHistoryModal animal={sampleAnimal} onClose={vi.fn()} />);

    await waitFor(() => {
      expect(screen.getByText("Antibiótico X")).toBeInTheDocument();
    });

    expect(screen.getByText("Gyr")).toBeInTheDocument();
    expect(screen.getByText("1 enfermedad activa")).toBeInTheDocument();
    expect(screen.getByText("425 kg")).toBeInTheDocument();
    expect(screen.getByText("Potrero Sur")).toBeInTheDocument();

    const treatmentCard = screen.getByRole("button", { name: /Antibiótico X/i });
    fireEvent.keyDown(treatmentCard, { key: "Enter" });
    expect(
      screen.getByText("Vista previa – Tratamiento"),
    ).toBeInTheDocument();
    expect(screen.getAllByText("Dr. Pérez")).toHaveLength(2);

    await user.click(screen.getByRole("tab", { name: /Reproducción/i }));
    expect(screen.getByText("Servicio registrado")).toBeInTheDocument();
  });
});
