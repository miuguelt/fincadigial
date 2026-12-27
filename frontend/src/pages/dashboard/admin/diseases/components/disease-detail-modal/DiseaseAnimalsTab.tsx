import { Search, Users } from 'lucide-react';
import { AnimalLink } from '@/entities/animal/ui';
import { UserLink } from '@/entities/user/ui';
import type { AnimalDiseaseResponse } from '@/shared/api/generated/swaggerTypes';
import { STATUS_COLORS, type DiseaseAnalytics } from './types';

interface DiseaseAnimalsTabProps {
  loading: boolean;
  totalRecords: number;
  filteredRecords: AnimalDiseaseResponse[];
  analytics: DiseaseAnalytics;
  statusFilter: string;
  searchTerm: string;
  onStatusFilterChange: (value: string) => void;
  onSearchTermChange: (value: string) => void;
}

export function DiseaseAnimalsTab({
  loading,
  totalRecords,
  filteredRecords,
  analytics,
  statusFilter,
  searchTerm,
  onStatusFilterChange,
  onSearchTermChange,
}: DiseaseAnimalsTabProps) {
  const filters = [
    { id: 'todos', label: 'Todos', count: totalRecords },
    { id: 'activos', label: 'Activos', count: analytics.activeTotal },
    { id: 'recuperados', label: 'Sanados', count: analytics.recovered },
    { id: 'criticos', label: 'Crónicos', count: analytics.critical },
  ];

  return (
    <div className="space-y-4 animate-in fade-in-50 duration-300">
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-muted/20 p-2.5 rounded-xl border border-border/30">
        <div className="flex flex-wrap gap-1.5">
          {filters.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => onStatusFilterChange(f.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                statusFilter === f.id
                  ? 'bg-card text-foreground shadow-sm border border-border/60'
                  : 'text-muted-foreground hover:bg-card/40 hover:text-foreground'
              }`}
            >
              {f.label} ({f.count})
            </button>
          ))}
        </div>

        <div className="relative">
          <Search
            className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground"
            aria-hidden="true"
          />
          <input
            type="text"
            aria-label="Buscar por chapa o notas"
            placeholder="Buscar por chapa o notas..."
            value={searchTerm}
            onChange={(e) => onSearchTermChange(e.target.value)}
            className="w-full sm:w-56 pl-8 pr-3 py-1.5 text-xs bg-background/80 border border-border/50 rounded-lg focus:outline-none focus:ring-1 focus:ring-primary"
          />
        </div>
      </div>

      {loading ? (
        <div className="p-8 text-center text-xs text-muted-foreground">
          Cargando historial de reses...
        </div>
      ) : filteredRecords.length > 0 ? (
        <div className="border border-border/40 rounded-xl overflow-hidden shadow-sm">
          <div className="overflow-x-auto max-h-[380px]">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-muted/40 text-muted-foreground uppercase text-[11px] font-black tracking-wider sticky top-0 backdrop-blur-md border-b border-border/40">
                <tr>
                  <th className="px-4 py-3">Res (Código)</th>
                  <th className="px-4 py-3">Fecha Detección</th>
                  <th className="px-4 py-3">Estado Clínico</th>
                  <th className="px-4 py-3">Encargado</th>
                  <th className="px-4 py-3">Observaciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/30 bg-card/20">
                {filteredRecords.map((rec) => {
                  const status = rec.status || 'Activo';
                  const statusColor = STATUS_COLORS[status] || STATUS_COLORS.Default;

                  return (
                    <tr key={rec.id} className="hover:bg-muted/30 transition-colors">
                      <td className="px-4 py-3 font-semibold text-foreground">
                        <AnimalLink
                          id={rec.animal_id}
                          label={(rec as any)?.animal?.record || `Res #${rec.animal_id}`}
                        />
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">
                        {rec.diagnosis_date
                          ? new Date(rec.diagnosis_date).toLocaleDateString('es-CO', {
                              day: '2-digit',
                              month: 'short',
                              year: 'numeric',
                            })
                          : '-'}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border"
                          style={{
                            color: statusColor,
                            backgroundColor: `${statusColor}15`,
                            borderColor: `${statusColor}30`,
                          }}
                        >
                          <span
                            className="w-1.5 h-1.5 rounded-full"
                            style={{ backgroundColor: statusColor }}
                          />
                          {status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">
                        {rec.instructor_id ? (
                          <UserLink
                            id={rec.instructor_id}
                            label={
                              (rec as any)?.instructor?.fullname || `Usuario #${rec.instructor_id}`
                            }
                            role="Encargado"
                          />
                        ) : (
                          '-'
                        )}
                      </td>
                      <td
                        className="px-4 py-3 text-muted-foreground max-w-xs fit-clamp"
                        title={rec.notes || ''}
                      >
                        {rec.notes || (
                          <span className="italic opacity-60">Sin notas adicionales</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="p-8 text-center border-2 border-dashed rounded-xl border-border/40 space-y-2">
          <Users className="h-8 w-8 text-muted-foreground/40 mx-auto" aria-hidden="true" />
          <p className="text-xs font-bold text-foreground">No se encontraron reses registradas</p>
          <p className="text-[11px] text-muted-foreground">
            {searchTerm || statusFilter !== 'todos'
              ? 'No hay registros que coincidan con los filtros aplicados.'
              : 'Ningún animal ha sido diagnosticado con esta enfermedad hasta la fecha.'}
          </p>
        </div>
      )}
    </div>
  );
}
