import { Download, History } from 'lucide-react';
import { AnimalLink } from '@/entities/animal/ui/AnimalLink';
import { DiseaseLink } from '@/entities/disease/ui/DiseaseLink';
import { FieldLink } from '@/entities/field/ui/FieldLink';
import { MedicationLink } from '@/entities/medication/ui/MedicationLink';
import { Button } from '@/shared/ui/button';
import {
  ACTIVITY_BADGE_STYLES,
  ACTIVITY_EMOJIS,
  ACTIVITY_LABELS,
} from './helpers';
import type { UnifiedRecord } from './types';

interface ActivityHistoryTableProps {
  records: UnifiedRecord[];
  downloadingId: string | null;
  onDownloadReport: (animalId: number, animalLabel: string) => void;
}

function RecordDetailsCell({ record }: { record: UnifiedRecord }) {
  if (record.type === 'milking') {
    return (
      <div className="flex items-center gap-1.5 bg-amber-500/5 px-2 py-0.5 rounded-lg border border-amber-500/10">
        <span className="font-black text-amber-600 dark:text-amber-400">
          {record.raw.liters}L
        </span>
        <span className="text-[11px] opacity-70">
          ({record.raw.milking_session === 'AM' ? 'Mañana' : 'Tarde'})
        </span>
      </div>
    );
  }

  if (record.type === 'transfer' && record.entityId && record.entityLabel) {
    return (
      <div className="flex items-center gap-2">
        <span className="opacity-60 text-[11px]">Potrero:</span>
        <FieldLink id={record.entityId} label={record.entityLabel} />
      </div>
    );
  }

  if (record.type === 'disease' && record.entityId && record.entityLabel) {
    return (
      <div className="flex items-center gap-2">
        <DiseaseLink id={record.entityId} label={record.entityLabel} />
        <span
          className={`px-1.5 py-0.5 rounded-md text-[11px] font-black uppercase ${
            record.raw.status === 'Activo'
              ? 'bg-red-500/10 text-red-600'
              : 'bg-emerald-500/10 text-emerald-600'
          }`}
        >
          {record.raw.status || 'Activo'}
        </span>
      </div>
    );
  }

  if (record.type === 'treatment' && record.entityId && record.entityLabel) {
    return (
      <div className="flex items-center gap-2">
        <MedicationLink id={record.entityId} label={record.entityLabel} />
        <span className="bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded text-[11px] font-bold">
          {record.raw.dosis || record.raw.dose || 'Sin dosis'}
        </span>
      </div>
    );
  }

  return <>{record.details}</>;
}

export function ActivityHistoryTable({
  records,
  downloadingId,
  onDownloadReport,
}: ActivityHistoryTableProps) {
  return (
    <div className="overflow-hidden border rounded-lg bg-white dark:bg-slate-900">
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-slate-150">
          <thead className="bg-slate-50 dark:bg-slate-800/40">
            <tr>
              <th className="px-5 py-3.5 text-left text-[11px] font-black uppercase text-slate-400 tracking-wider">
                Fecha
              </th>
              <th className="px-5 py-3.5 text-left text-[11px] font-black uppercase text-slate-400 tracking-wider">
                Animal / Ganado
              </th>
              <th className="px-5 py-3.5 text-left text-[11px] font-black uppercase text-slate-400 tracking-wider">
                Actividad
              </th>
              <th className="px-5 py-3.5 text-left text-[11px] font-black uppercase text-slate-400 tracking-wider">
                Detalle
              </th>
              <th className="px-5 py-3.5 text-left text-[11px] font-black uppercase text-slate-400 tracking-wider">
                Notas
              </th>
              <th className="px-5 py-3.5 text-right text-[11px] font-black uppercase text-slate-400 tracking-wider">
                Acciones
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 bg-white dark:bg-slate-900">
            {records.map((record) => {
              const isDownloading =
                downloadingId === `report-${record.animalId}`;
              return (
                <tr
                  key={record.id}
                  className="hover:bg-slate-50/50 dark:hover:bg-slate-800/20 transition-colors group"
                >
                  <td className="whitespace-nowrap px-5 py-4 text-xs font-bold text-slate-500">
                    <div className="flex flex-col">
                      <span>
                        {new Date(record.date).toLocaleDateString('es-CO', {
                          day: '2-digit',
                          month: '2-digit',
                          year: 'numeric',
                        })}
                      </span>
                      <span className="text-[11px] opacity-60 font-medium">
                        {new Date(record.date).toLocaleTimeString('es-CO', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                  </td>
                  <td className="whitespace-nowrap px-5 py-4">
                    <AnimalLink
                      id={record.animalId}
                      label={record.animalLabel}
                    />
                  </td>
                  <td className="whitespace-nowrap px-5 py-4">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1 text-[11px] font-bold border backdrop-blur-sm ${ACTIVITY_BADGE_STYLES[record.type]}`}
                    >
                      <span aria-hidden="true">
                        {ACTIVITY_EMOJIS[record.type]}
                      </span>
                      {ACTIVITY_LABELS[record.type]}
                    </span>
                  </td>
                  <td className="px-5 py-4 text-xs font-semibold text-slate-600 dark:text-slate-300">
                    <div className="flex flex-wrap items-center gap-2">
                      <RecordDetailsCell record={record} />
                    </div>
                  </td>
                  <td className="px-5 py-4 text-xs text-slate-400 max-w-xs fit-clamp italic">
                    {record.notes || '---'}
                  </td>
                  <td className="whitespace-nowrap px-5 py-4 text-right">
                    <div className="flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-11 w-11 p-0 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 hover:text-red-500 transition-colors"
                        title="Descargar Ficha PDF"
                        aria-label={`Descargar ficha PDF de ${record.animalLabel}`}
                        onClick={(event) => {
                          event.stopPropagation();
                          onDownloadReport(record.animalId, record.animalLabel);
                        }}
                        disabled={isDownloading}
                      >
                        {isDownloading ? (
                          <span className="h-3.5 w-3.5 border-2 border-primary border-t-transparent rounded-full animate-spin" />
                        ) : (
                          <Download className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                      </Button>
                      <AnimalLink
                        id={record.animalId}
                        label={record.animalLabel}
                      >
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-11 w-11 p-0 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 hover:text-emerald-500 transition-colors"
                          title="Ver Historial Completo"
                          aria-label={`Ver historial completo de ${record.animalLabel}`}
                        >
                          <History className="h-3.5 w-3.5" aria-hidden="true" />
                        </Button>
                      </AnimalLink>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
