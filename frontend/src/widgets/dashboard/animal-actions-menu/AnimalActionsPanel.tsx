import { useEffect, useId, useMemo, useRef, useState, type ComponentType, type MutableRefObject, type ReactNode } from 'react';
import { Baby, ChevronDown, LogOut, X } from 'lucide-react';

import { cn } from '@/shared/ui/cn';
import { FloatingScrollArea } from '@/shared/ui/FloatingScrollArea';
import { IconBabyCarriage, IconCalf, IconCow, IconEdit, IconEye, IconGitBranch, IconHistory, IconPlus, IconTrash } from '@/shared/ui/icons';
import { PopoverContent } from '@/shared/ui/popover';

import type { AnimalActionsMenuProps, ModalMode, ModalType } from '../AnimalActionsMenu.types';
import { MENU_SECTIONS, type ModuleConfig, type SectionId } from './menuSections';

interface ActionButtonProps {
  label: string;
  accessibleLabel?: string;
  icon: ReactNode;
  onClick?: () => void;
  className?: string;
}

function ActionButton({ label, accessibleLabel, icon, onClick, className }: ActionButtonProps) {
  return (
    <button
      type="button"
      aria-label={accessibleLabel}
      onClick={(event) => { event.stopPropagation(); onClick?.(); }}
      className={cn(
        'flex min-h-[44px] w-full min-w-0 items-center gap-2 rounded-xl border border-transparent px-3 py-2 text-left text-[13px] font-medium leading-snug text-foreground transition-colors',
        'hover:border-border/70 hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-popover',
        className,
      )}
    >
      <span className="shrink-0" aria-hidden="true">{icon}</span>
      <span className="min-w-0 flex-1">{label}</span>
    </button>
  );
}

interface ModuleRowProps extends ModuleConfig {
  onOpen: (type: Exclude<ModalType, null>, mode: ModalMode) => void;
}

function ModuleRow({ type, label, createLabel, viewLabel, icon: Icon, iconClassName, iconBgClassName, onOpen }: ModuleRowProps) {
  return (
    <div className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-xl px-2 py-1.5 transition-colors hover:bg-secondary/60">
      <div className="flex min-w-0 items-center gap-2.5">
        <span className={cn('flex h-8 w-8 shrink-0 items-center justify-center rounded-lg', iconBgClassName)} aria-hidden="true">
          <Icon className={cn('h-4 w-4', iconClassName)} />
        </span>
        <span className="min-w-0 break-normal text-xs font-semibold leading-snug text-foreground min-[360px]:whitespace-nowrap">
          {label}
        </span>
      </div>
      <div className="flex shrink-0 items-center gap-1.5">
        <button type="button" aria-label={createLabel} title={createLabel} onClick={() => onOpen(type, 'create')} className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1 rounded-lg bg-primary/10 px-2.5 text-xs font-semibold text-primary transition-colors hover:bg-primary hover:text-primary-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
          <IconPlus className="h-3.5 w-3.5 shrink-0" aria-hidden={true} />
          <span className="hidden min-[360px]:inline">Registrar</span>
        </button>
        <button type="button" aria-label={viewLabel} title={viewLabel} onClick={() => onOpen(type, 'list')} className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1 rounded-lg bg-secondary/70 px-2.5 text-xs font-semibold text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
          <IconEye className="h-3.5 w-3.5 shrink-0" aria-hidden={true} />
          <span className="hidden min-[360px]:inline">Ver</span>
        </button>
      </div>
    </div>
  );
}

interface MenuSectionProps {
  title: string;
  icon: ComponentType<{ className?: string }>;
  iconClassName: string;
  count: number;
  open: boolean;
  onToggle: () => void;
  children: ReactNode;
}

function MenuSection({ title, icon: SectionIcon, iconClassName, count, open, onToggle, children }: MenuSectionProps) {
  const triggerId = useId();
  const contentId = useId();

  return (
    <section className="py-1 first:pt-0 last:pb-0">
      <button id={triggerId} type="button" aria-expanded={open} aria-controls={contentId} onClick={onToggle} className="flex min-h-[44px] w-full items-center justify-between gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs font-bold uppercase tracking-[0.06em] text-muted-foreground transition-colors hover:bg-secondary/70 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-inset">
        <span className="flex min-w-0 items-center gap-2">
          <SectionIcon className={cn('h-4 w-4 shrink-0', iconClassName)} aria-hidden="true" />
          <span className="min-w-0">{title}</span>
        </span>
        <span className="flex shrink-0 items-center gap-2">
          <span aria-hidden="true" className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-secondary px-1.5 text-[11px] font-semibold tabular-nums text-muted-foreground">
            {count}
          </span>
          <ChevronDown className={cn('h-4 w-4 shrink-0 transition-transform duration-200', open && 'rotate-180')} aria-hidden="true" />
        </span>
      </button>
      {open && <div id={contentId} role="region" aria-labelledby={triggerId} className="space-y-1 pb-2 pt-0.5">{children}</div>}
    </section>
  );
}

interface AnimalActionsPanelProps extends Pick<AnimalActionsMenuProps,
  'onOpenHistory' | 'onOpenAncestorsTree' | 'onOpenDescendantsTree' | 'onEditAnimal' | 'onDeleteAnimal'
> {
  animalName: string;
  breedName?: string;
  sexName?: string;
  canWean: boolean;
  openSection: SectionId | null;
  onToggleSection: (section: SectionId) => void;
  onClose: () => void;
  onOpenModule: (type: Exclude<ModalType, null>, mode: ModalMode) => void;
  onOpenExit: () => void;
  onOpenWeaning: () => void;
}

export function AnimalActionsPanel({
  animalName, breedName, sexName, canWean, openSection, onToggleSection, onClose,
  onOpenModule, onOpenExit, onOpenWeaning, onOpenHistory, onOpenAncestorsTree,
  onOpenDescendantsTree, onEditAnimal, onDeleteAnimal,
}: AnimalActionsPanelProps) {
  const scrollNodeRef = useRef<HTMLDivElement | null>(null);
  const [scrollNode, setScrollNode] = useState<HTMLDivElement | null>(null);
  const scrollAreaRef = useMemo<MutableRefObject<HTMLDivElement | null>>(() => ({
    get current() { return scrollNodeRef.current; },
    set current(node: HTMLDivElement | null) {
      if (scrollNodeRef.current === node) return;
      scrollNodeRef.current = node;
      setScrollNode(node);
    },
  }), []);
  const runAndClose = (action?: () => void) => { onClose(); action?.(); };
  const quickActionCount = [onOpenHistory, canWean, onEditAnimal, onDeleteAnimal].filter(Boolean).length;
  const AnimalGlyph = canWean ? IconCalf : IconCow;

  useEffect(() => {
    const scrollArea = scrollAreaRef.current;
    if (!scrollArea) return;

    const handleWheel = (event: globalThis.WheelEvent) => {
      if (event.deltaY === 0) return;

      const distance = event.deltaMode === 1
        ? event.deltaY * 16
        : event.deltaMode === 2
          ? event.deltaY * scrollArea.clientHeight
          : event.deltaY;
      const nextTop = Math.max(0, Math.min(
        scrollArea.scrollHeight - scrollArea.clientHeight,
        scrollArea.scrollTop + distance,
      ));

      if (nextTop === scrollArea.scrollTop) return;
      scrollArea.scrollTop = nextTop;
      event.preventDefault();
      event.stopPropagation();
    };

    scrollArea.addEventListener('wheel', handleWheel, { passive: false });
    return () => scrollArea.removeEventListener('wheel', handleWheel);
  }, [scrollAreaRef, scrollNode]);

  return (
    <PopoverContent align="end" sideOffset={8} role="dialog" aria-label={`Acciones de ${animalName}`} className="flex w-[min(26rem,calc(100vw-1rem))] max-h-[min(42rem,var(--radix-popover-content-available-height))] flex-col overflow-hidden rounded-2xl border border-border/80 bg-popover p-0 shadow-2xl" data-testid="animal-actions-panel">
      <header className="flex shrink-0 items-center gap-3 border-b border-border/70 bg-popover px-4 py-3" data-testid="animal-actions-header">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary" aria-hidden="true">
          <AnimalGlyph className="h-5 w-5" data-testid={canWean ? 'animal-glyph-calf' : 'animal-glyph-cow'} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-bold uppercase tracking-[0.1em] text-muted-foreground">Acciones del animal</p>
          <p className="mt-0.5 text-sm font-bold leading-tight text-foreground">{animalName}</p>
          <p className="mt-0.5 text-xs leading-tight text-muted-foreground">{breedName || 'Sin raza'} · {sexName || 'Sexo sin registrar'}</p>
        </div>
        <button type="button" aria-label="Cerrar acciones" onClick={onClose} className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </header>

      {quickActionCount > 0 && (
        <div className="shrink-0 border-b border-border/60 bg-secondary/35 px-3.5 py-2.5" data-testid="animal-quick-actions">
          <p className="mb-1.5 px-1 text-[11px] font-bold uppercase tracking-[0.08em] text-muted-foreground">Acciones rápidas</p>
          <div className={cn('grid gap-1.5', quickActionCount === 1 ? 'grid-cols-1' : 'grid-cols-2')}>
            {onOpenHistory && <ActionButton label="Historial" accessibleLabel="Abrir historial completo" icon={<IconHistory className="h-4 w-4 text-blue-500" />} onClick={() => runAndClose(onOpenHistory)} />}
            {canWean && <ActionButton label="Destetar" accessibleLabel="Destetar ternero" icon={<Baby className="h-4 w-4 text-indigo-500" />} onClick={() => runAndClose(onOpenWeaning)} />}
            {onEditAnimal && <ActionButton label="Editar" accessibleLabel="Editar animal" icon={<IconEdit className="h-4 w-4 text-emerald-500" />} onClick={() => runAndClose(onEditAnimal)} />}
            {onDeleteAnimal && <ActionButton label="Eliminar" accessibleLabel="Eliminar animal" icon={<IconTrash className="h-4 w-4" />} onClick={() => runAndClose(onDeleteAnimal)} className="text-destructive hover:border-destructive/30 hover:bg-destructive/10" />}
          </div>
        </div>
      )}

      <FloatingScrollArea horizontal={false} scrollRef={scrollAreaRef} containerClassName="min-h-0 flex-1" className="touch-pan-y px-3 py-2.5 [-webkit-overflow-scrolling:touch]" data-testid="animal-actions-scroll">
        <div className="divide-y divide-border/50">
          {MENU_SECTIONS.map((section) => {
            const extraCount = section.id === 'genetics' ? [onOpenAncestorsTree, onOpenDescendantsTree].filter(Boolean).length : 0;
            return (
              <MenuSection key={section.id} title={section.title} icon={section.icon} iconClassName={section.iconClassName} count={section.modules.length + extraCount} open={openSection === section.id} onToggle={() => onToggleSection(section.id)}>
                {section.modules.map((module) => <ModuleRow key={module.type} {...module} onOpen={onOpenModule} />)}
                {section.id === 'genetics' && (onOpenAncestorsTree || onOpenDescendantsTree) && (
                  <div className="grid grid-cols-2 gap-1.5 pt-1">
                    {onOpenAncestorsTree && <ActionButton label="Antepasados" accessibleLabel="Abrir árbol de antepasados" icon={<IconGitBranch className="h-4 w-4 text-violet-500" />} onClick={() => runAndClose(onOpenAncestorsTree)} />}
                    {onOpenDescendantsTree && <ActionButton label="Descendientes" accessibleLabel="Abrir árbol de descendientes" icon={<IconBabyCarriage className="h-4 w-4 text-indigo-500" />} onClick={() => runAndClose(onOpenDescendantsTree)} />}
                  </div>
                )}
              </MenuSection>
            );
          })}
        </div>
      </FloatingScrollArea>

      <footer className="shrink-0 border-t border-border/70 bg-popover px-3.5 py-2.5" data-testid="animal-actions-footer">
        <ActionButton
          label="Registrar salida"
          accessibleLabel="Dar de baja o registrar salida"
          icon={<LogOut className="h-4 w-4" />}
          onClick={() => runAndClose(onOpenExit)}
          className="border-rose-500/20 bg-rose-500/5 text-rose-700 hover:border-rose-500/40 hover:bg-rose-500/10 dark:text-rose-300"
        />
      </footer>
    </PopoverContent>
  );
}
