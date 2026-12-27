import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { UserWithProfile } from "../types";

const mockSetActiveTab = vi.fn();
const mockSetHistoryFilter = vi.fn();
const mockHandleLoadMore = vi.fn();

const defaultHookState = {
  loadingActivities: false,
  totalActivities: 0,
  hasMore: false,
  loadingStats: false,
  hasRecentStats: false,
  recentEventsCount: 0,
  distinctAnimalsCount: 0,
  activeDaysCount: 0,
  recentStatsDays: 30,
  activeTab: "performance" as const,
  setActiveTab: mockSetActiveTab,
  historyFilter: "all" as const,
  setHistoryFilter: mockSetHistoryFilter,
  fincas: [{ finca_id: 1, finca_name: "Finca La Esperanza", is_primary: true, is_active: true }],
  accountAgeDays: 120,
  fincaAgeDays: 90,
  access: { label: "Aprobado", color: "text-emerald-600" },
  isActive: true,
  distributionData: [],
  trendData: [],
  filteredActivitiesForTimeline: [],
  handleLoadMore: mockHandleLoadMore,
};

let hookState: Record<string, unknown> = { ...defaultHookState };

vi.mock("./useUserDetailPanel", () => ({
  useUserDetailPanel: () => hookState,
}));

vi.mock("./UserFincaGallery", () => ({
  UserFincaGallery: () => <div>Galería de fincas</div>,
}));

vi.mock("@/widgets/dashboard/users/UserAvatarUpload", () => ({
  UserAvatarUpload: () => <div>Avatar</div>,
}));

import { UserDetailPanel } from "./UserDetailPanel";

const sampleUser: UserWithProfile = {
  id: 12,
  fullname: "Carlos Mendoza",
  email: "carlos@villaluz.co",
  identification: "10203040",
  phone: "3001234567",
  role: "Operario",
  status: true,
  approval_status: "approved",
};

describe("UserDetailPanel (modularizado)", () => {
  it("renderiza encabezado, pestañas accesibles y estado vacío de actividad", () => {
    hookState = { ...defaultHookState };
    render(
      <UserDetailPanel
        item={sampleUser}
        currentUser={{ id: 1, role: "Administrador" }}
        navigate={vi.fn()}
        chatContactIds={new Set([12])}
      />,
    );

    expect(screen.getByText("Carlos Mendoza")).toBeInTheDocument();
    expect(screen.getByRole("tablist", { name: "Secciones del perfil" })).toBeInTheDocument();
    expect(screen.getAllByRole("tab")).toHaveLength(4);
    expect(
      screen.getByText("Sin actividad reciente registrada para generar gráficos."),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("tab", { name: /Historial/i }));
    expect(mockSetActiveTab).toHaveBeenCalledWith("history");
  });

  it("muestra información personal en la pestaña de contacto", () => {
    hookState = { ...defaultHookState, activeTab: "contact" };
    render(
      <UserDetailPanel
        item={sampleUser}
        currentUser={{ id: 1, role: "Administrador" }}
        navigate={vi.fn()}
        chatContactIds={new Set([12])}
      />,
    );

    expect(screen.getByText("Información Personal y de Contacto")).toBeInTheDocument();
    expect(screen.getByText("10203040")).toBeInTheDocument();
    expect(screen.getByText("Finca La Esperanza")).toBeInTheDocument();
    expect(screen.getByText("120 días desde el registro")).toBeInTheDocument();
  });

  it("muestra estado vacío en historial y dispara cambio de filtro", () => {
    hookState = { ...defaultHookState, activeTab: "history" };
    render(
      <UserDetailPanel
        item={sampleUser}
        currentUser={{ id: 1, role: "Administrador" }}
        navigate={vi.fn()}
        chatContactIds={new Set([12])}
      />,
    );

    expect(
      screen.getByText("Sin registros de actividad que coincidan con el filtro."),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Controles/i }));
    expect(mockSetHistoryFilter).toHaveBeenCalledWith("controls");
  });
});
