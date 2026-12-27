import { FIELD_STATES } from '@/shared/constants/enums';
import type { CRUDFormSection } from '@/shared/types/crud';
import type { FieldFormInput, FieldItem, FoodTypeOption } from './types';

export const INITIAL_FIELD_FORM_DATA: FieldFormInput = {
  name: '',
  ubication: '',
  area: '',
  capacity: '',
  state: 'Disponible',
  handlings: '',
  gauges: '',
  food_type_id: undefined,
  rest_days: '30',
  grazing_days: '3',
};

export function mapFieldResponseToForm(item: FieldItem): FieldFormInput {
  return {
    name: item.name || '',
    ubication: item.ubication || item.location || '',
    area: item.area || '',
    capacity: item.capacity || '',
    state: item.state || 'Disponible',
    handlings: item.handlings || item.management || '',
    gauges: item.gauges || item.measurements || '',
    food_type_id: item.food_type_id,
    rest_days: item.rest_days != null ? String(item.rest_days) : '30',
    grazing_days: item.grazing_days != null ? String(item.grazing_days) : '3',
  };
}

export function validateFieldForm(formData: FieldFormInput): string | null {
  if (!formData.name?.trim()) return 'El nombre es obligatorio.';
  if (!formData.area?.trim()) return 'El área es obligatoria.';
  if (!formData.state) return 'El estado es obligatorio.';
  if (formData.capacity?.trim()) {
    const parsed = parseInt(formData.capacity, 10);
    if (Number.isNaN(parsed) || !/^\d+$/.test(formData.capacity.trim())) {
      return 'La capacidad debe ser un número entero válido (ej: 50).';
    }
    if (parsed <= 0) return 'La capacidad debe ser mayor a 0.';
  }
  return null;
}

export function buildFieldFormSections(
  foodTypeOptions: FoodTypeOption[],
): CRUDFormSection<FieldFormInput>[] {
  return [
    {
      title: 'Información Básica',
      gridCols: 2,
      fields: [
        {
          name: 'name',
          label: 'Nombre del Potrero',
          type: 'text',
          required: true,
          placeholder: 'Ej: Sector 34 / El Mango',
        },
        {
          name: 'area',
          label: 'Área (ha)',
          type: 'text',
          required: true,
          placeholder: 'Ej: 3.5',
        },
        {
          name: 'state',
          label: 'Estado',
          type: 'select',
          required: true,
          options: FIELD_STATES as any,
        },
        {
          name: 'food_type_id',
          label: 'Tipo de Pasto / Forraje',
          type: 'select',
          options: foodTypeOptions,
          placeholder:
            'Seleccionar tipo de pasto (Kikuyo, Brachiaria, Mombaza...)',
        },
      ],
    },
    {
      title: 'Planificación de Rotación',
      gridCols: 2,
      fields: [
        {
          name: 'rest_days',
          label: 'Días de Descanso (Rebrote)',
          type: 'text',
          placeholder: 'Ej: 30',
          helperText:
            'Días requeridos de descanso antes del próximo pastoreo',
        },
        {
          name: 'grazing_days',
          label: 'Días Máx. de Ocupación',
          type: 'text',
          placeholder: 'Ej: 3',
          helperText: 'Días continuos máximos recomendados para el lote',
        },
      ],
    },
    {
      title: 'Capacidad y Manejo',
      gridCols: 2,
      fields: [
        {
          name: 'ubication',
          label: 'Ubicación / Sector',
          type: 'text',
          placeholder: 'Ej: Zona Alta / Lote 3',
        },
        {
          name: 'capacity',
          label: 'Capacidad (animales)',
          type: 'text',
          placeholder: 'Solo números. Ej: 50',
          helperText: 'Ingrese solo números enteros. Ejemplo: 50',
        },
        {
          name: 'handlings',
          label: 'Manejo / Fuente de Agua',
          type: 'textarea',
          placeholder: 'Bebederos, sombrío, división de cerca, etc.',
          colSpan: 2,
        },
        {
          name: 'gauges',
          label: 'Mediciones / Aforo',
          type: 'textarea',
          placeholder: 'Historial de aforos y observaciones del suelo',
          colSpan: 2,
        },
      ],
    },
  ];
}
