import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { ModalWrapper } from '@/widgets/registro-operativo/modals/ModalWrapper';
import { animalsService } from '@/entities/animal/api/animal.service';
import { animalMovementsService } from '@/entities/animal/api/animalMovements.service';
import { regulatoryService } from '@/entities/regulatory';
import type { FarmRegulatoryProfile } from '@/entities/regulatory';
import { treatmentsService } from '@/entities/treatment/api/treatments.service';
import { useToast } from '@/app/providers/ToastContext';
import { getTodayColombia } from '@/shared/utils/dateUtils';
import { GSMIAnimalSelectionStep } from './GSMIAnimalSelectionStep';
import { GSMIDestinationStep } from './GSMIDestinationStep';
import { GSMISummaryStep } from './GSMISummaryStep';
import {
  buildDraftMovementPayload,
  buildEmptyDestinationValues,
  extractErrorMessage,
  getAnimalOfficialCode,
  validateDestinationDraft,
} from './gsmiHelpers';
import { generateGSMIPrepPdf } from './gsmiPdfExport';
import type {
  GSMIAnimalCategories,
  GSMIDestinationValues,
  GSMIDraftSaveResult,
  MovementDestinationType,
} from './gsmI.types';

interface GSMIAssistantModalProps {
  open: boolean;
  onClose: () => void;
  animals?: any[];
  fincaName?: string;
  fincaDane?: string;
}

export const GSMIAssistantModal: React.FC<GSMIAssistantModalProps> = ({
  open,
  onClose,
  animals: initialAnimals = [],
  fincaName = '',
  fincaDane = '',
}) => {
  const { showToast } = useToast();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [profile, setProfile] = useState<FarmRegulatoryProfile | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [animalsList, setAnimalsList] = useState<any[]>(initialAnimals);
  const [loadingAnimals, setLoadingAnimals] = useState(false);
  const [animalsError, setAnimalsError] = useState<string | null>(null);
  const [selectedAnimalIds, setSelectedAnimalIds] = useState<Set<number>>(new Set());
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [destType, setDestType] = useState<MovementDestinationType>('slaughterhouse');
  const [destinationValues, setDestinationValues] = useState<GSMIDestinationValues>(
    () => buildEmptyDestinationValues(getTodayColombia()),
  );
  const [activeWithdrawals, setActiveWithdrawals] = useState<Map<number, string>>(
    new Map(),
  );
  const [savingDraft, setSavingDraft] = useState(false);
  const [draftError, setDraftError] = useState<string | null>(null);
  const [draftResult, setDraftResult] = useState<GSMIDraftSaveResult | null>(null);

  useEffect(() => {
    if (!open) return;

    setStep(1);
    setSelectedAnimalIds(new Set());
    setSearchTerm('');
    setCategoryFilter('all');
    setDestinationValues(buildEmptyDestinationValues(getTodayColombia()));
    setDraftError(null);
    setDraftResult(null);
    setAnimalsError(null);

    setProfileLoading(true);
    setProfileError(null);
    regulatoryService
      .getProfile()
      .then((data) => setProfile(data))
      .catch(() => {
        setProfile(null);
        setProfileError(
          'No se pudo cargar el perfil regulatorio (RSPP) del predio.',
        );
      })
      .finally(() => setProfileLoading(false));

    if (initialAnimals.length > 0) {
      setAnimalsList(initialAnimals);
    } else {
      setLoadingAnimals(true);
      animalsService
        .getAnimals({ limit: 500, status: 'Vivo' })
        .then((response: any) => {
          const list = response?.data ?? response?.items ?? response ?? [];
          setAnimalsList(Array.isArray(list) ? list : []);
        })
        .catch(() => {
          setAnimalsList([]);
          setAnimalsError('No se pudo cargar el inventario de animales activos.');
        })
        .finally(() => setLoadingAnimals(false));
    }

    treatmentsService
      .getTreatments({ limit: 500 })
      .then((response: any) => {
        const list = response?.data ?? response?.items ?? response ?? [];
        const today = getTodayColombia();
        const withdrawals = new Map<number, string>();
        if (Array.isArray(list)) {
          list.forEach((treatment: any) => {
            if (
              treatment.withdrawal_end_date &&
              treatment.withdrawal_end_date >= today &&
              treatment.animal_id
            ) {
              withdrawals.set(Number(treatment.animal_id), treatment.withdrawal_end_date);
            }
          });
        }
        setActiveWithdrawals(withdrawals);
      })
      .catch(() => setActiveWithdrawals(new Map()));
  }, [open, initialAnimals]);

  const resolvedFincaName = fincaName.trim() || profile?.finca_name?.trim() || '';
  const resolvedFincaRspp = fincaDane.trim() || profile?.rspp_code?.trim() || '';

  const filteredAnimals = useMemo(
    () =>
      animalsList.filter((animal) => {
        const record = String(animal.record ?? animal.id).toLowerCase();
        const officialCode = (getAnimalOfficialCode(animal) ?? '').toLowerCase();
        const breed = String(animal.breed?.name ?? animal.breed_name ?? '').toLowerCase();
        const term = searchTerm.toLowerCase();
        if (
          !record.includes(term) &&
          !officialCode.includes(term) &&
          !breed.includes(term)
        ) {
          return false;
        }
        if (categoryFilter === 'males') return animal.sex === 'Macho';
        if (categoryFilter === 'females') return animal.sex === 'Hembra';
        if (categoryFilter === 'calves') return (animal.weight || 0) < 180;
        return true;
      }),
    [animalsList, searchTerm, categoryFilter],
  );

  const selectedAnimals = useMemo(
    () => animalsList.filter((animal) => selectedAnimalIds.has(animal.id)),
    [animalsList, selectedAnimalIds],
  );

  const withdrawalAnimalsInSelection = useMemo(
    () => selectedAnimals.filter((animal) => activeWithdrawals.has(animal.id)),
    [selectedAnimals, activeWithdrawals],
  );

  const icaCategories = useMemo<GSMIAnimalCategories>(() => {
    const counts: GSMIAnimalCategories = {
      'Machos Ceba (>400 kg)': { count: 0, weightSum: 0, animals: [] },
      'Machos Levante (200-400 kg)': { count: 0, weightSum: 0, animals: [] },
      'Novillas de Vientre': { count: 0, weightSum: 0, animals: [] },
      'Vacas de Cría / Ordeño': { count: 0, weightSum: 0, animals: [] },
      'Terneros / Crías (<200 kg)': { count: 0, weightSum: 0, animals: [] },
    };

    selectedAnimals.forEach((animal) => {
      const weight = Number(animal.weight) || 0;
      const sex = animal.sex || 'Macho';
      let category = 'Novillas de Vientre';
      if (weight < 200) category = 'Terneros / Crías (<200 kg)';
      else if (sex === 'Macho') {
        category = weight >= 420 ? 'Machos Ceba (>400 kg)' : 'Machos Levante (200-400 kg)';
      } else {
        category = weight >= 400 ? 'Vacas de Cría / Ordeño' : 'Novillas de Vientre';
      }
      counts[category].count += 1;
      counts[category].weightSum += weight;
      counts[category].animals.push(animal);
    });
    return counts;
  }, [selectedAnimals]);

  const totalSelectedWeight = useMemo(
    () => selectedAnimals.reduce((sum, animal) => sum + (Number(animal.weight) || 0), 0),
    [selectedAnimals],
  );

  const handleDestinationValueChange = (
    field: keyof GSMIDestinationValues,
    value: string,
  ) => {
    setDraftError(null);
    setDestinationValues((prev) => ({ ...prev, [field]: value }));
  };

  const toggleSelectAll = () => {
    if (selectedAnimalIds.size === filteredAnimals.length && filteredAnimals.length > 0) {
      setSelectedAnimalIds(new Set());
    } else {
      setSelectedAnimalIds(new Set(filteredAnimals.map((animal) => animal.id)));
    }
  };

  const toggleSelectAnimal = (id: number) => {
    setSelectedAnimalIds((previous) => {
      const next = new Set(previous);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleCopyCodes = async () => {
    const codes = selectedAnimals
      .map((animal) => getAnimalOfficialCode(animal) || animal.record || `#${animal.id}`)
      .join(', ');
    await navigator.clipboard.writeText(codes);
    showToast(`${selectedAnimals.length} códigos copiados al portapapeles`, 'success');
  };

  const handleSaveDraft = async () => {
    const validationError = validateDestinationDraft(destinationValues);
    if (validationError) {
      setDraftError(validationError);
      return;
    }

    setSavingDraft(true);
    setDraftError(null);
    setDraftResult(null);

    const savedIds: number[] = [];
    const failures: Array<{ label: string; reason: string }> = [];

    for (const animal of selectedAnimals) {
      const label = animal.record || `#${animal.id}`;
      try {
        const payload = buildDraftMovementPayload(animal, destType, destinationValues);
        const created = await animalMovementsService.registerMovement(payload);
        if (!created?.id) {
          throw new Error('El servidor no devolvió el identificador del borrador.');
        }
        savedIds.push(created.id);
      } catch (error) {
        failures.push({ label, reason: extractErrorMessage(error) });
      }
    }

    setSavingDraft(false);

    if (savedIds.length === 0) {
      const firstReason = failures[0]?.reason || 'No se pudo guardar ningún borrador.';
      setDraftError(`No se guardó ningún borrador. ${firstReason}`);
      showToast('No se pudo guardar el borrador en movimientos', 'error');
      return;
    }

    setDraftResult({ savedCount: savedIds.length, savedIds, failures });
    showToast(
      failures.length > 0
        ? `Se guardaron ${savedIds.length} borrador(es); ${failures.length} fallaron.`
        : `${savedIds.length} borrador(es) guardados en movimientos.`,
      failures.length > 0 ? 'warning' : 'success',
    );
  };

  const handleGeneratePDF = async () => {
    try {
      await generateGSMIPrepPdf({
        fincaName: resolvedFincaName,
        fincaRspp: resolvedFincaRspp,
        originMunicipality: profile?.municipality_dane_code ?? undefined,
        originHolder: profile?.holder_name ?? undefined,
        destination: destinationValues,
        selectedAnimals,
        categories: icaCategories,
        totalSelectedWeight,
        activeWithdrawals,
      });
      showToast('Hoja de preparación GSMI descargada en PDF', 'success');
    } catch {
      showToast('Error al generar la hoja de preparación en PDF', 'error');
    }
  };

  return (
    <ModalWrapper
      open={open}
      onClose={onClose}
      title="Asistente de preparación GSMI (ICA / SINIGAN V6)"
      size="4xl"
      themeColor="emerald"
      footer={
        step === 2 ? (
          <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-2 px-5 sm:px-6 py-3">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setStep(1)}
              className="w-full sm:w-auto min-h-10 rounded-xl"
            >
              <ArrowLeft className="w-4 h-4 mr-1" />
              Atrás
            </Button>
            <Button
              type="button"
              disabled={selectedAnimalIds.size === 0}
              onClick={() => setStep(3)}
              className="w-full sm:w-auto min-h-10 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-black"
            >
              <span>Generar resumen ({selectedAnimalIds.size})</span>
              <ArrowRight className="w-4 h-4 ml-1" />
            </Button>
          </div>
        ) : (
          <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2 px-5 sm:px-6 py-3">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onClose}
              className="w-full sm:w-auto min-h-10 rounded-xl"
            >
              Cerrar
            </Button>
          </div>
        )
      }
    >
      <div className="space-y-4">
        <div className="grid grid-cols-3 gap-2">
          {[1, 2, 3].map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => setStep(value as 1 | 2 | 3)}
              disabled={value === 3 && selectedAnimalIds.size === 0}
              className={`p-2.5 rounded-xl border text-xs font-bold text-center transition-all ${
                step === value
                  ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                  : 'bg-muted/50 border-border disabled:opacity-50'
              }`}
            >
              {value === 1 && '1. Destino y ruta'}
              {value === 2 && `2. Ganado (${selectedAnimalIds.size})`}
              {value === 3 && '3. Borrador y PDF'}
            </button>
          ))}
        </div>

        {step === 1 && (
          <GSMIDestinationStep
            fincaName={resolvedFincaName}
            fincaRspp={resolvedFincaRspp}
            profileLoading={profileLoading}
            profileError={profileError}
            destinationType={destType}
            values={destinationValues}
            onDestinationTypeChange={setDestType}
            onValueChange={handleDestinationValueChange}
            onNext={() => setStep(2)}
          />
        )}

        {step === 2 && (
          <GSMIAnimalSelectionStep
            animals={filteredAnimals}
            withdrawalAnimals={withdrawalAnimalsInSelection}
            loading={loadingAnimals}
            loadError={animalsError}
            selectedIds={selectedAnimalIds}
            searchTerm={searchTerm}
            categoryFilter={categoryFilter}
            activeWithdrawals={activeWithdrawals}
            destinationType={destType}
            onSearchChange={setSearchTerm}
            onCategoryChange={setCategoryFilter}
            onToggleAll={toggleSelectAll}
            onToggleAnimal={toggleSelectAnimal}
            onBack={() => setStep(1)}
            onNext={() => setStep(3)}
            hideFooter
          />
        )}

        {step === 3 && (
          <GSMISummaryStep
            selectedAnimals={selectedAnimals}
            totalSelectedWeight={totalSelectedWeight}
            categories={icaCategories}
            savingDraft={savingDraft}
            draftError={draftError}
            draftResult={draftResult}
            onSaveDraft={handleSaveDraft}
            onCopy={handleCopyCodes}
            onGeneratePdf={handleGeneratePDF}
            onBack={() => setStep(2)}
          />
        )}
      </div>
    </ModalWrapper>
  );
};

export type { MovementDestinationType } from './gsmI.types';
