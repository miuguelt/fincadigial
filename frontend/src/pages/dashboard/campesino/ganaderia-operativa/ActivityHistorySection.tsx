import {
  Download,
  FileText,
  Maximize2,
  Minimize2,
  Printer,
  RefreshCw,
  Search,
  X,
} from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { cn } from '@/shared/ui/cn.ts';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/ui/select';
import { ActivityHistoryTable } from './ActivityHistoryTable';
import type { RecordType, UnifiedRecord } from './types';

interface HistoryFilters {
  searchTerm: string;
  setSearchTerm: (value: string) => void;
  filterType: RecordType;
  setFilterType: (value: RecordType) => void;
  startDate: string;
  setStartDate: (value: string) => void;
  endDate: string;
  setEndDate: (value: string) => void;
  clearFilters: () => void;
  hasActiveFilters: boolean;
}

interface ActivityHistorySectionProps {
  isFullScreen: boolean;
  onToggleFullScreen: () => void;
  onExportCSV: () => void;
  onExportPDF: () => void;
  loadingHistory: boolean;
  filteredRecords: UnifiedRecord[];
  downloadingId: string | null;
  onDownloadReport: (animalId: number, animalLabel: string) => void;
  filters: HistoryFilters;
}

export function ActivityHistorySection({
  isFullScreen,
  onToggleFullScreen,
  onExportCSV,
  onExportPDF,
  loadingHistory,
  filteredRecords,
  downloadingId,
  onDownloadReport,
  filters,
}: ActivityHistorySectionProps) {
  return (
    <section
      className={cn(
        'bg-white dark:bg-slate-900 border rounded-xl p-5 shadow-sm space-y-6 transition-all duration-200',
        isFullScreen &&
          'fixed inset-0 z-[2000] p-6 h-screen w-screen overflow-auto rounded-none flex flex-col',
      )}
    >
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b pb-4">
        <div className="flex items-center gap-2">
          <div className="p-2 bg-slate-100 dark:bg-slate-800 rounded-xl text-slate-600 dark:text-slate-300">
            <FileText className="w-5 h-5" aria-hidden="true" />
          </div>
          <div>
            <h3 className="font-extrabold text-lg text-slate-800 dark:text-slate-100">
              Historial de labores
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Busca por animal, actividad o fecha cuando necesites consultar
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <Button
            variant="outline"
            size="sm"
            onClick={onToggleFullScreen}
            className="rounded-xl border shadow-sm font-bold text-slate-700 bg-white dark:bg-slate-800 dark:text-slate-200"
            title={
              isFullScreen
                ? 'Salir de Pantalla Completa (ESC)'
                : 'Pantalla Completa'
            }
          >
            {isFullScreen ? (
              <>
                <Minimize2
                  className="w-4 h-4 mr-1.5 text-emerald-500"
                  aria-hidden="true"
                />
                Salir de Pantalla Completa
              </>
            ) : (
              <>
                <Maximize2
                  className="w-4 h-4 mr-1.5 text-emerald-500"
                  aria-hidden="true"
                />
                Pantalla Completa
              </>
            )}
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={onExportCSV}
            className="rounded-xl border shadow-sm font-bold text-slate-700 bg-white"
          >
            <Download className="w-4 h-4 mr-2 text-slate-500" aria-hidden="true" />
            CSV
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={onExportPDF}
            className="rounded-xl bg-emerald-600 hover:bg-emerald-700 border-0 text-white font-bold shadow-md shadow-emerald-500/15"
          >
            <Printer className="w-4 h-4 mr-2" aria-hidden="true" />
            PDF
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 bg-slate-50 dark:bg-slate-800/40 p-4 rounded-lg border">
        <div className="relative">
          <Search
            className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="text"
            placeholder="Buscar animal, notas..."
            aria-label="Buscar animal o notas"
            value={filters.searchTerm}
            onChange={(event) => filters.setSearchTerm(event.target.value)}
            className="w-full bg-white dark:bg-slate-900 border border-slate-200 rounded-xl pl-9 pr-4 py-2 text-sm focus:outline-none focus:border-emerald-500 text-slate-800 dark:text-slate-100 placeholder:text-slate-400"
          />
        </div>

        <div>
          <Select
            value={filters.filterType}
            onValueChange={(value: RecordType) => filters.setFilterType(value)}
          >
            <SelectTrigger className="bg-white dark:bg-slate-900 rounded-xl border">
              <SelectValue placeholder="Categoría" />
            </SelectTrigger>
            <SelectContent className="rounded-xl">
              <SelectItem value="all">Ver todas las labores</SelectItem>
              <SelectItem value="milking">🥛 Producción Ordeño</SelectItem>
              <SelectItem value="transfer">🛣️ Traslados</SelectItem>
              <SelectItem value="disease">🤒 Casos Clínicos</SelectItem>
              <SelectItem value="treatment">💉 Tratamientos Médicos</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div>
          <input
            type="date"
            value={filters.startDate}
            onChange={(event) => filters.setStartDate(event.target.value)}
            placeholder="Fecha inicio"
            title="Fecha Inicio"
            aria-label="Fecha inicio"
            className="w-full bg-white dark:bg-slate-900 border border-slate-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-emerald-500 text-slate-800 dark:text-slate-100"
          />
        </div>

        <div className="relative">
          <input
            type="date"
            value={filters.endDate}
            onChange={(event) => filters.setEndDate(event.target.value)}
            placeholder="Fecha fin"
            title="Fecha Fin"
            aria-label="Fecha fin"
            className="w-full bg-white dark:bg-slate-900 border border-slate-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-emerald-500 text-slate-800 dark:text-slate-100"
          />
          {filters.hasActiveFilters && (
            <button
              type="button"
              onClick={filters.clearFilters}
              className="absolute -right-1 -top-1 bg-red-100 hover:bg-red-200 text-red-700 rounded-full p-1 text-[11px] font-extrabold focus:outline-none border-0"
              title="Limpiar Filtros"
              aria-label="Limpiar filtros"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {loadingHistory ? (
        <div
          className="py-12 flex flex-col justify-center items-center gap-3 text-slate-400"
          role="status"
          aria-live="polite"
        >
          <RefreshCw
            className="w-8 h-8 animate-spin text-emerald-500"
            aria-hidden="true"
          />
          <p className="text-sm font-semibold">
            Cargando bitácora de labores...
          </p>
        </div>
      ) : filteredRecords.length === 0 ? (
        <div className="py-16 text-center border-2 border-dashed border-slate-200 rounded-lg">
          <FileText
            className="w-12 h-12 text-slate-300 mx-auto mb-3"
            aria-hidden="true"
          />
          <p className="font-extrabold text-slate-600 dark:text-slate-300">
            No hay registros que coincidan
          </p>
          <p className="text-xs text-slate-400 mt-1">
            Prueba a limpiar los filtros o registrar una nueva labor desde
            arriba.
          </p>
        </div>
      ) : (
        <ActivityHistoryTable
          records={filteredRecords}
          downloadingId={downloadingId}
          onDownloadReport={onDownloadReport}
        />
      )}
    </section>
  );
}
