import { FoodTypeLink } from '@/entities/food-type/ui';
import { getStandardRestDays } from '@/features/potreros';
import type { CRUDColumn } from '@/shared/types/crud';
import { FieldOccupancyBar } from './FieldOccupancyBar';
import {
  getElapsedDays,
  getOccupancyPalette,
  getStateSemaphore,
} from './helpers';
import type { FieldItem } from './types';

function renderRestStatusCell(
  item: FieldItem,
  foodTypeMap: Map<number, string>,
) {
  const actual = item.animal_count ?? 0;
  const foodTypeName = item.food_type_id
    ? foodTypeMap.get(item.food_type_id)
    : undefined;
  const restDaysReq =
    item.rest_days || getStandardRestDays(foodTypeName || item.handlings);

  if (actual > 0) {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-bold bg-blue-500/10 text-blue-700 dark:text-blue-300 border border-blue-500/20 whitespace-nowrap">
        🐮 En pastoreo
      </span>
    );
  }
  if (item.last_grazing_date) {
    const elapsed = getElapsedDays(item.last_grazing_date);
    const remaining = Math.max(0, restDaysReq - elapsed);
    if (remaining === 0) {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-bold bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20 whitespace-nowrap">
          🌿 Listo ({elapsed}d)
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-bold bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-500/20 whitespace-nowrap">
        ⏳ Descanso ({remaining}d)
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-bold bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20 whitespace-nowrap">
      🌿 Listo
    </span>
  );
}

export function buildFieldColumns(
  foodTypeMap: Map<number, string>,
  onOpenAnimals: (field: FieldItem) => void,
): CRUDColumn<FieldItem>[] {
  return [
    {
      key: 'id',
      label: 'Código',
      sortable: true,
      render: (value) => (
        <span className="font-mono text-[11px] bg-secondary/30 px-1.5 py-0.5 rounded">
          {value}
        </span>
      ),
    },
    { key: 'name', label: 'Nombre', sortable: true },
    {
      key: 'state',
      label: 'Estado',
      sortable: true,
      render: (value) => {
        const semaphore = getStateSemaphore(value as string);
        return (
          <div className="flex items-center gap-2">
            <span
              className={`w-2 h-2 rounded-full flex-shrink-0 ${semaphore.dot}`}
            />
            <span className={`text-xs font-medium ${semaphore.text}`}>
              {(value as string) || '-'}
            </span>
          </div>
        );
      },
    },
    {
      key: 'rest_status' as any,
      label: 'Reposo / Forraje',
      render: (_value, item) => renderRestStatusCell(item, foodTypeMap),
    },
    {
      key: 'location' as any,
      label: 'Ubicación',
      render: (_value, item) => item.location || item.ubication || '-',
    },
    { key: 'area', label: 'Área', sortable: true },
    {
      key: 'animal_count' as any,
      label: 'Animales',
      render: (_value, item) => {
        const animalCount = item.animal_count ?? 0;
        const capacityNum = parseInt(item.capacity || '0', 10) || 0;
        const hasCapacity = capacityNum > 0;
        const pct = hasCapacity
          ? Math.round((animalCount / capacityNum) * 100)
          : 0;
        const palette = getOccupancyPalette(pct, hasCapacity, animalCount);
        return (
          <div className="flex items-center gap-2">
            <span
              className={`px-2.5 py-1 rounded-md text-xs font-semibold ${palette.badge}`}
            >
              {animalCount}
            </span>
          </div>
        );
      },
    },
    {
      key: 'occupancy' as any,
      label: 'Ocupación',
      render: (_value, item) => (
        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation?.();
            onOpenAnimals(item);
          }}
          className="min-w-[160px] group text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 rounded-md"
          title="Ver animales en este potrero"
        >
          <FieldOccupancyBar
            animalCount={item.animal_count ?? 0}
            capacity={item.capacity || ''}
            area={item.area}
          />
        </button>
      ),
    },
    {
      key: 'food_type_id',
      label: 'Tipo de Alimento',
      render: (value) => {
        if (!value) return '-';
        const id = Number(value);
        return <FoodTypeLink id={id} label={foodTypeMap.get(id) || `Tipo ${id}`} />;
      },
    },
    {
      key: 'management',
      label: 'Manejo',
      render: (_value, item) => item.management || item.handlings || '-',
    },
    {
      key: 'created_at',
      label: 'Creado',
      sortable: true,
      render: (value) =>
        value ? new Date(value as string).toLocaleDateString('es-CO') : '-',
    },
  ];
}
