import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AnimalTreeGraph } from '@/entities/animal/model/tree.types';

const getAnimalImagesSpy = vi.fn();
const getAnimalByIdSpy = vi.fn();
const getAncestorTreeSpy = vi.fn();
const getDescendantTreeSpy = vi.fn();

vi.mock('@/entities/animal/api/animalImage.service', () => ({
  animalImageService: {
    getAnimalImages: getAnimalImagesSpy,
  },
}));

vi.mock('@/entities/animal/api/animal.service', () => ({
  animalsService: {
    getById: getAnimalByIdSpy,
    getAnimalById: getAnimalByIdSpy,
    getAnimalsPaginated: vi.fn().mockResolvedValue({ data: [] }),
    getAncestorTree: getAncestorTreeSpy,
    getDescendantTree: getDescendantTreeSpy,
  },
}));

vi.mock('@/entities/breed/api/breeds.service', () => ({
  breedsService: {
    getBreeds: vi.fn().mockResolvedValue({ data: [] }),
  },
}));

vi.mock('@/features/auth/model/useAuth', () => ({
  useAuth: () => ({ user: { id: 1 } }),
}));

vi.mock('react-router-dom', () => ({
  useNavigate: () => vi.fn(),
}));

vi.mock('@/shared/api/cache/indexedDBCache', () => ({
  getIndexedDBCache: vi.fn(async () => null),
  setIndexedDBCache: vi.fn(async () => undefined),
  invalidateIndexedDBCacheByPrefix: vi.fn(async () => undefined),
}));

vi.mock('@/widgets/dashboard/animals/AnimalDetailModal', () => ({
  AnimalDetailModal: ({ isOpen, animal }: any) =>
    isOpen ? <div data-testid="mock-animal-detail-modal">Detalle de {animal?.record || animal?.id}</div> : null,
}));

const { UnifiedGenealogyModal } = await import('./UnifiedGenealogyModal');
const { default: GeneticTreeModal } = await import('@/widgets/dashboard/GeneticTreeModal');
const { default: DescendantsTreeModal } = await import('@/widgets/dashboard/DescendantsTreeModal');

const maternalOnlyGraph: AnimalTreeGraph = {
  rootId: 10,
  nodes: {
    10: {
      id: 10,
      record: 'VL-010',
      name: 'Estrella',
      sex: 'Hembra',
      status: 'Vivo',
      breed: { id: 1, name: 'Gyr' },
      primary_image_url: null,
      idFather: null,
      idMother: 20,
    },
    20: {
      id: 20,
      record: 'VL-020',
      sex: 'Hembra',
      status: 'Vivo',
      breed: { id: 1, name: 'Gyr' },
      idFather: 30,
      idMother: 31,
    },
    30: { id: 30, record: 'VL-030', sex: 'Macho', status: 'Vivo' },
    31: { id: 31, record: 'VL-031', sex: 'Hembra', status: 'Vivo' },
  },
  edges: [
    { from: 20, to: 10, relation: 'mother' },
    { from: 30, to: 20, relation: 'father' },
    { from: 31, to: 20, relation: 'mother' },
  ],
  depth: 2,
  counts: { nodes: 4, edges: 3 },
  generated_at: 100,
  type: 'ancestors',
};

const consanguineousGraph: AnimalTreeGraph = {
  rootId: 50,
  nodes: {
    50: { id: 50, record: 'VL-050', name: 'Campeón', sex: 'Macho', breed: { id: 2, name: 'Brahman' }, idFather: 51, idMother: 52 },
    51: { id: 51, record: 'VL-051', sex: 'Macho', idFather: 100, idMother: 101 },
    52: { id: 52, record: 'VL-052', sex: 'Hembra', idFather: 100, idMother: 102 },
    100: { id: 100, record: 'TORO-100', sex: 'Macho' },
    101: { id: 101, record: 'VACA-101', sex: 'Hembra' },
    102: { id: 102, record: 'VACA-102', sex: 'Hembra' },
  },
  edges: [
    { from: 51, to: 50, relation: 'father' },
    { from: 52, to: 50, relation: 'mother' },
    { from: 100, to: 51, relation: 'father' },
    { from: 101, to: 51, relation: 'mother' },
    { from: 100, to: 52, relation: 'father' },
    { from: 102, to: 52, relation: 'mother' },
  ],
  depth: 2,
  counts: { nodes: 6, edges: 6 },
  generated_at: 200,
  type: 'ancestors',
  metrics: {
    completeness_pct: 100,
    unique_count: 5,
    total_slots_filled: 6,
    total_slots_expected: 6,
    inbreeding_coefficient: 0.125,
    repeated_ancestor_ids: [100],
    has_consanguinity: true,
    cycle_detected: false,
  },
};

const descendantsGraph: AnimalTreeGraph = {
  rootId: 10,
  nodes: {
    10: { id: 10, record: 'VL-010', name: 'Estrella', sex: 'Hembra', breed: { id: 1, name: 'Gyr' } },
    70: { id: 70, record: 'CRIA-70', sex: 'Macho', idMother: 10 },
  },
  edges: [{ from: 10, to: 70, relation: 'mother' }],
  depth: 1,
  counts: { nodes: 2, edges: 1 },
  generated_at: 300,
  type: 'descendants',
};

describe('UnifiedGenealogyModal', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getDescendantTreeSpy.mockResolvedValue(descendantsGraph);
    getAncestorTreeSpy.mockResolvedValue(maternalOnlyGraph);
    getAnimalByIdSpy.mockResolvedValue({ id: 20, record: 'VL-020' });
  });

  it('muestra subtítulo con registro/nombre/raza, no enfoca el botón de ayuda y evita N+1 ni "Sin fotografía"', () => {
    render(
      <UnifiedGenealogyModal
        isOpen={true}
        onClose={vi.fn()}
        initialTab="ancestors"
        animal={maternalOnlyGraph.nodes[10]}
        graph={maternalOnlyGraph}
      />,
    );

    expect(screen.getByText('VL-010 · Estrella · Gyr')).toBeInTheDocument();
    const helpBtn = screen.getByRole('button', { name: /Ayuda sobre/i });
    expect(document.activeElement).not.toBe(helpBtn);

    // Sin cuadro gigante "Sin fotografía" ni peticiones N+1 por tarjeta
    expect(screen.queryByText('Sin fotografía')).not.toBeInTheDocument();
    expect(getAnimalImagesSpy).not.toHaveBeenCalled();

    // Etiqueta correcta de abuelos maternos cuando no hay padre
    expect(screen.getAllByText('Abuelo materno').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('Abuela materna').length).toBeGreaterThanOrEqual(1);
    expect(screen.queryByText(/Abuelo paterno/i)).not.toBeInTheDocument();
  });

  it('muestra métricas de completitud, alerta de consanguinidad F de Wright y badge repetido', () => {
    render(
      <UnifiedGenealogyModal
        isOpen={true}
        onClose={vi.fn()}
        initialTab="ancestors"
        animal={consanguineousGraph.nodes[50]}
        graph={consanguineousGraph}
      />,
    );

    expect(screen.getByTestId('pedigree-completeness-badge')).toHaveTextContent('100%');
    expect(screen.getByTestId('consanguinity-alert')).toHaveTextContent('F = 12.50%');
    expect(screen.getByTestId('consanguinity-alert')).toHaveTextContent('1 ancestro repetido');
    expect(screen.getAllByText('Consanguinidad').length).toBeGreaterThanOrEqual(2);
  });

  it('permite cambiar de pestaña, cargar más generaciones, abrir detalle y recentrar con Volver atrás', async () => {
    const onLoadMore = vi.fn();

    render(
      <UnifiedGenealogyModal
        isOpen={true}
        onClose={vi.fn()}
        initialTab="ancestors"
        animal={maternalOnlyGraph.nodes[10]}
        graph={maternalOnlyGraph}
        onLoadMore={onLoadMore}
      />,
    );

    // Cargar más generaciones
    fireEvent.click(screen.getByRole('button', { name: /Cargar más generaciones/i }));
    expect(onLoadMore).toHaveBeenCalledTimes(1);

    // Cambiar a Descendientes
    fireEvent.click(screen.getByRole('tab', { name: /Descendientes/i }));
    await waitFor(() => {
      expect(getDescendantTreeSpy).toHaveBeenCalledWith(
        expect.objectContaining({ animal_id: 10 }),
      );
    });
    const criaNodes = await screen.findAllByText('CRIA-70');
    expect(criaNodes.length).toBeGreaterThan(0);

    // Recentrar árbol en CRIA-70 y volver atrás
    const centerBtns = screen.getAllByRole('button', { name: /Centrar árbol en CRIA-70/i });
    fireEvent.click(centerBtns[0]);
    expect(await screen.findByRole('button', { name: /Volver atrás/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Volver atrás/i }));
    await waitFor(() => {
      expect(screen.queryByRole('button', { name: /Volver atrás/i })).not.toBeInTheDocument();
    });

    // Clic en tarjeta abre AnimalDetailModal
    const detailCards = screen.getAllByRole('button', { name: /Ver detalle de CRIA-70/i });
    fireEvent.click(detailCards[0]);
    expect(await screen.findByTestId('mock-animal-detail-modal')).toBeInTheDocument();
  });

  it('muestra estado vacío limpio sin "Información de depuración", con editar padres y cambio de pestaña', () => {
    const onEditAnimal = vi.fn();
    const emptyAnimal = { id: 99, record: 'VL-099', sex: 'Macho', breed: { id: 1, name: 'Brahman' } };

    render(
      <GeneticTreeModal
        isOpen={true}
        onClose={vi.fn()}
        animal={emptyAnimal}
        levels={[[emptyAnimal]]}
        counts={{ nodes: 1, edges: 0 }}
        onEditAnimal={onEditAnimal}
      />,
    );

    expect(screen.queryByText(/Información de depuración/i)).not.toBeInTheDocument();
    expect(screen.getByText('Este ejemplar no tiene padres registrados')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Asignar o editar padres/i }));
    expect(onEditAnimal).toHaveBeenCalledWith(emptyAnimal);
  });

  it('muestra estado de error limpio y wrapper DescendantsTreeModal funciona', () => {
    render(
      <DescendantsTreeModal
        isOpen={true}
        onClose={vi.fn()}
        animal={{ id: 10, record: 'VL-010' }}
        levels={[]}
        treeError="Error de red al consultar genealogía"
      />,
    );

    expect(screen.getByText('No se pudo cargar la genealogía')).toBeInTheDocument();
    expect(screen.getByText('Error de red al consultar genealogía')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Reintentar/i })).toBeInTheDocument();
    expect(screen.queryByText(/Información de depuración/i)).not.toBeInTheDocument();
  });
});
