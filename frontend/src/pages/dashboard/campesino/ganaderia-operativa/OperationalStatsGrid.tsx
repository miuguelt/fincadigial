import {
  IconCow,
  IconHealthAlert,
  IconMilk,
  IconRoute as IconRouteCattle,
} from '@/shared/icons/cattle';
import { Card, CardContent } from '@/shared/ui/card';
import type { GanaderiaStats } from './types';

interface OperationalStatsGridProps {
  stats: GanaderiaStats;
  totalAnimals: number;
}

export function OperationalStatsGrid({
  stats,
  totalAnimals,
}: OperationalStatsGridProps) {
  return (
    <section className="grid grid-cols-2 md:grid-cols-4 gap-4">
      <Card className="bg-white dark:bg-slate-900 border shadow-sm">
        <CardContent className="p-4 flex items-center gap-3">
          <div className="p-3 bg-amber-500/10 text-amber-600 rounded-lg">
            <IconMilk className="w-6 h-6" aria-hidden="true" />
          </div>
          <div>
            <span className="text-[11px] uppercase font-bold text-slate-400 tracking-wider">
              Leche registrada
            </span>
            <span className="block text-lg font-black text-slate-800 dark:text-slate-100 mt-0.5">
              {stats.milkTotal} L
            </span>
          </div>
        </CardContent>
      </Card>
      <Card className="bg-white dark:bg-slate-900 border shadow-sm">
        <CardContent className="p-4 flex items-center gap-3">
          <div className="p-3 bg-rose-500/10 text-rose-600 rounded-lg">
            <IconHealthAlert className="w-6 h-6" aria-hidden="true" />
          </div>
          <div>
            <span className="text-[11px] uppercase font-bold text-slate-400 tracking-wider">
              Casos activos
            </span>
            <span className="block text-lg font-black text-slate-800 dark:text-slate-100 mt-0.5">
              {stats.activeDiseases}
            </span>
          </div>
        </CardContent>
      </Card>
      <Card className="bg-white dark:bg-slate-900 border shadow-sm">
        <CardContent className="p-4 flex items-center gap-3">
          <div className="p-3 bg-emerald-500/10 text-emerald-600 rounded-lg">
            <IconRouteCattle className="w-6 h-6" aria-hidden="true" />
          </div>
          <div>
            <span className="text-[11px] uppercase font-bold text-slate-400 tracking-wider">
              Movimientos
            </span>
            <span className="block text-lg font-black text-slate-800 dark:text-slate-100 mt-0.5">
              {stats.transfersCount}
            </span>
          </div>
        </CardContent>
      </Card>
      <Card className="bg-white dark:bg-slate-900 border shadow-sm">
        <CardContent className="p-4 flex items-center gap-3">
          <div className="p-3 bg-indigo-500/10 text-indigo-600 rounded-lg">
            <IconCow className="w-6 h-6" aria-hidden="true" />
          </div>
          <div>
            <span className="text-[11px] uppercase font-bold text-slate-400 tracking-wider">
              Animales activos
            </span>
            <span className="block text-lg font-black text-slate-800 dark:text-slate-100 mt-0.5">
              {totalAnimals}
            </span>
          </div>
        </CardContent>
      </Card>
    </section>
  );
}
