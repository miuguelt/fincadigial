import React from 'react';
import { ChevronRight, MessageCircle, Settings2 } from 'lucide-react';
import { cn } from '@/shared/ui/cn';
import { ActionTile } from './ActionTile';
import { formatQuickCount, groupActionsByCategory } from './badgeHelpers';
import { CATEGORY_LABELS, DEFAULT_FIELD_MESSAGES } from './catalog';
import type { QuickAction } from './types';

export interface ActionGridProps {
  items: QuickAction[];
  badgesMap: Record<string, number>;
  totalBadgeCount: number;
  favIds: string[];
  onAction: (path: string) => void;
  onEdit: () => void;
}

export const ActionGrid: React.FC<ActionGridProps> = ({
  items,
  badgesMap,
  totalBadgeCount,
  favIds,
  onAction,
  onEdit,
}) => {
  const grouped = groupActionsByCategory(items);
  const hasMultipleCategories = Object.keys(grouped).length > 1;

  return (
    <div className="min-w-0 px-4 pt-3 pb-6 sm:pb-8">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3 px-0.5">
        <div className="min-w-0 flex-1">
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <p className="min-w-0 text-[13px] font-bold text-foreground">
              Acceso Rápido
            </p>
            {totalBadgeCount > 0 && (
              <span
                title={`${totalBadgeCount.toLocaleString('es-CO')} ${totalBadgeCount === 1 ? 'pendiente' : 'pendientes'}`}
                className="max-w-full shrink-0 whitespace-nowrap rounded-full bg-rose-500 px-2 py-0.5 text-[11px] font-black text-white shadow-sm animate-pulse"
              >
                {formatQuickCount(totalBadgeCount)}{' '}
                {totalBadgeCount === 1 ? 'pendiente' : 'pendientes'}
              </span>
            )}
          </div>
          <p className="text-[11px] text-muted-foreground/70 mt-0.5">
            Finca Digital · Campo sin señal
          </p>
        </div>
        <button
          type="button"
          onClick={onEdit}
          className={cn(
            'flex shrink-0 min-h-[44px] items-center gap-1.5 rounded-full px-3.5 py-2',
            'bg-muted/60 border border-border/50',
            'text-[11px] font-semibold text-muted-foreground',
            'hover:bg-muted active:scale-95 transition-all',
          )}
        >
          <Settings2 className="h-3 w-3" aria-hidden="true" />
          Editar
        </button>
      </div>

      <div className="mb-4 min-w-0 rounded-xl border border-emerald-200/70 bg-emerald-50/70 p-3 dark:border-emerald-800/40 dark:bg-emerald-950/20">
        <div className="mb-2 flex items-center gap-2">
          <MessageCircle
            className="h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-300"
            aria-hidden="true"
          />
          <p className="min-w-0 text-[11px] font-extrabold uppercase tracking-[0.12em] text-emerald-800 dark:text-emerald-200">
            Mensajes para el campo
          </p>
        </div>
        <div className="grid min-w-0 gap-1.5">
          {DEFAULT_FIELD_MESSAGES.map((message) => (
            <button
              key={message.id}
              type="button"
              onClick={() => onAction(message.path)}
              className="group flex min-w-0 items-start gap-2 rounded-lg border border-emerald-200/60 bg-white/60 px-2.5 py-2 text-left transition-colors hover:bg-white dark:border-emerald-800/40 dark:bg-black/10 dark:hover:bg-black/20"
            >
              <span className="shrink-0 text-base leading-none" aria-hidden="true">
                {message.icon}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-xs font-bold leading-tight text-foreground">
                  {message.title}
                </span>
                <span className="mt-0.5 block text-[11px] leading-snug text-muted-foreground">
                  {message.text}
                </span>
              </span>
              <ChevronRight
                className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-700/60 transition-transform group-hover:translate-x-0.5 dark:text-emerald-300/60"
                aria-hidden="true"
              />
            </button>
          ))}
        </div>
      </div>

      {hasMultipleCategories ? (
        <div className="space-y-4">
          {Object.entries(grouped).map(([cat, catItems]) => {
            const catBadgeTotal = catItems.reduce(
              (acc, action) => acc + (badgesMap[action.id] || 0),
              0,
            );

            return (
              <div key={cat}>
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2 px-0.5">
                  <p className="min-w-0 flex-1 text-[11px] font-bold uppercase tracking-widest text-muted-foreground/60">
                    {CATEGORY_LABELS[cat] || cat}
                  </p>
                  {catBadgeTotal > 0 && (
                    <span
                      title={`${catBadgeTotal.toLocaleString('es-CO')} ${catBadgeTotal === 1 ? 'notificación' : 'notificaciones'}`}
                      className="flex max-w-full shrink-0 items-center gap-1 rounded-full border border-rose-500/30 bg-rose-500/15 px-2 py-0.5 text-[11px] font-extrabold text-rose-600 dark:text-rose-400"
                    >
                      <span className="h-1.5 w-1.5 rounded-full bg-rose-500 animate-pulse" />
                      {formatQuickCount(catBadgeTotal)}{' '}
                      {catBadgeTotal === 1 ? 'notificación' : 'notificaciones'}
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,180px),1fr))] gap-2">
                  {catItems.map((action, idx) => (
                    <ActionTile
                      key={action.id}
                      action={action}
                      badgeCount={badgesMap[action.id] || 0}
                      isExtraNotif={!favIds.includes(action.id)}
                      index={idx}
                      onPress={() => onAction(action.path)}
                    />
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,180px),1fr))] gap-3">
          {items.map((action, idx) => (
            <ActionTile
              key={action.id}
              action={action}
              badgeCount={badgesMap[action.id] || 0}
              isExtraNotif={!favIds.includes(action.id)}
              index={idx}
              onPress={() => onAction(action.path)}
            />
          ))}
        </div>
      )}
    </div>
  );
};
