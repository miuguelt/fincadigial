import React from 'react';
import { motion } from 'framer-motion';
import { cn } from '@/shared/ui/cn';
import { formatQuickCount, notificationLabel } from './badgeHelpers';
import type { QuickAction } from './types';

interface ActionTileProps {
  action: QuickAction;
  badgeCount?: number;
  isExtraNotif?: boolean;
  onPress: () => void;
  index?: number;
}

export const ActionTile: React.FC<ActionTileProps> = ({
  action,
  badgeCount = 0,
  isExtraNotif = false,
  onPress,
  index = 0,
}) => (
  <motion.button
    type="button"
    initial={{ opacity: 0, scale: 0.94, y: 12 }}
    animate={{ opacity: 1, scale: 1, y: 0 }}
    transition={{
      type: 'spring',
      stiffness: 150,
      damping: 14,
      delay: index * 0.035,
    }}
    whileTap={{ scale: 0.93 }}
    whileHover={{ scale: 1.02, y: -2 }}
    onClick={onPress}
    className={cn(
      'relative flex min-w-0 w-full items-center gap-2.5 overflow-hidden',
      'rounded-lg px-3 py-3 text-left backdrop-blur-md',
      'min-h-[64px] shadow-sm transition-all duration-200 hover:shadow-md',
      badgeCount > 0
        ? 'bg-rose-500/10 dark:bg-rose-950/30 border-2 border-rose-500/60 ring-2 ring-rose-500/20 hover:bg-rose-500/15'
        : isExtraNotif
          ? 'bg-amber-500/5 dark:bg-amber-950/20 border border-amber-500/40 hover:bg-amber-500/10'
          : 'bg-card/40 dark:bg-card/25 border border-border/40 hover:bg-card/60 dark:hover:bg-card/35',
    )}
    aria-label={`${action.label}${badgeCount > 0 ? ` (${badgeCount} notificaciones)` : ''}`}
  >
    <div
      className={cn(
        'relative flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-white shadow-md transition-transform duration-300 group-hover:scale-110',
        action.bg,
      )}
    >
      {action.icon}
      {badgeCount > 0 && (
        <span
          title={`${badgeCount.toLocaleString('es-CO')} ${notificationLabel(action.id, badgeCount)}`}
          className="absolute -right-1.5 -top-1.5 z-10 flex h-5 min-w-[20px] items-center justify-center rounded-full border-2 border-card bg-rose-600 px-1 text-[11px] font-black text-white shadow-md animate-pulse"
        >
          {formatQuickCount(badgeCount)}
        </span>
      )}
    </div>

    <div className="min-w-0 flex-1">
      <p className="min-w-0 text-[13px] font-bold leading-tight text-foreground fit-clamp">
        {action.label}
      </p>
      <p className="mt-0.5 text-[11px] leading-tight text-muted-foreground/70 fit-clamp">
        {action.sub}
      </p>
    </div>
  </motion.button>
);
