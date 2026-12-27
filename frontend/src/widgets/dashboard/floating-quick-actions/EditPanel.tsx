import React from 'react';
import { motion } from 'framer-motion';
import { Check, ChevronRight } from 'lucide-react';
import { cn } from '@/shared/ui/cn';
import {
  formatQuickCount,
  groupActionsByCategory,
  notificationLabel,
} from './badgeHelpers';
import { CATEGORY_LABELS } from './catalog';
import type { QuickAction } from './types';

interface EditPanelProps {
  catalog: QuickAction[];
  favIds: string[];
  badgesMap: Record<string, number>;
  onToggle: (id: string) => void;
  onDone: () => void;
  maxFav: number;
}

export const EditPanel: React.FC<EditPanelProps> = ({
  catalog,
  favIds,
  badgesMap,
  onToggle,
  onDone,
  maxFav,
}) => {
  const count = favIds.length;
  const grouped = groupActionsByCategory(catalog);

  return (
    <div className="px-4 pt-3 pb-8">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[14px] font-bold text-foreground">Personalizar</p>
          <p className="text-[11px] text-muted-foreground mt-0.5">
            {count} / {maxFav} favoritos seleccionados
          </p>
        </div>
        <button
          type="button"
          onClick={onDone}
          className={cn(
            'flex shrink-0 min-h-[44px] items-center gap-1.5 rounded-full px-4 py-2',
            'bg-primary text-white text-[12px] font-bold',
            'shadow-md hover:bg-primary/90 active:scale-95 transition-all',
          )}
        >
          <Check className="h-3.5 w-3.5" aria-hidden="true" />
          Listo
        </button>
      </div>

      <div className="h-1.5 w-full bg-muted/50 rounded-full mb-4 overflow-hidden">
        <motion.div
          className="h-full bg-primary rounded-full"
          animate={{ width: `${(count / maxFav) * 100}%` }}
          transition={{ type: 'spring', stiffness: 200, damping: 20 }}
        />
      </div>

      <div className="space-y-4">
        {Object.entries(grouped).map(([cat, catItems]) => (
          <div key={cat}>
            <p className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground/60 mb-2">
              {CATEGORY_LABELS[cat] || cat}
            </p>
            <div className="space-y-1.5">
              {catItems.map((action) => {
                const isFav = favIds.includes(action.id);
                const disabled = !isFav && count >= maxFav;
                const badgeCount = badgesMap[action.id] || 0;

                return (
                  <motion.button
                    key={action.id}
                    type="button"
                    whileTap={disabled ? {} : { scale: 0.97 }}
                    onClick={() => !disabled && onToggle(action.id)}
                    disabled={disabled}
                    aria-pressed={isFav}
                    className={cn(
                      'relative flex w-full min-w-0 items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition-all',
                      isFav
                        ? 'border-primary/40 bg-primary/8 shadow-sm'
                        : disabled
                          ? 'border-border/20 opacity-35 cursor-not-allowed'
                          : 'border-border/40 bg-muted/20 hover:bg-muted/40',
                    )}
                  >
                    <div
                      className={cn(
                        'h-9 w-9 shrink-0 rounded-xl flex items-center justify-center text-white shadow-sm relative',
                        action.bg,
                      )}
                    >
                      {action.icon}
                      {badgeCount > 0 && (
                        <span
                          title={`${badgeCount.toLocaleString('es-CO')} ${notificationLabel(action.id, badgeCount)}`}
                          className="absolute -right-1 -top-1 z-10 flex h-4 min-w-[16px] items-center justify-center rounded-full border border-card bg-rose-500 px-0.5 text-[11px] font-extrabold text-white shadow-sm animate-pulse"
                        >
                          {formatQuickCount(badgeCount)}
                        </span>
                      )}
                      {isFav && badgeCount === 0 && (
                        <span className="absolute -top-1 -right-1 h-4 w-4 bg-primary rounded-full flex items-center justify-center border-2 border-card shadow-sm">
                          <Check className="h-2.5 w-2.5 text-white" aria-hidden="true" />
                        </span>
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <p className="text-[13px] font-bold leading-tight text-foreground fit-clamp">
                        {action.label}
                      </p>
                      <p className="text-[11px] text-muted-foreground/70 mt-0.5 leading-tight fit-clamp">
                        {action.sub}
                      </p>
                    </div>

                    {isFav && (
                      <ChevronRight
                        className="h-4 w-4 text-primary/70 shrink-0"
                        aria-hidden="true"
                      />
                    )}
                  </motion.button>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
