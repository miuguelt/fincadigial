import { motion } from 'framer-motion';
import { DollarSign } from 'lucide-react';
import {
  IconHealthAlert,
  IconHealthCheck,
  IconMilk,
  IconRoute as IconRouteCattle,
} from '@/shared/icons/cattle';
import { roleCan } from '@/shared/lib/rbac';

interface QuickActionsGridProps {
  currentRole: string | null;
  onAction: (modalKey: string) => void;
}

export function QuickActionsGrid({
  currentRole,
  onAction,
}: QuickActionsGridProps) {
  return (
    <section className="space-y-3">
      <h2 className="text-sm font-extrabold text-slate-700 dark:text-slate-300 px-1">
        ¿Qué vas a registrar?
      </h2>
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {roleCan(currentRole, 'milk-production', 'create') && (
          <motion.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            onClick={() => onAction('milk')}
            className="min-h-32 p-4 rounded-2xl bg-gradient-to-br from-amber-500 to-orange-500 text-white shadow-md hover:shadow-lg transition-all text-left flex flex-col justify-between border-0 cursor-pointer relative overflow-hidden"
          >
            <div className="bg-white/20 p-2.5 rounded-xl w-fit">
              <IconMilk className="w-6 h-6" aria-hidden="true" />
            </div>
            <div>
              <span className="block font-extrabold text-[15px] leading-tight">
                Registrar ordeño
              </span>
              <span className="block text-xs text-white/80 mt-1">
                Anota litros por vaca
              </span>
            </div>
            <div
              className="absolute right-3 top-3 text-white/10 font-bold text-6xl select-none leading-none pointer-events-none"
              aria-hidden="true"
            >
              🥛
            </div>
          </motion.button>
        )}

        {roleCan(currentRole, 'animal-fields', 'create') && (
          <motion.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            onClick={() => onAction('transfer')}
            className="min-h-32 p-4 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-md hover:shadow-lg transition-all text-left flex flex-col justify-between border-0 cursor-pointer relative overflow-hidden"
          >
            <div className="bg-white/20 p-2.5 rounded-xl w-fit">
              <IconRouteCattle className="w-6 h-6" aria-hidden="true" />
            </div>
            <div>
              <span className="block font-extrabold text-[15px] leading-tight">
                Mover ganado
              </span>
              <span className="block text-xs text-white/80 mt-1">
                Cambia de potrero
              </span>
            </div>
            <div
              className="absolute right-3 top-3 text-white/10 font-bold text-6xl select-none leading-none pointer-events-none"
              aria-hidden="true"
            >
              🛣️
            </div>
          </motion.button>
        )}

        {roleCan(currentRole, 'animal-diseases', 'create') && (
          <motion.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            onClick={() => onAction('disease')}
            className="min-h-32 p-4 rounded-2xl bg-gradient-to-br from-rose-500 to-red-600 text-white shadow-md hover:shadow-lg transition-all text-left flex flex-col justify-between border-0 cursor-pointer relative overflow-hidden"
          >
            <div className="bg-white/20 p-2.5 rounded-xl w-fit">
              <IconHealthAlert className="w-6 h-6" aria-hidden="true" />
            </div>
            <div>
              <span className="block font-extrabold text-[15px] leading-tight">
                Avisar un animal enfermo
              </span>
              <span className="block text-xs text-white/80 mt-1">
                Registra síntomas
              </span>
            </div>
            <div
              className="absolute right-3 top-3 text-white/10 font-bold text-6xl select-none leading-none pointer-events-none"
              aria-hidden="true"
            >
              🤒
            </div>
          </motion.button>
        )}

        {roleCan(currentRole, 'treatments', 'create') && (
          <motion.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            onClick={() => onAction('treatment')}
            className="min-h-32 p-4 rounded-2xl bg-gradient-to-br from-purple-500 to-indigo-600 text-white shadow-md hover:shadow-lg transition-all text-left flex flex-col justify-between border-0 cursor-pointer relative overflow-hidden"
          >
            <div className="bg-white/20 p-2.5 rounded-xl w-fit">
              <IconHealthCheck className="w-6 h-6" aria-hidden="true" />
            </div>
            <div>
              <span className="block font-extrabold text-[15px] leading-tight">
                Registrar tratamiento
              </span>
              <span className="block text-xs text-white/80 mt-1">
                Anota dosis y motivo
              </span>
            </div>
            <div
              className="absolute right-3 top-3 text-white/10 font-bold text-6xl select-none leading-none pointer-events-none"
              aria-hidden="true"
            >
              💉
            </div>
          </motion.button>
        )}

        <motion.button
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
          onClick={() => onAction('finance')}
          className="min-h-32 p-4 rounded-2xl bg-gradient-to-br from-sky-500 to-blue-600 text-white shadow-md hover:shadow-lg transition-all text-left flex flex-col justify-between border-0 cursor-pointer relative overflow-hidden"
        >
          <div className="bg-white/20 p-2.5 rounded-xl w-fit">
            <DollarSign className="w-6 h-6" aria-hidden="true" />
          </div>
          <div>
            <span className="block font-extrabold text-[15px] leading-tight">
              Registrar ingreso o gasto
            </span>
            <span className="block text-xs text-white/80 mt-1">
              Ventas e insumos
            </span>
          </div>
          <div
            className="absolute right-3 top-3 text-white/10 font-bold text-6xl select-none leading-none pointer-events-none"
            aria-hidden="true"
          >
            💰
          </div>
        </motion.button>
      </div>
    </section>
  );
}
