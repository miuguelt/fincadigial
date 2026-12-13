import React, { useState, useEffect, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useToast } from '@/app/providers/ToastContext';
import { useOnlineStatus } from '@/shared/hooks/useOnlineStatus';
import { offlineQueue } from '@/shared/api/offline/offlineQueue';
import { animalsService } from '@/entities/animal/api/animal.service';
import { getTodayColombia } from '@/shared/utils/dateUtils';
import { IconMilk } from '@/shared/ui/icons';
import {
  QuickFormShell, QCard, QField, QLabel,
  QInput, QSelect, QChipGroup, QSubmitButton,
  QNumberStepper,
} from './QuickFormShell';
import api from '@/shared/api/client';
import { wasQueuedOffline } from '@/shared/api/offlineResult';
import { emitDataRefresh } from '@/shared/utils/dataRefresh';
import { formatMessageFromCode, readStandardErrorPayload } from '@/shared/api/error-parser';

type Turno = 'Mañana' | 'Tarde' | 'Total';

const TURNOS: { label: string; value: Turno }[] = [
  { label: 'Mañana', value: 'Mañana' },
  { label: 'Tarde',  value: 'Tarde' },
  { label: 'Total',  value: 'Total' },
];

export default function QuickMilk() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { showToast } = useToast();
  const { isOnline } = useOnlineStatus();

  const handleClose = () => {
    const newParams = new URLSearchParams(searchParams);
    newParams.delete('quick');
    setSearchParams(newParams, { replace: true });
  };

  const [animalId, setAnimalId]     = useState('');
  const [litros, setLitros]         = useState('');
  const [turno, setTurno]           = useState<Turno>('Mañana');
  const [fecha, setFecha]           = useState(getTodayColombia());
  const [notas, setNotas]           = useState('');
  const [guardando, setGuardando]   = useState(false);
  const [animales, setAnimales]     = useState<{ value: string; label: string }[]>([]);
  const [cargando, setCargando]     = useState(true);

  const cargarAnimales = useCallback(async (force = false) => {
    try {
      const resp = await animalsService.getAnimals({
        limit: 200,
        sex: 'Hembra',
        status: 'Vivo',
        is_lactating: true,
        cache_bust: force ? Date.now() : undefined,
      });
      const lista = Array.isArray(resp) ? resp : (resp as any)?.data ?? [];
      const lactantes = lista.filter((a: any) => Boolean(a.is_lactating));
      setAnimales(lactantes.map((a: any) => ({
        value: String(a.id),
        label: `${a.record}${a.breed?.name ? ` — ${a.breed.name}` : ''}`,
      })));
    } catch {
      showToast('No se pudo cargar la lista de vacas en lactancia', 'error');
    } finally {
      setCargando(false);
    }
  }, [showToast]);

  useEffect(() => {
    void cargarAnimales(false);

    const handleRefresh = (e: Event) => {
      const detail = (e as CustomEvent).detail || {};
      const resource = String(detail?.resource || detail?.endpoint || '').toLowerCase();
      if (!resource || resource.includes('animal')) {
        void cargarAnimales(typeof navigator === 'undefined' || navigator.onLine !== false);
      }
    };
    window.addEventListener('crud:refetch', handleRefresh);
    window.addEventListener('server-resource-changed', handleRefresh);
    return () => {
      window.removeEventListener('crud:refetch', handleRefresh);
      window.removeEventListener('server-resource-changed', handleRefresh);
    };
  }, [cargarAnimales]);

  const turnoToSession = (t: Turno): 'AM' | 'PM' | 'Extra' => {
    switch (t) {
      case 'Mañana': return 'AM';
      case 'Tarde': return 'PM';
      case 'Total': return 'Extra';
      default: return 'AM';
    }
  };

  const saveProduction = async (keepOpen: boolean) => {
    if (!animalId) { showToast('Selecciona una vaca en lactancia', 'error'); return; }
    const parsedLiters = Number(litros);
    if (!litros.trim() || !Number.isFinite(parsedLiters) || parsedLiters < 0 || parsedLiters > 80) {
      showToast('Ingresa los litros correctamente (entre 0 y 80 L)', 'error');
      return;
    }

    setGuardando(true);
    const payload = {
      animal_id: Number(animalId),
      date: fecha,
      liters: parsedLiters,
      milking_session: turnoToSession(turno),
      notes: notas || undefined,
    };

    try {
      let pendiente = !isOnline;
      if (!isOnline) {
        await offlineQueue.enqueue('POST', 'milk-production', payload);
      } else {
        // Sin red, el cliente encola la escritura y responde 202: no está
        // registrada todavía, así que no se anuncia como tal.
        pendiente = wasQueuedOffline(await api.post('/milk-production', payload));
      }
      if (!pendiente) emitDataRefresh('milk-production');
      if (keepOpen) {
        showToast(pendiente
          ? 'Ordeño guardado sin señal. Selecciona la siguiente vaca.'
          : 'Ordeño guardado. Selecciona la siguiente vaca.', 'success');
        setAnimalId('');
        setLitros('');
        setNotas('');
      } else {
        showToast(pendiente
          ? 'Producción guardada sin señal. Se enviará al volver la conexión.'
          : 'Producción de leche registrada correctamente.', 'success');
        handleClose();
      }
    } catch (error) {
      showToast(formatMessageFromCode(readStandardErrorPayload(error)) || 'No se pudo guardar. Intenta de nuevo.', 'error');
    } finally {
      setGuardando(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await saveProduction(false);
  };

  return (
    <QuickFormShell titulo="Registrar Leche" icon={IconMilk} colorHeader="bg-primary">
      <form onSubmit={handleSubmit} className="space-y-4">
        {!cargando && animales.length === 0 && (
          <div className="rounded-2xl border border-amber-300/70 bg-amber-50 p-4 text-xs text-amber-900 dark:border-amber-800/40 dark:bg-amber-950/30 dark:text-amber-200">
            <p className="font-bold">No hay vacas en lactancia registradas</p>
            <p className="mt-1 text-amber-800 dark:text-amber-300">
              Solo se pueden ordeñar vacas que tengan parto registrado y no hayan entrado a periodo de secado.
            </p>
          </div>
        )}

        <QCard>
          <QField>
            <QLabel htmlFor="animal">¿De qué vaca estás ordeñando?</QLabel>
            <QSelect
              id="animal"
              value={animalId}
              onChange={setAnimalId}
              placeholder={cargando ? 'Cargando vacas en lactancia...' : '— Selecciona la vaca —'}
              options={animales}
              disabled={cargando || animales.length === 0}
            />
          </QField>
        </QCard>

        <QCard>
          <QField>
            <QLabel htmlFor="litros">¿Cuántos litros dio?</QLabel>
            <QNumberStepper
              id="litros"
              value={litros}
              onChange={setLitros}
              unit="L"
              min={0}
              max={80}
              step={0.5}
              presets={[0.5, 1, 2, 5]}
              placeholder="0.0"
              disabled={guardando}
            />
          </QField>
        </QCard>

        <QCard>
          <QField>
            <QLabel>¿En qué turno ordeñaste?</QLabel>
            <QChipGroup<Turno>
              value={turno}
              options={TURNOS}
              onChange={setTurno}
            />
          </QField>
        </QCard>

        <QCard>
          <QField>
            <QLabel htmlFor="fecha">Fecha del ordeño</QLabel>
            <QInput
              id="fecha"
              type="date"
              max={getTodayColombia()}
              value={fecha}
              onChange={(e) => setFecha(e.target.value)}
              required
            />
          </QField>
        </QCard>

        <QCard>
          <QField>
            <QLabel htmlFor="notas">Observaciones (opcional)</QLabel>
            <QInput
              id="notas"
              type="text"
              value={notas}
              onChange={(e) => setNotas(e.target.value)}
              placeholder="Ej: leche con sangre, mastitis..."
            />
          </QField>
        </QCard>

        <div className="space-y-2.5">
          <QSubmitButton loading={guardando} color="bg-primary" disabled={cargando || animales.length === 0}>
            Guardar Producción
          </QSubmitButton>
          <QSubmitButton
            type="button"
            variant="secondary"
            loading={guardando}
            disabled={cargando || animales.length === 0}
            onClick={() => void saveProduction(true)}
          >
            Guardar y seguir con otra vaca
          </QSubmitButton>
        </div>
      </form>
    </QuickFormShell>
  );
}
