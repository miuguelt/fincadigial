import { Calendar, Filter, Search } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/ui/select';

interface UserHistoryFiltersProps {
  searchTerm: string;
  selectedActivityType: string;
  selectedDateRange: string;
  onSearchChange: (value: string) => void;
  onActivityTypeChange: (value: string) => void;
  onDateRangeChange: (value: string) => void;
  onClear: () => void;
}

export function UserHistoryFilters({
  searchTerm,
  selectedActivityType,
  selectedDateRange,
  onSearchChange,
  onActivityTypeChange,
  onDateRangeChange,
  onClear,
}: UserHistoryFiltersProps) {
  return (
    <div className="flex flex-col md:flex-row gap-4 mb-6 p-4 bg-muted/50 rounded-lg">
      <div className="flex-1">
        <div className="relative">
          <Search
            className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground w-4 h-4"
            aria-hidden="true"
          />
          <Input
            placeholder="Buscar actividades, animales..."
            aria-label="Buscar actividades y animales"
            value={searchTerm}
            onChange={(e) => onSearchChange(e.target.value)}
            className="pl-10"
          />
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <Select value={selectedActivityType} onValueChange={onActivityTypeChange}>
          <SelectTrigger className="w-full sm:w-48" aria-label="Tipo de Actividad">
            <Filter className="w-4 h-4 mr-2" aria-hidden="true" />
            <SelectValue placeholder="Tipo de Actividad" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todas las actividades</SelectItem>
            <SelectItem value="animal_created">Animales registrados</SelectItem>
            <SelectItem value="disease_treated">Enfermedades tratadas</SelectItem>
            <SelectItem value="control_performed">Controles realizados</SelectItem>
            <SelectItem value="treatment_applied">Tratamientos aplicados</SelectItem>
            <SelectItem value="genetic_improvement">Mejoras genéticas</SelectItem>
            <SelectItem value="field_management">Gestión de Potreros</SelectItem>
          </SelectContent>
        </Select>

        <Select value={selectedDateRange} onValueChange={onDateRangeChange}>
          <SelectTrigger className="w-full sm:w-40" aria-label="Período">
            <Calendar className="w-4 h-4 mr-2" aria-hidden="true" />
            <SelectValue placeholder="Período" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todo el tiempo</SelectItem>
            <SelectItem value="week">Última semana</SelectItem>
            <SelectItem value="month">Último mes</SelectItem>
            <SelectItem value="year">Último año</SelectItem>
          </SelectContent>
        </Select>

        <Button type="button" variant="outline" onClick={onClear}>
          Limpiar
        </Button>
      </div>
    </div>
  );
}
