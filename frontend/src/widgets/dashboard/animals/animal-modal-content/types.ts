import type React from 'react';
import type { AnimalResponse } from '@/shared/api/generated/swaggerTypes';

export type AnimalActionModalType =
  | 'genetic_improvement'
  | 'animal_disease'
  | 'animal_field'
  | 'vaccination'
  | 'treatment'
  | 'control';

export type AnimalActionModalMode = 'create' | 'list' | 'view' | 'edit';

export type AnimalRecordItem = AnimalResponse & { [k: string]: any };

export type ShowToastFn = (
  message: string,
  type?: 'success' | 'error' | 'warning' | 'info',
) => void;

export interface AnimalModalContentProps {
  animal: AnimalRecordItem;
  breedLabel: string;
  fatherLabel: string;
  motherLabel: string;
  onFatherClick?: (fatherId: number) => void;
  onMotherClick?: (motherId: number) => void;
  currentUserId?: number;
  onOpenHistory?: () => void;
  onOpenAncestorsTree?: () => void;
  onOpenDescendantsTree?: () => void;
  onEdit?: () => void;
  onReplicate?: () => void;
  scrollContainerRef?: React.RefObject<HTMLDivElement>;
}

export interface AnimalRefreshTriggers {
  genetic: number;
  diseases: number;
  fields: number;
  vaccinations: number;
  treatments: number;
  controls: number;
  images: number;
  reproduction: number;
  milk: number;
  general: number;
}

export interface AnimalCatalogOptions {
  diseaseOptions: Record<number, string>;
  fieldOptions: Record<number, string>;
  vaccineOptions: Record<number, string>;
  userOptions: Record<number, string>;
}

export interface GdpStats {
  gdp: string;
  weightDiff: string;
  daysDiff: number;
}
