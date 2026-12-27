import { Heart } from 'lucide-react';
import { TabsContent } from '@/shared/ui/tabs';
import {
  AnimalFinancesTab,
  AnimalGrowthTab,
  AnimalHealthTab,
  AnimalMilkTab,
  AnimalOverviewTab,
  AnimalPastureTab,
  AnimalReproductionTab,
  AnimalTimelineTab,
} from '../tabs';
import { formatShortDate } from './helpers';
import type {
  AnimalActionModalMode,
  AnimalActionModalType,
  AnimalCatalogOptions,
  AnimalRecordItem,
  GdpStats,
} from './types';

interface AnimalModalTabsPanelsProps {
  animal: AnimalRecordItem;
  breedLabel: string;
  fatherLabel: string;
  motherLabel: string;
  isFemale: boolean;
  currentPotreroName: string;
  bentoDaysInField: number | null;
  bentoGdpStats: GdpStats | null;
  activeDiseasesCount: number;
  curedDiseasesCount: number;
  healthAlerts: any[];
  controls: any[];
  vaccinations: any[];
  treatments: any[];
  diseases: any[];
  fields: any[];
  geneticImprovements: any[];
  milkRecords: any[];
  reproductionHistory: any;
  animalImages: any[];
  refreshTrigger: number;
  catalogOptions: AnimalCatalogOptions;
  confirmingDeleteId: string | number | null;
  deletingItemId: string | number | null;
  onFatherClick?: (fatherId: number) => void;
  onMotherClick?: (motherId: number) => void;
  onOpenAncestorsTree?: () => void;
  onOpenDescendantsTree?: () => void;
  onOpenModal: (type: AnimalActionModalType, mode: AnimalActionModalMode, item?: any) => void;
  onDeleteRecord: (type: AnimalActionModalType, item: any) => Promise<void>;
  onOpenSuppliesModal: (treatment: any) => void;
  onRefresh: (type?: string) => void;
  onGalleryUpdate: () => void;
}

export function AnimalModalTabsPanels({
  animal,
  breedLabel,
  fatherLabel,
  motherLabel,
  isFemale,
  currentPotreroName,
  bentoDaysInField,
  bentoGdpStats,
  activeDiseasesCount,
  curedDiseasesCount,
  healthAlerts,
  controls,
  vaccinations,
  treatments,
  diseases,
  fields,
  geneticImprovements,
  milkRecords,
  reproductionHistory,
  animalImages,
  refreshTrigger,
  catalogOptions,
  confirmingDeleteId,
  deletingItemId,
  onFatherClick,
  onMotherClick,
  onOpenAncestorsTree,
  onOpenDescendantsTree,
  onOpenModal,
  onDeleteRecord,
  onOpenSuppliesModal,
  onRefresh,
  onGalleryUpdate,
}: AnimalModalTabsPanelsProps) {
  return (
    <>
      <TabsContent value="resumen" className="mt-0 focus-visible:outline-none">
        <AnimalOverviewTab
          animal={animal}
          breedLabel={breedLabel}
          fatherLabel={fatherLabel}
          motherLabel={motherLabel}
          currentPotreroName={currentPotreroName}
          bentoDaysInField={bentoDaysInField}
          controls={controls}
          vaccinations={vaccinations}
          treatments={treatments}
          diseases={diseases}
          fields={fields}
          healthAlerts={healthAlerts}
          bentoGdpStats={bentoGdpStats}
          activeDiseasesCount={activeDiseasesCount}
          curedDiseasesCount={curedDiseasesCount}
          onFatherClick={onFatherClick}
          onMotherClick={onMotherClick}
          onRegisterWeight={() => onOpenModal('control', 'create')}
          formatDate={formatShortDate}
        />
      </TabsContent>

      <TabsContent value="crecimiento" className="mt-0 focus-visible:outline-none space-y-6">
        <AnimalGrowthTab
          animal={animal}
          controls={controls}
          formatDate={formatShortDate}
          onAddControl={() => onOpenModal('control', 'create')}
          onViewControl={(item) => onOpenModal('control', 'view', item)}
          onEditControl={(item) => onOpenModal('control', 'edit', item)}
          onDeleteControl={(item) => onDeleteRecord('control', item)}
          confirmingDeleteId={confirmingDeleteId}
          deletingItemId={deletingItemId}
        />
        {(isFemale || milkRecords.length > 0) && (
          <section className="space-y-3 pt-2 border-t border-border/60">
            <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              Producción Lechera y Ordeño
            </h3>
            <AnimalMilkTab animal={animal} milkRecords={milkRecords} formatDate={formatShortDate} />
          </section>
        )}
      </TabsContent>

      <TabsContent value="sanidad" className="mt-0 focus-visible:outline-none space-y-6">
        <AnimalHealthTab
          animal={animal}
          vaccinations={vaccinations}
          treatments={treatments}
          diseases={diseases}
          vaccineOptions={catalogOptions.vaccineOptions}
          diseaseOptions={catalogOptions.diseaseOptions}
          formatDate={formatShortDate}
          onAddRecord={(type) => onOpenModal(type, 'create')}
          onViewRecord={(type, item) => onOpenModal(type, 'view', item)}
          onEditRecord={(type, item) => onOpenModal(type, 'edit', item)}
          onDeleteRecord={(type, item) => onDeleteRecord(type, item)}
          onOpenSuppliesModal={onOpenSuppliesModal}
          onRefreshData={onRefresh}
          confirmingDeleteId={confirmingDeleteId}
          deletingItemId={deletingItemId}
        />
        <section className="space-y-3 pt-2 border-t border-border/60">
          <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
            <Heart className="h-3.5 w-3.5 text-pink-500" aria-hidden="true" />
            <span>Reproducción y Genética</span>
          </h3>
          <AnimalReproductionTab
            animal={animal}
            fatherLabel={fatherLabel}
            motherLabel={motherLabel}
            geneticImprovements={geneticImprovements}
            reproductionHistory={reproductionHistory}
            formatDate={formatShortDate}
            onFatherClick={onFatherClick}
            onMotherClick={onMotherClick}
            onOpenAncestorsTree={onOpenAncestorsTree}
            onOpenDescendantsTree={onOpenDescendantsTree}
            onAddGeneticImprovement={() => onOpenModal('genetic_improvement', 'create')}
            onViewGeneticImprovement={(item) => onOpenModal('genetic_improvement', 'view', item)}
            onEditGeneticImprovement={(item) => onOpenModal('genetic_improvement', 'edit', item)}
            onDeleteGeneticImprovement={(item) => onDeleteRecord('genetic_improvement', item)}
            confirmingDeleteId={confirmingDeleteId}
            deletingItemId={deletingItemId}
            onRefreshHistory={() => onRefresh('reproduction')}
            onOpenAnimal={onFatherClick}
          />
        </section>
      </TabsContent>

      <TabsContent value="potreros" className="mt-0 focus-visible:outline-none">
        <AnimalPastureTab
          animal={animal}
          fields={fields}
          fieldOptions={catalogOptions.fieldOptions}
          formatDate={formatShortDate}
          onAddRecord={(type) => onOpenModal(type, 'create')}
          onViewRecord={(type, item) => onOpenModal(type, 'view', item)}
          onEditRecord={(type, item) => onOpenModal(type, 'edit', item)}
          onDeleteRecord={(type, item) => onDeleteRecord(type, item)}
          confirmingDeleteId={confirmingDeleteId}
          deletingItemId={deletingItemId}
        />
      </TabsContent>

      <TabsContent value="finanzas" className="mt-0 focus-visible:outline-none space-y-6">
        <AnimalFinancesTab
          animal={animal}
          treatments={treatments}
          vaccinations={vaccinations}
          milkRecords={milkRecords}
          formatDate={formatShortDate}
        />
        <section className="space-y-3 pt-2 border-t border-border/60">
          <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
            Bitácora Cronológica y Fotos
          </h3>
          <AnimalTimelineTab
            animal={animal}
            controls={controls}
            vaccinations={vaccinations}
            treatments={treatments}
            diseases={diseases}
            fields={fields}
            geneticImprovements={geneticImprovements}
            animalImages={animalImages}
            refreshTrigger={refreshTrigger}
            vaccineOptions={catalogOptions.vaccineOptions}
            diseaseOptions={catalogOptions.diseaseOptions}
            fieldOptions={catalogOptions.fieldOptions}
            formatDate={formatShortDate}
            onGalleryUpdate={onGalleryUpdate}
          />
        </section>
      </TabsContent>
    </>
  );
}
