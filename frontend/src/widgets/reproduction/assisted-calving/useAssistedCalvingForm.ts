import { useMemo, useState } from 'react';
import { useAnimals } from '@/entities/animal/model/useAnimals';
import { reproductionService } from '@/entities/reproduction/api/reproduction.service';
import { getTodayColombia } from '@/shared/utils/dateUtils';
import {
  DELIVERY_OPTIONS,
  createInitialCalf,
  type CalfItem,
  type DeliveryType,
  type ShowToastFn,
} from './types';

interface UseAssistedCalvingFormParams {
  motherId?: number;
  onComplete?: () => void;
  showToast: ShowToastFn;
}

export function useAssistedCalvingForm({
  motherId,
  onComplete,
  showToast,
}: UseAssistedCalvingFormParams) {
  const { animals, loading: loadingAnimals } = useAnimals({
    filters: { sex: 'Hembra' },
    limit: 250,
  });

  const [loading, setLoading] = useState(false);
  const [selectedMotherId, setSelectedMotherId] = useState<string>(
    motherId ? motherId.toString() : '',
  );
  const [motherSearch, setMotherSearch] = useState('');
  const [isSearchingMother, setIsSearchingMother] = useState(false);
  const [eventDate, setEventDate] = useState<string>(getTodayColombia());
  const [deliveryType, setDeliveryType] = useState<DeliveryType>('Eutocico');
  const [placentaExpelled, setPlacentaExpelled] = useState<boolean>(true);
  const [selectedComplications, setSelectedComplications] = useState<string[]>([
    'Sin complicaciones',
  ]);
  const [customComplications, setCustomComplications] = useState<string>('');
  const [isTwins, setIsTwins] = useState<boolean>(false);
  const [calves, setCalves] = useState<CalfItem[]>([
    createInitialCalf(1, 'Hembra', '35'),
  ]);

  const selectedMother = useMemo(() => {
    if (!selectedMotherId || !animals) return null;
    return (
      animals.find((a: any) => Number(a.id) === Number(selectedMotherId)) ||
      null
    );
  }, [selectedMotherId, animals]);

  const filteredMothers = useMemo(() => {
    if (!animals) return [];
    const term = motherSearch.toLowerCase().trim();
    if (!term) return animals.slice(0, 15);
    return animals
      .filter((a: any) => {
        const record = (a.record || '').toLowerCase();
        const alias = (a.alias || a.name || '').toLowerCase();
        const breed = (a.breed?.name || a.breed_name || '').toLowerCase();
        return (
          record.includes(term) || alias.includes(term) || breed.includes(term)
        );
      })
      .slice(0, 20);
  }, [animals, motherSearch]);

  const handleToggleTwins = (twins: boolean) => {
    setIsTwins(twins);
    if (twins && calves.length === 1) {
      setCalves([calves[0], createInitialCalf(2, 'Macho', '32')]);
    } else if (!twins && calves.length > 1) {
      setCalves([calves[0]]);
    }
  };

  const updateCalf = (calfId: number, field: keyof CalfItem, value: any) => {
    setCalves((prev) =>
      prev.map((calf) =>
        calf.id === calfId ? { ...calf, [field]: value } : calf,
      ),
    );
  };

  const handleTogglePlacenta = () => {
    const nextVal = !placentaExpelled;
    setPlacentaExpelled(nextVal);
    if (!nextVal) {
      if (!selectedComplications.includes('Retención placentaria')) {
        setSelectedComplications((prev) => [
          ...prev.filter((comp) => comp !== 'Sin complicaciones'),
          'Retención placentaria',
        ]);
      }
      return;
    }
    setSelectedComplications((prev) => {
      const filtered = prev.filter((comp) => comp !== 'Retención placentaria');
      return filtered.length === 0 ? ['Sin complicaciones'] : filtered;
    });
  };

  const handleToggleComplication = (comp: string) => {
    if (comp === 'Sin complicaciones') {
      setSelectedComplications(['Sin complicaciones']);
      setPlacentaExpelled(true);
      return;
    }

    let updated = selectedComplications.filter(
      (item) => item !== 'Sin complicaciones',
    );
    if (updated.includes(comp)) {
      updated = updated.filter((item) => item !== comp);
      if (updated.length === 0) updated = ['Sin complicaciones'];
    } else {
      updated.push(comp);
      if (comp === 'Retención placentaria') setPlacentaExpelled(false);
    }
    setSelectedComplications(updated);
  };

  const handleSuggestRecord = (calfId: number) => {
    const motherRecord = selectedMother?.record || '';
    if (!motherRecord) {
      showToast(
        'Seleccione primero la vaca madre para sugerir el arete',
        'warning',
      );
      return;
    }
    const cleanRecord = motherRecord.replace(/\D/g, '') || motherRecord;
    const suggested = `${cleanRecord}-${calfId === 1 ? '1' : '2'}`;
    updateCalf(calfId, 'record', suggested);
    showToast(`Arete sugerido aplicado: ${suggested}`, 'info');
  };

  const handleSelectMother = (cowId: number) => {
    setSelectedMotherId(cowId.toString());
    setIsSearchingMother(false);
    setMotherSearch('');
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!selectedMotherId) {
      showToast('Debe seleccionar la vaca madre que dio a luz', 'error');
      return;
    }

    setLoading(true);
    try {
      const totalAlive = calves.filter((calf) => calf.is_alive).length;
      const totalDead = calves.filter((calf) => !calf.is_alive).length;

      const compList = [
        ...selectedComplications.filter(
          (item) => item !== 'Sin complicaciones',
        ),
      ];
      if (customComplications.trim()) compList.push(customComplications.trim());
      const complicationsText =
        compList.length > 0 ? compList.join(', ') : 'Ninguna';

      const deliveryLabel =
        DELIVERY_OPTIONS.find((opt) => opt.id === deliveryType)?.label ||
        deliveryType;
      const eventNotes = `Parto ${deliveryLabel}. Placenta expulsada: ${placentaExpelled ? 'Sí' : 'No'}. Complicaciones: ${complicationsText}.`;

      const eventRes = await reproductionService.create({
        animal_id: Number(selectedMotherId),
        event_type: 'Parto',
        event_date: eventDate,
        alive_count: totalAlive,
        dead_count: totalDead,
        complications: compList.length > 0,
        notes: eventNotes,
      } as any);

      for (const calf of calves) {
        const calfNotes = calf.is_alive
          ? `Vigor: ${calf.vitality}. Calostro: ${calf.colostrum_intake ? 'Sí' : 'No'}. Ombligo curado: ${calf.navel_disinfected ? 'Sí' : 'No'}.`
          : 'Mortinato / Nacido muerto.';

        const offspringRes = await reproductionService.createOffspring({
          birth_event_id: eventRes.id,
          sex: calf.sex,
          alive: calf.is_alive,
          birth_weight: calf.birth_weight
            ? parseFloat(calf.birth_weight)
            : undefined,
          notes: calfNotes,
        } as any);

        if (calf.is_alive && calf.record.trim() && offspringRes?.id) {
          try {
            await reproductionService.registerCalfAnimal(offspringRes.id, {
              record: calf.record.trim(),
              sex: calf.sex,
              weight: calf.birth_weight
                ? parseFloat(calf.birth_weight)
                : undefined,
            });
          } catch (regErr: any) {
            console.warn('Advertencia al dar de alta la cría:', regErr);
            showToast(
              `Cría guardada, pero hubo un detalle al ingresar al catálogo: ${regErr.message || 'Arete repetido'}`,
              'warning',
            );
          }
        }
      }

      showToast(
        `Parto registrado exitosamente (${totalAlive} viva${totalAlive !== 1 ? 's' : ''}${totalDead > 0 ? `, ${totalDead} mortinato` : ''})`,
        'success',
      );
      window.dispatchEvent(new CustomEvent('crud:refetch'));
      if (onComplete) onComplete();
    } catch (error: any) {
      showToast(error.message || 'Error al guardar el parto asistido', 'error');
    } finally {
      setLoading(false);
    }
  };

  return {
    loading,
    loadingAnimals,
    selectedMotherId,
    selectedMother,
    filteredMothers,
    motherSearch,
    setMotherSearch,
    isSearchingMother,
    setIsSearchingMother,
    eventDate,
    setEventDate,
    deliveryType,
    setDeliveryType,
    placentaExpelled,
    selectedComplications,
    customComplications,
    setCustomComplications,
    isTwins,
    calves,
    handleSelectMother,
    handleToggleTwins,
    updateCalf,
    handleTogglePlacenta,
    handleToggleComplication,
    handleSuggestRecord,
    handleSubmit,
  };
}
