import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Zap } from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { normalizeRole } from '@/features/auth/api/auth.service';
import { useAuth } from '@/features/auth/model/useAuth';
import { openFloatingChat } from '@/features/chat/model/floatingChat';
import { canAccessRoutePath, toRolePath } from '@/shared/lib/routeAccess';
import { cn } from '@/shared/ui/cn';
import { IconX } from '@/shared/ui/icons';
import { ActionGrid } from './floating-quick-actions/ActionGrid';
import { EditPanel } from './floating-quick-actions/EditPanel';
import {
  DEFAULT_FAV,
  DEFAULT_FIELD_MESSAGES,
  LS_KEY,
  MAX_FAV,
  QUICK_ACTIONS_CATALOG,
} from './floating-quick-actions/catalog';
import type { QuickAction } from './floating-quick-actions/types';
import { useQuickActionsBadges } from './floating-quick-actions/useQuickActionsBadges';

export type { QuickAction };
export { ActionGrid, DEFAULT_FIELD_MESSAGES, QUICK_ACTIONS_CATALOG };

export const FloatingQuickActions: React.FC = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [editMode, setEditMode] = useState(false);
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const sheetRef = useRef<HTMLDivElement>(null);

  const { user, role } = useAuth() as any;
  const currentRoleRaw = role ?? user?.role ?? null;
  const currentRole = currentRoleRaw
    ? normalizeRole(currentRoleRaw) || String(currentRoleRaw)
    : null;

  const allowedCatalog = useMemo(
    () =>
      QUICK_ACTIONS_CATALOG.map((action) => ({
        ...action,
        path: toRolePath(currentRole, action.path),
      })).filter((action) => canAccessRoutePath(currentRole, action.path)),
    [currentRole],
  );

  const [favIds, setFavIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(LS_KEY);
      return raw ? JSON.parse(raw) : DEFAULT_FAV;
    } catch {
      return DEFAULT_FAV;
    }
  });

  const close = useCallback(() => {
    setIsOpen(false);
    setEditMode(false);
  }, []);

  const handleToggleQuickActions = useCallback(() => {
    setIsOpen((prev) => !prev);
    setEditMode(false);
  }, []);

  const { badgesMap, totalBadgeCount } = useQuickActionsBadges({
    userId: user?.id || user?.user_id || '',
    onToggleQuickActions: handleToggleQuickActions,
  });

  const visibleItems = useMemo(() => {
    const favs = allowedCatalog.filter((action) => favIds.includes(action.id));
    const extraWithBadges = allowedCatalog.filter(
      (action) => !favIds.includes(action.id) && (badgesMap[action.id] || 0) > 0,
    );
    return [...favs, ...extraWithBadges];
  }, [allowedCatalog, favIds, badgesMap]);

  const saveFavs = useCallback((next: string[]) => {
    localStorage.setItem(LS_KEY, JSON.stringify(next));
    setFavIds(next);
  }, []);

  const toggleFav = useCallback(
    (id: string) => {
      setFavIds((prev) => {
        if (prev.includes(id)) {
          if (prev.length <= 1) return prev;
          const next = prev.filter((item) => item !== id);
          saveFavs(next);
          return next;
        }
        if (prev.length >= MAX_FAV) return prev;
        const next = [...prev, id];
        saveFavs(next);
        return next;
      });
    },
    [saveFavs],
  );

  useEffect(() => {
    if (!isOpen) return;
    const handleClick = (event: MouseEvent) => {
      if (sheetRef.current && !sheetRef.current.contains(event.target as Node)) {
        const fab = document.getElementById('fqa-fab');
        if (fab?.contains(event.target as Node)) return;
        const mobileBtn = document.getElementById('mobile-bottom-nav-actions');
        if (mobileBtn?.contains(event.target as Node)) return;
        close();
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close();
    };
    document.addEventListener('mousedown', handleClick);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClick);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, close]);

  const go = useCallback(
    (path: string) => {
      close();
      if (path === '/chat') {
        openFloatingChat();
      } else if (path.startsWith('/quick/')) {
        const action = path.replace('/quick/', '');
        const nextSearchParams = new URLSearchParams(searchParams);
        nextSearchParams.set('quick', action);
        setSearchParams(nextSearchParams, { replace: true });
      } else {
        navigate(toRolePath(currentRole, path));
      }
    },
    [close, currentRole, navigate, searchParams, setSearchParams],
  );

  return (
    <>
      <AnimatePresence>
        {isOpen && (
          <motion.div
            ref={sheetRef}
            key="sheet"
            initial={{ y: '100%', opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: '100%', opacity: 0 }}
            transition={{ type: 'spring', damping: 28, stiffness: 320, mass: 0.8 }}
            className={cn(
              'fixed bottom-0 left-0 right-0 z-[9999]',
              'md:left-auto md:right-5 md:w-[420px] md:max-w-[calc(100vw-1rem)] md:rounded-lg md:bottom-[88px]',
              'bg-card/85 dark:bg-card/65 backdrop-blur-2xl',
              'border-t md:border border-border/20',
              'rounded-t-3xl',
              'shadow-[0_-20px_60px_rgba(0,0,0,0.25)] md:shadow-[0_20px_60px_rgba(0,0,0,0.25)]',
              'max-h-[80dvh] max-w-[100vw] overflow-hidden flex flex-col',
            )}
          >
            <div className="flex justify-center pt-3 pb-1 md:hidden shrink-0">
              <div className="h-[4px] w-10 rounded-full bg-foreground/15" />
            </div>

            <div className="min-w-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-contain">
              {editMode ? (
                <EditPanel
                  catalog={allowedCatalog}
                  favIds={favIds}
                  badgesMap={badgesMap}
                  onToggle={toggleFav}
                  onDone={() => setEditMode(false)}
                  maxFav={MAX_FAV}
                />
              ) : (
                <ActionGrid
                  items={visibleItems}
                  badgesMap={badgesMap}
                  totalBadgeCount={totalBadgeCount}
                  favIds={favIds}
                  onAction={go}
                  onEdit={() => setEditMode(true)}
                />
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <motion.button
        id="fqa-fab"
        type="button"
        whileTap={{ scale: 0.88 }}
        whileHover={{ scale: 1.08 }}
        onClick={handleToggleQuickActions}
        className={cn(
          'hidden md:flex fixed bottom-3 right-3 sm:bottom-4 sm:right-4',
          isOpen ? 'z-[9999]' : 'z-40 sm:z-[9999]',
          'h-11 w-11 sm:h-12 sm:w-12 rounded-full',
          'flex items-center justify-center backdrop-blur-md',
          'transition-all duration-300 shadow-lg cursor-pointer',
          isOpen
            ? 'bg-card/90 text-foreground border border-border/50 opacity-100 scale-105'
            : 'bg-emerald-600/80 hover:bg-emerald-500 text-white border border-emerald-400/30 opacity-90 hover:opacity-100 shadow-[0_4px_15px_rgba(16,185,129,0.35)]',
        )}
        aria-label={isOpen ? 'Cerrar menú rápido' : 'Abrir menú rápido'}
        aria-expanded={isOpen}
      >
        <motion.div
          animate={{ rotate: isOpen ? 45 : 0 }}
          transition={{ type: 'spring', stiffness: 320, damping: 22 }}
          className="flex items-center justify-center"
        >
          {isOpen ? <IconX size="md" /> : <Zap className="h-6 w-6 fill-white" aria-hidden="true" />}
        </motion.div>

        {totalBadgeCount > 0 && !isOpen && (
          <span className="absolute -top-1 -right-1 bg-rose-500 text-white text-[11px] font-black h-5 min-w-[20px] px-1 rounded-full flex items-center justify-center border-2 border-card shadow-sm animate-bounce">
            {totalBadgeCount > 99 ? '99+' : totalBadgeCount}
          </span>
        )}
      </motion.button>
    </>
  );
};

export default FloatingQuickActions;
