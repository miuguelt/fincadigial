import { format } from 'date-fns';
import { es } from 'date-fns/locale';

export type UserActivityType =
  | 'animal_created'
  | 'disease_treated'
  | 'control_performed'
  | 'treatment_applied'
  | 'genetic_improvement'
  | 'field_management';

export interface UserActivity {
  id: string;
  date: string;
  type: UserActivityType;
  title: string;
  description: string;
  animalRecord?: string;
  status?: string;
}

export interface UserHistoryStats {
  totalActivities: number;
  animalsManaged: number;
  diseasesHandled: number;
  controlsPerformed: number;
  treatmentsApplied: number;
  geneticImprovements: number;
  recentActivities: number;
}

export interface UserHistoryModalProps {
  user: {
    id?: number;
    identification: string | number;
    fullname: string;
    email: string;
    phone?: string;
    address?: string;
    role: string;
    status: boolean | string | number;
  };
  onClose: () => void;
}

export const formatHistoryDate = (dateString: string): string => {
  try {
    return format(new Date(dateString), 'PPP', { locale: es });
  } catch {
    return dateString;
  }
};
