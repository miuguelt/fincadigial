import { useCallback, useMemo, useState, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import type { AnimalInput } from '@/shared/api/generated/swaggerTypes';
import { AdminCRUDPage } from '@/widgets/admin-crud';
import { AnimalImagePreUpload } from '@/widgets/dashboard/animals/AnimalImagePreUpload';
import { animalsService } from '@/entities/animal/api/animal.service';
import { AnimalPageOverlays, type AnimalPageOverlaysProps } from './AnimalPageOverlays';
import { AnimalsFirstAnimalGuide } from './AnimalsFirstAnimalGuide';
import { AnimalsQuickFilters } from './AnimalsQuickFilters';
import { AnimalsSummaryPanel } from './AnimalsSummaryPanel';
import {
  computeAnimalSummary,
  filterAnimalsByQuickFilter,
  type AnimalSummaryRecord,
  type QuickFilterId,
} from '../utils/animalSummary';
import type { AnimalCrudConfig, AnimalRecord } from '../config/crud.config';

function AnimalImageField({ files, onChange }: { files: File[]; onChange: (files: File[]) => void }) {
  return <div className="relative rounded-xl p-4 border border-border/40 bg-gradient-to-br from-card/30 via-card/20 to-transparent shadow-sm backdrop-blur-sm"><div className="mb-4 pb-2 border-b border-border/30"><h3 className="text-base sm:text-lg font-semibold bg-gradient-to-r from-foreground to-foreground/70 bg-clip-text text-transparent flex items-center gap-2"><span className="h-1.5 w-1.5 rounded-full bg-primary animate-pulse" />Imágenes del Animal (Opcional)</h3></div><AnimalImagePreUpload files={files} onChange={onChange} maxFiles={20} /></div>;
}

interface AnimalCrudContentProps {
  config: AnimalCrudConfig;
  initialFormData: Partial<AnimalInput>;
  mapResponseToForm: (item: any) => Partial<AnimalInput>;
  validateForm: (data: Partial<AnimalInput>) => string | null;
  renderDetail: (item: any) => ReactNode;
  onFormDataChange: (data: Partial<AnimalInput>) => void;
  pendingImages: File[];
  setPendingImages: (files: File[]) => void;
  overlays: AnimalPageOverlaysProps;
}

export function AnimalCrudContent({ config, initialFormData, mapResponseToForm, validateForm, renderDetail, onFormDataChange, pendingImages, setPendingImages, overlays }: AnimalCrudContentProps) {
  const location = useLocation();
  // Recomendación de arranque: cuando la finca aún no tiene animales, invitamos
  // a crear el primero antes del listado.
  const [hasAnimals, setHasAnimals] = useState(true);
  const [allAnimals, setAllAnimals] = useState<AnimalSummaryRecord[]>([]);
  const [quickFilter, setQuickFilter] = useState<QuickFilterId>('all');

  const summary = useMemo(() => computeAnimalSummary(allAnimals), [allAnimals]);

  const filterItems = useCallback(
    (items: AnimalRecord[]) => filterAnimalsByQuickFilter(items, quickFilter),
    [quickFilter]
  );

  const enhancedConfig = useMemo<AnimalCrudConfig>(() => {
    if (allAnimals.length === 0 && quickFilter === 'all') {
      return config;
    }

    return {
      ...config,
      customHeader: (
        <div className="space-y-3">
          {config.customHeader}
          <AnimalsSummaryPanel summary={summary} />
          <AnimalsQuickFilters
            activeFilter={quickFilter}
            counts={summary.quickFilterCounts}
            onSelectFilter={setQuickFilter}
          />
        </div>
      ),
    };
  }, [allAnimals.length, config, quickFilter, summary]);

  return (
    <>
      {!hasAnimals && <AnimalsFirstAnimalGuide currentPath={location.pathname} />}
      <AdminCRUDPage
        config={enhancedConfig}
        service={animalsService}
        initialFormData={initialFormData}
        mapResponseToForm={mapResponseToForm}
        validateForm={validateForm}
        customDetailContent={renderDetail}
        onOpenDetail={(item: any) => overlays.detail.onOpenAnimal(Number(item.id))}
        onFormDataChange={onFormDataChange}
        onAllItemsChange={(items) => {
          const list = items ?? [];
          setAllAnimals(list);
          setHasAnimals(list.length > 0);
        }}
        filterItems={filterItems}
        realtime
        pollIntervalMs={0}
        refetchOnFocus={false}
        refetchOnReconnect
        enhancedHover
        additionalFormContent={(_formData: any, editingItem: any) => editingItem ? null : <AnimalImageField files={pendingImages} onChange={setPendingImages} />}
      />
      <AnimalPageOverlays {...overlays} />
    </>
  );
}
