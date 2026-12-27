import React, { useCallback, useMemo, useState } from 'react';
import { useToast } from '@/app/providers/ToastContext';
import type { AnimalResponse } from '@/shared/api/generated/swaggerTypes';
import { Tabs } from '@/shared/ui/tabs';
import { AnimalActionModalInstance } from '@/widgets/dashboard/AnimalActionModalInstance';
import { TreatmentSuppliesModal } from '../treatments/TreatmentSuppliesModal';
import { AnimalModalHero } from './animal-modal-content/AnimalModalHero';
import { AnimalModalTabsBar } from './animal-modal-content/AnimalModalTabsBar';
import { AnimalModalTabsPanels } from './animal-modal-content/AnimalModalTabsPanels';
import {
  computeBentoDaysInField,
  computeBentoGdpStats,
  computeCurrentPotreroName,
  computeDiseaseCounts,
  computeGrowthAlerts,
  computeHealthLabel,
  downloadAnimalExport,
} from './animal-modal-content/helpers';
import type {
  AnimalActionModalMode,
  AnimalActionModalType,
  AnimalModalContentProps,
} from './animal-modal-content/types';
import { useAnimalModalData } from './animal-modal-content/useAnimalModalData';
import { AnimalQuickActionsBar } from './components/AnimalQuickActionsBar';
import { ItemDetailModal } from './ItemDetailModal';

export function AnimalModalContent({
  animal,
  breedLabel,
  fatherLabel,
  motherLabel,
  onFatherClick,
  onMotherClick,
  currentUserId,
  onOpenHistory,
  onOpenAncestorsTree,
  onOpenDescendantsTree,
  onEdit,
  onReplicate,
  scrollContainerRef,
}: AnimalModalContentProps) {
  const { showToast } = useToast();
  const [activeTab, setActiveTab] = useState<string>('resumen');
  const [refreshTrigger, setRefreshTrigger] = useState(0);
  const savedScrollTopRef = React.useRef(0);
  const [isDownloadingReport, setIsDownloadingReport] = useState(false);
  const [isDownloadingSeries, setIsDownloadingSeries] = useState(false);
  const [suppliesTreatment, setSuppliesTreatment] = useState<any | null>(null);
  const [actionModalType, setActionModalType] = useState<AnimalActionModalType | null>(null);
  const [actionModalMode, setActionModalMode] = useState<AnimalActionModalMode>('create');
  const [selectedItem, setSelectedItem] = useState<any>(null);

  const data = useAnimalModalData(animal.id, showToast);
  const { catalogOptions } = data;

  const preserveScroll = useCallback(() => {
    if (scrollContainerRef?.current) savedScrollTopRef.current = scrollContainerRef.current.scrollTop;
  }, [scrollContainerRef]);

  const restoreScroll = useCallback(() => {
    const node = scrollContainerRef?.current;
    if (node) requestAnimationFrame(() => { node.scrollTop = savedScrollTopRef.current; });
  }, [scrollContainerRef]);

  const openModal = (type: AnimalActionModalType, mode: AnimalActionModalMode, item: any = null) => {
    setActionModalType(type);
    setActionModalMode(mode);
    setSelectedItem(item);
  };

  const closeActionModal = () => {
    setActionModalType(null);
    setSelectedItem(null);
  };

  const runExport = async (kind: 'pdf' | 'csv', setBusy: (v: boolean) => void, isBusy: boolean) => {
    if (!animal.id || isBusy) return;
    setBusy(true);
    const record = animal.record || `animal_${animal.id}`;
    const date = new Date().toISOString().split('T')[0];
    try {
      await downloadAnimalExport(
        kind === 'pdf'
          ? `/exports/animal/${animal.id}/health-report.pdf`
          : `/exports/animal/${animal.id}/health-dataseries.csv`,
        kind === 'pdf' ? `ficha_${record}_${date}.pdf` : `historial_${record}_${date}.csv`,
      );
      showToast(
        kind === 'pdf' ? 'Reporte del animal generado correctamente' : 'Serie de peso y temperatura descargada',
        'success',
      );
    } catch (err) {
      console.error(`Error descargando ${kind} del animal:`, err);
      showToast(
        kind === 'pdf' ? 'No se pudo descargar el reporte del animal' : 'No se pudo descargar la serie',
        'error',
      );
    } finally {
      setBusy(false);
    }
  };

  const gender = animal.sex || animal.gender;
  const status = animal.status || 'Vivo';
  const hasAnimalImages = !data.imagesLoading && data.animalImages.length > 0;
  const isFemale = gender === 'Hembra';

  const healthLabel = useMemo(() => computeHealthLabel(data.diseases, status), [data.diseases, status]);
  const healthAlerts = useMemo(() => computeGrowthAlerts(data.controls), [data.controls]);
  const currentPotreroName = useMemo(
    () => computeCurrentPotreroName(data.fields, catalogOptions.fieldOptions, animal),
    [data.fields, catalogOptions.fieldOptions, animal],
  );
  const bentoDaysInField = useMemo(() => computeBentoDaysInField(data.fields), [data.fields]);
  const bentoGdpStats = useMemo(() => computeBentoGdpStats(data.controls), [data.controls]);
  const { activeDiseasesCount, curedDiseasesCount } = useMemo(
    () => computeDiseaseCounts(data.diseases),
    [data.diseases],
  );

  const growthCount = data.controls.length + (isFemale || data.milkRecords.length > 0 ? data.milkRecords.length : 0);
  const healthCount =
    data.vaccinations.length +
    data.treatments.length +
    (data.reproductionHistory?.events?.length || 0) +
    data.geneticImprovements.length;

  return (
    <>
      <div
        ref={scrollContainerRef}
        data-testid="animal-detail"
        role="region"
        aria-label={`Detalle del animal ${animal.record || animal.id}`}
        className="space-y-4 pb-2"
      >
        <AnimalModalHero
          animal={animal}
          breedLabel={breedLabel}
          gender={gender}
          status={status}
          healthLabel={healthLabel}
          hasRecentTreatments={data.hasRecentTreatments}
          hasAnimalImages={hasAnimalImages}
          animalImages={data.animalImages}
          refreshTrigger={refreshTrigger}
          currentUserId={currentUserId}
          isBusyRefreshing={data.loading || data.isManualRefreshing}
          isDownloadingReport={isDownloadingReport}
          isDownloadingSeries={isDownloadingSeries}
          onEdit={onEdit}
          onReplicate={onReplicate}
          onDownloadReport={() => runExport('pdf', setIsDownloadingReport, isDownloadingReport)}
          onDownloadSeries={() => runExport('csv', setIsDownloadingSeries, isDownloadingSeries)}
          onManualRefresh={() => {
            data.setIsManualRefreshing(true);
            data.handleRefresh();
          }}
          onOpenHistory={onOpenHistory}
          onOpenAncestorsTree={onOpenAncestorsTree}
          onOpenDescendantsTree={onOpenDescendantsTree}
          onRefresh={data.handleRefresh}
        />

        <AnimalQuickActionsBar onAction={(type) => openModal(type, 'create')} />

        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full space-y-3">
          <AnimalModalTabsBar
            growthCount={growthCount}
            healthCount={healthCount}
            fieldsCount={data.fields.length}
            imagesCount={data.animalImages.length}
          />
          <AnimalModalTabsPanels
            animal={animal}
            breedLabel={breedLabel}
            fatherLabel={fatherLabel}
            motherLabel={motherLabel}
            isFemale={isFemale}
            currentPotreroName={currentPotreroName}
            bentoDaysInField={bentoDaysInField}
            bentoGdpStats={bentoGdpStats}
            activeDiseasesCount={activeDiseasesCount}
            curedDiseasesCount={curedDiseasesCount}
            healthAlerts={healthAlerts}
            controls={data.controls}
            vaccinations={data.vaccinations}
            treatments={data.treatments}
            diseases={data.diseases}
            fields={data.fields}
            geneticImprovements={data.geneticImprovements}
            milkRecords={data.milkRecords}
            reproductionHistory={data.reproductionHistory}
            animalImages={data.animalImages}
            refreshTrigger={refreshTrigger}
            catalogOptions={catalogOptions}
            confirmingDeleteId={data.confirmingDeleteId}
            deletingItemId={data.deletingItemId}
            onFatherClick={onFatherClick}
            onMotherClick={onMotherClick}
            onOpenAncestorsTree={onOpenAncestorsTree}
            onOpenDescendantsTree={onOpenDescendantsTree}
            onOpenModal={openModal}
            onDeleteRecord={data.handleDeleteRecord}
            onOpenSuppliesModal={setSuppliesTreatment}
            onRefresh={data.handleRefresh}
            onGalleryUpdate={() => {
              preserveScroll();
              setRefreshTrigger((prev) => prev + 1);
              setTimeout(restoreScroll, 0);
            }}
          />
        </Tabs>

        {actionModalType && selectedItem && actionModalMode === 'view' && (
          <ItemDetailModal
            type={actionModalType}
            item={selectedItem}
            options={{
              diseases: catalogOptions.diseaseOptions,
              fields: catalogOptions.fieldOptions,
              vaccines: catalogOptions.vaccineOptions,
              users: catalogOptions.userOptions,
            }}
            onClose={closeActionModal}
            onEdit={() => setActionModalMode('edit')}
            onDelete={() => data.handleDeleteRecord(actionModalType, selectedItem)}
            zIndex={2000}
          />
        )}

        {actionModalType && actionModalMode !== 'view' && (
          <AnimalActionModalInstance
            animal={animal as AnimalResponse}
            type={actionModalType}
            mode={actionModalMode === 'edit' ? 'create' : actionModalMode}
            currentUserId={currentUserId}
            editingItem={selectedItem}
            zIndex={2000}
            onRefreshParent={data.handleRefresh}
            onClose={closeActionModal}
          />
        )}
      </div>

      <TreatmentSuppliesModal
        isOpen={!!suppliesTreatment}
        onClose={() => setSuppliesTreatment(null)}
        treatment={suppliesTreatment}
        zIndex={2100}
      />
    </>
  );
}
