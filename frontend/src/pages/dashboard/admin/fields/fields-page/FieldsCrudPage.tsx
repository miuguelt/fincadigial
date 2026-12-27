import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { fieldService } from '@/entities/field/api/field.service';
import { foodTypesService } from '@/entities/food-type/api/foodTypes.service';
import { useAuth } from '@/features/auth/model/useAuth';
import type { FieldResponse } from '@/shared/api/generated/swaggerTypes';
import { useGlobalViewMode } from '@/shared/hooks/useGlobalViewMode';
import type { CRUDConfig } from '@/shared/types/crud';
import { AdminCRUDPage } from '@/widgets/admin-crud';
import { FieldDetailsModal } from '@/widgets/analytics/FieldDetailsModal';
import { FieldActionsMenu } from '@/widgets/dashboard/FieldActionsMenu';
import { buildFieldColumns } from './columns';
import {
  INITIAL_FIELD_FORM_DATA,
  buildFieldFormSections,
  mapFieldResponseToForm,
  validateFieldForm,
} from './formConfig';
import { PotreroCard } from './PotreroCard';
import {
  FieldsStatusHeading,
  PremiumFieldsHeader,
} from './PremiumFieldsHeader';
import type { FieldFormInput, FieldItem, FoodTypeOption } from './types';

interface FieldsCrudPageProps {
  viewSwitcher: React.ReactNode;
  onOpenAforo?: (field?: FieldResponse | null) => void;
  onOpenRestModal?: () => void;
}

export const FieldsCrudPage: React.FC<FieldsCrudPageProps> = ({
  viewSwitcher,
  onOpenAforo,
}) => {
  const { userRole } = useAuth() as any;
  const isCampesino = userRole === 'Operario' || userRole === 'Aprendiz';

  const [foodTypeOptions, setFoodTypeOptions] = useState<FoodTypeOption[]>([]);
  const [viewMode] = useGlobalViewMode();
  const [currentItems, setCurrentItems] = useState<FieldItem[]>([]);

  const [isAnimalsOpen, setIsAnimalsOpen] = useState(false);
  const [modalField, setModalField] = useState<FieldResponse | null>(null);
  const [isDetailOpen, setIsDetailOpen] = useState(false);
  const [detailField, setDetailField] = useState<FieldResponse | null>(null);

  const openAnimalsForField = useCallback((field: FieldItem) => {
    setModalField(field);
    setIsAnimalsOpen(true);
  }, []);

  const openFieldDetail = useCallback((field: FieldItem) => {
    setDetailField(field);
    setIsDetailOpen(true);
  }, []);

  const foodTypeMap = useMemo(() => {
    const map = new Map<number, string>();
    foodTypeOptions.forEach((opt) => map.set(opt.value, opt.label));
    return map;
  }, [foodTypeOptions]);

  const columns = useMemo(
    () => buildFieldColumns(foodTypeMap, openAnimalsForField),
    [foodTypeMap, openAnimalsForField],
  );

  const formSections = useMemo(
    () => buildFieldFormSections(foodTypeOptions),
    [foodTypeOptions],
  );

  useEffect(() => {
    try {
      localStorage.setItem('adminFieldsViewMode', viewMode);
    } catch {
      /* silencioso */
    }
  }, [viewMode]);

  useEffect(() => {
    (async () => {
      try {
        const res: any = await foodTypesService.getFoodTypes?.({
          page: 1,
          limit: 1000,
        });
        const list = Array.isArray(res) ? res : (res?.data ?? res?.items ?? []);
        setFoodTypeOptions(
          (list || []).map((ft: any) => ({
            value: ft.id,
            label: ft.food_type || ft.name || ft.description || `ID ${ft.id}`,
          })),
        );
      } catch (err) {
        console.warn('[fields] Error al cargar tipos de alimento', err);
      }
    })();
  }, []);

  const renderFieldCard = (item: FieldItem) => {
    const foodTypeLabel = item.food_type_id
      ? foodTypeMap.get(Number(item.food_type_id)) || `ID ${item.food_type_id}`
      : '-';

    return (
      <PotreroCard
        potrero={item}
        foodTypeLabel={foodTypeLabel}
        onVerAnimales={openAnimalsForField}
        onOpenDetail={openFieldDetail}
        onOpenAforo={onOpenAforo}
      />
    );
  };

  const crudConfig: CRUDConfig<FieldItem, FieldFormInput> & Record<string, any> =
    {
      title: 'Potreros',
      hideTitle: true,
      headerLeading: <FieldsStatusHeading />,
      entityName: 'Potrero',
      columns,
      formSections,
      searchPlaceholder: 'Buscar por nombre o ubicación',
      emptyStateMessage: 'No hay potreros creados',
      emptyStateDescription:
        'Crea el primer potrero para registrar su capacidad, ubicación y manejo.',
      emptyStateIcon: 'IconMap2',
      enableDetailModal: false,
      enableCreateModal: !isCampesino,
      enableEditModal: !isCampesino,
      enableDelete: !isCampesino,
      defaultLimit: 24,
      pageSizeOptions: [12, 24, 48, 96],
      additionalFilters: {
        sort_by: 'animal_count',
        sort_order: 'desc',
      },
      customHeader: (
        <PremiumFieldsHeader
          items={currentItems}
          compact={viewMode === 'table'}
        />
      ),
      themeColor: 'emerald',
      viewMode,
      renderCard: renderFieldCard,
      cardGridClassName:
        'grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5 lg:gap-6 !auto-rows-max',
      customToolbar: viewSwitcher,
      toolbarPlacement: 'row',
      customActions: isCampesino
        ? undefined
        : (record: any) => (
            <div className="flex items-center gap-1">
              <FieldActionsMenu field={record as FieldResponse} />
            </div>
          ),
    };

  return (
    <>
      <AdminCRUDPage<FieldItem, FieldFormInput>
        config={crudConfig as any}
        service={fieldService}
        initialFormData={INITIAL_FIELD_FORM_DATA}
        mapResponseToForm={mapFieldResponseToForm}
        validateForm={validateFieldForm}
        onItemsChange={setCurrentItems}
        realtime={true}
        pollIntervalMs={0}
        refetchOnFocus={false}
        refetchOnReconnect={true}
        enhancedHover={true}
      />

      <FieldDetailsModal
        field={isAnimalsOpen ? (modalField as any) : null}
        fieldId={modalField?.id}
        isOpen={isAnimalsOpen}
        onClose={() => setIsAnimalsOpen(false)}
        initialTab="animals"
      />

      <FieldDetailsModal
        field={isDetailOpen ? (detailField as any) : null}
        fieldId={detailField?.id}
        isOpen={isDetailOpen}
        onClose={() => setIsDetailOpen(false)}
        initialTab="overview"
      />
    </>
  );
};
