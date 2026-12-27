import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { ImageManager } from './ImageManager';
import {
  animalImageService,
  type AnimalImage,
} from '@/entities/animal/api/animalImage.service';

const showToastMock = vi.fn();

vi.mock('@/app/providers/ToastContext', () => ({
  useToast: () => ({ showToast: showToastMock }),
}));

const sampleImages: AnimalImage[] = [
  {
    id: 1,
    animal_id: 7,
    filename: 'vaca-principal.jpg',
    filepath: '/uploads/vaca-principal.jpg',
    file_size: 20480,
    mime_type: 'image/jpeg',
    is_primary: true,
    url: 'https://example.com/vaca-principal.jpg',
    created_at: '2026-12-01T10:00:00Z',
    updated_at: '2026-12-01T10:00:00Z',
  },
  {
    id: 2,
    animal_id: 7,
    filename: 'vaca-perfil.png',
    filepath: '/uploads/vaca-perfil.png',
    file_size: 15360,
    mime_type: 'image/png',
    is_primary: false,
    url: 'https://example.com/vaca-perfil.png',
    created_at: '2026-12-02T10:00:00Z',
    updated_at: '2026-12-02T10:00:00Z',
  },
];

describe('ImageManager', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    showToastMock.mockReset();
    if (typeof URL.createObjectURL !== 'function') {
      Object.defineProperty(URL, 'createObjectURL', {
        configurable: true,
        writable: true,
        value: vi.fn(() => 'blob:preview'),
      });
    } else {
      vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:preview');
    }
    if (typeof URL.revokeObjectURL !== 'function') {
      Object.defineProperty(URL, 'revokeObjectURL', {
        configurable: true,
        writable: true,
        value: vi.fn(),
      });
    } else {
      vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    }
  });

  it('muestra estado de carga y luego estado vacío cuando no hay imágenes', async () => {
    let resolveFn!: (value: unknown) => void;
    vi.spyOn(animalImageService, 'getAnimalImages').mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveFn = resolve;
        }) as Promise<any>
    );

    render(<ImageManager animalId={7} />);
    expect(screen.getByText('Cargando imágenes...')).toBeInTheDocument();

    resolveFn({ success: true, data: { animal_id: 7, total: 0, images: [] } });
    expect(await screen.findByText('Cargar nuevas imágenes')).toBeInTheDocument();
  });

  it('muestra alerta de error cuando falla la carga inicial', async () => {
    vi.spyOn(animalImageService, 'getAnimalImages').mockRejectedValue(
      new Error('Fallo de conexión')
    );

    render(<ImageManager animalId={7} />);
    expect(await screen.findByText('Fallo de conexión')).toBeInTheDocument();
  });

  it('renderiza la galería con initialImages, permite selección múltiple y abre vista previa', async () => {
    const onSelectionChange = vi.fn();
    render(
      <ImageManager
        animalId={7}
        initialImages={sampleImages}
        allowMultipleSelection
        onSelectionChange={onSelectionChange}
      />
    );

    expect(screen.getByText('2 imagen(es)')).toBeInTheDocument();
    expect(screen.getByText('Principal')).toBeInTheDocument();

    fireEvent.click(screen.getByLabelText('Seleccionar vaca-perfil.png'));
    await waitFor(() => {
      expect(onSelectionChange).toHaveBeenLastCalledWith([sampleImages[1]]);
    });

    fireEvent.click(screen.getByLabelText('Ver vaca-principal.jpg en grande'));
    expect(await screen.findByLabelText('Cerrar vista previa')).toBeInTheDocument();
  });

  it('abre el panel de carga y valida tipos de archivo no permitidos', () => {
    render(<ImageManager animalId={7} initialImages={[]} />);
    fireEvent.click(screen.getByRole('button', { name: 'Subir' }));

    const fileInput = screen.getByLabelText('Seleccionar archivos de imagen');
    const badFile = new File(['data'], 'documento.pdf', { type: 'application/pdf' });
    fireEvent.change(fileInput, { target: { files: [badFile] } });

    expect(
      screen.getByText(/documento\.pdf: Solo se permiten JPG, JPEG, PNG, WEBP o GIF/i)
    ).toBeInTheDocument();
  });

  it('elimina una imagen confirmada y notifica al consumidor', async () => {
    const deleteSpy = vi
      .spyOn(animalImageService, 'deleteImage')
      .mockResolvedValue({ success: true } as any);
    const onGalleryUpdate = vi.fn();
    vi.spyOn(window, 'confirm').mockReturnValue(true);

    render(
      <ImageManager
        animalId={7}
        initialImages={sampleImages}
        onGalleryUpdate={onGalleryUpdate}
      />
    );

    fireEvent.click(screen.getByLabelText('Eliminar vaca-perfil.png'));
    await waitFor(() => {
      expect(deleteSpy).toHaveBeenCalledWith(2);
      expect(onGalleryUpdate).toHaveBeenCalledTimes(1);
    });
    expect(screen.getByText('1 imagen(es)')).toBeInTheDocument();
  });
});
