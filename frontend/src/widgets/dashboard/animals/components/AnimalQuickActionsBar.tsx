import React, { useState, useRef, useEffect } from 'react';
import { Scale, Syringe, Pill, MapPin, ChevronDown, AlertTriangle } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { cn } from '@/shared/ui/cn';

export type QuickActionModalType =
  | 'control'
  | 'vaccination'
  | 'treatment'
  | 'animal_disease'
  | 'animal_field';

interface AnimalQuickActionsBarProps {
  onAction: (type: QuickActionModalType) => void;
  className?: string;
}

/**
 * Barra fija de acciones rápidas de campo dentro de la Ficha Ganadera.
 * Optimizada para Mobile First con áreas táctiles mínimas de 44px.
 */
export const AnimalQuickActionsBar: React.FC<AnimalQuickActionsBarProps> = ({
  onAction,
  className,
}) => {
  const [healthMenuOpen, setHealthMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!healthMenuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setHealthMenuOpen(false);
      }
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setHealthMenuOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [healthMenuOpen]);

  return (
    <div
      data-testid="animal-quick-actions-bar"
      role="toolbar"
      aria-label="Acciones rápidas del animal"
      className={cn(
        'sticky top-0 z-20 rounded-2xl border border-border/70 bg-background/95 dark:bg-card/95 backdrop-blur-md p-2.5 sm:p-3 shadow-sm',
        className
      )}
    >
      <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => onAction('control')}
          className="min-h-[44px] px-3.5 rounded-xl text-xs font-bold gap-2 border-emerald-500/30 bg-emerald-500/5 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/15 justify-start sm:justify-center"
        >
          <Scale className="h-4 w-4 shrink-0" />
          <span>Pesar</span>
        </Button>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => onAction('vaccination')}
          className="min-h-[44px] px-3.5 rounded-xl text-xs font-bold gap-2 border-blue-500/30 bg-blue-500/5 text-blue-700 dark:text-blue-300 hover:bg-blue-500/15 justify-start sm:justify-center"
        >
          <Syringe className="h-4 w-4 shrink-0" />
          <span>Vacunar</span>
        </Button>

        <div className="relative" ref={menuRef}>
          <Button
            type="button"
            variant="outline"
            size="sm"
            aria-expanded={healthMenuOpen}
            aria-haspopup="menu"
            onClick={() => setHealthMenuOpen((prev) => !prev)}
            className="w-full min-h-[44px] px-3.5 rounded-xl text-xs font-bold gap-2 border-rose-500/30 bg-rose-500/5 text-rose-700 dark:text-rose-300 hover:bg-rose-500/15 justify-between sm:justify-center"
          >
            <span className="inline-flex items-center gap-2 min-w-0">
              <Pill className="h-4 w-4 shrink-0" />
              <span className="sm:hidden">Sanidad</span>
              <span className="hidden sm:inline">Tratar / Enfermedad</span>
            </span>
            <ChevronDown
              className={cn(
                'h-3.5 w-3.5 shrink-0 transition-transform',
                healthMenuOpen && 'rotate-180'
              )}
            />
          </Button>

          {healthMenuOpen && (
            <div
              role="menu"
              aria-label="Opciones de sanidad"
              className="absolute left-0 mt-1.5 w-56 rounded-xl border border-border/70 bg-popover p-1.5 shadow-lg z-30 space-y-1"
            >
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setHealthMenuOpen(false);
                  onAction('treatment');
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-xs font-semibold text-foreground hover:bg-muted transition-colors text-left min-h-[40px]"
              >
                <Pill className="h-4 w-4 text-purple-600 dark:text-purple-400 shrink-0" />
                <span>Registrar Tratamiento</span>
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setHealthMenuOpen(false);
                  onAction('animal_disease');
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-xs font-semibold text-foreground hover:bg-muted transition-colors text-left min-h-[40px]"
              >
                <AlertTriangle className="h-4 w-4 text-rose-600 dark:text-rose-400 shrink-0" />
                <span>Registrar Enfermedad</span>
              </button>
            </div>
          )}
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => onAction('animal_field')}
          className="min-h-[44px] px-3.5 rounded-xl text-xs font-bold gap-2 border-amber-500/30 bg-amber-500/5 text-amber-700 dark:text-amber-300 hover:bg-amber-500/15 justify-start sm:justify-center"
        >
          <MapPin className="h-4 w-4 shrink-0" />
          <span>Mover de potrero</span>
        </Button>
      </div>
    </div>
  );
};
