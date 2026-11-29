import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import LandingPage from './LandingPage';
import { AuthContext } from '@/app/providers/AuthenticationContext';
import { AuthContextType, Role } from '@/entities/user/model/types';

function createAuthValue(overrides: Partial<AuthContextType> = {}): AuthContextType {
  return {
    user: null,
    role: null,
    name: null,
    login: vi.fn(),
    logout: vi.fn(),
    isAuthenticated: false,
    loading: false,
    checkAuthStatus: vi.fn().mockResolvedValue(undefined),
    ...overrides,
  };
}

function stubMatchMedia(matchesDesktop: boolean) {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    configurable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: query.includes('min-width: 640px') ? matchesDesktop : false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  });
}

function renderLanding(authOverrides: Partial<AuthContextType> = {}) {
  const authValue = createAuthValue(authOverrides);
  return render(
    <MemoryRouter initialEntries={['/']}>
      <AuthContext.Provider value={authValue}>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/login" element={<div>Pantalla Login</div>} />
          <Route path="/admin/dashboard" element={<div>Panel Administrador</div>} />
        </Routes>
      </AuthContext.Provider>
    </MemoryRouter>,
  );
}

describe('LandingPage', () => {
  beforeEach(() => {
    stubMatchMedia(true);
  });

  it('muestra jerarquía accesible, terminología SENA Vélez y tarjetas sin altura rígida ni text-justify', () => {
    const { container } = renderLanding();

    const mainHeading = screen.getByRole('heading', {
      level: 1,
      name: /Sistema de Gestión Finca Villa Luz/i,
    });
    expect(mainHeading).toBeInTheDocument();
    expect(
      screen.getByText(/Gestión integral del ganado, potreros y controles sanitarios en tiempo real/i),
    ).toBeInTheDocument();
    expect(screen.getByText(/Ubicación:\s*Vélez, Santander/i)).toBeInTheDocument();
    expect(
      screen.getAllByText(/Centro de Gestión Agroempresarial del Oriente/i).length,
    ).toBeGreaterThanOrEqual(2);

    expect(container.querySelector('.h-48')).toBeNull();
    expect(container.querySelector('.text-justify')).toBeNull();
  });

  it('navega a /login desde el botón principal y desde la barra superior cuando no hay sesión', async () => {
    const user = userEvent.setup();
    renderLanding();

    await user.click(screen.getByRole('button', { name: /Ingresar al Sistema/i }));
    expect(screen.getByText('Pantalla Login')).toBeInTheDocument();
  });

  it('navega a /login desde el botón Ingresar de la barra superior en escritorio', async () => {
    const user = userEvent.setup();
    renderLanding();

    await user.click(screen.getByRole('button', { name: /Iniciar sesión/i }));
    expect(screen.getByText('Pantalla Login')).toBeInTheDocument();
  });

  it('muestra acceso directo al panel para un usuario administrador autenticado', async () => {
    const user = userEvent.setup();
    renderLanding({
      isAuthenticated: true,
      loading: false,
      role: Role.Administrador,
      user: {
        id: 1,
        identification: 123456,
        fullname: 'Admin Prueba',
        password: '',
        email: 'admin@villaluz.edu.co',
        role: Role.Administrador,
        status: 1,
      },
    });

    await user.click(screen.getByRole('button', { name: /Ir al panel/i }));
    expect(screen.getByText('Panel Administrador')).toBeInTheDocument();
  });

  it('permite abrir y cerrar el menú móvil cuando el viewport es pequeño', async () => {
    stubMatchMedia(false);
    const user = userEvent.setup();
    renderLanding();

    const openBtn = screen.getByRole('button', { name: 'Abrir menú' });
    await user.click(openBtn);
    expect(screen.getByRole('button', { name: 'Cerrar menú' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Cerrar menú' }));
    expect(screen.getByRole('button', { name: 'Abrir menú' })).toBeInTheDocument();
  });
});
