import React, { useMemo } from 'react';
import { LayoutDashboard, Scale, Sprout } from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useGlobalViewMode } from '@/shared/hooks/useGlobalViewMode';
import { Button } from '@/shared/ui/button';
import { ZootecnicToolsDropdown } from '@/widgets/dashboard/ZootecnicToolsDropdown';

interface FieldsViewSwitcherProps {
  onOpenAforo?: () => void;
  onOpenRestModal?: () => void;
}

export const FieldsViewSwitcher: React.FC<FieldsViewSwitcherProps> = ({
  onOpenAforo,
  onOpenRestModal,
}) => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [viewMode, setViewMode] = useGlobalViewMode();
  const isRotationView = searchParams.get('view') === 'rotation';

  const goToCrudView = (mode: 'table' | 'cards') => {
    const params = new URLSearchParams(searchParams);
    params.delete('view');
    const query = params.toString();
    navigate(query ? `?${query}` : '?');
    setViewMode(mode);
  };

  const potreroTools = useMemo(
    () => [
      ...(onOpenAforo
        ? [
            {
              id: 'aforo',
              label: 'Aforo de Pasturas',
              shortLabel: 'Aforo de Pastos',
              description:
                'Calculadora agronómica de biomasa, capacidad de carga y días de ocupación',
              icon: <Scale size={15} className="text-emerald-500" aria-hidden="true" />,
              onClick: () => onOpenAforo(),
              highlight: true,
            },
          ]
        : []),
      ...(onOpenRestModal
        ? [
            {
              id: 'semaforo',
              label: 'Semáforo de Reposo',
              shortLabel: 'Semáforo de Reposo',
              description:
                'Semáforo de recuperación, descanso y rebrote de potreros',
              icon: <Sprout size={15} className="text-amber-500" aria-hidden="true" />,
              onClick: onOpenRestModal,
              highlight: true,
            },
          ]
        : []),
    ],
    [onOpenAforo, onOpenRestModal],
  );

  const highlightedTools = potreroTools.filter((tool) => tool.highlight);
  const secondaryTools = potreroTools.filter((tool) => !tool.highlight);

  return (
    <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 w-full">
      <div
        className="flex items-center gap-1 rounded-xl border border-border/50 bg-card/60 p-0.5 shadow-2xs shrink-0"
        role="tablist"
        aria-label="Cambiar vista de potreros"
      >
        <Button
          variant={!isRotationView && viewMode === 'table' ? 'primary' : 'ghost'}
          size="sm"
          className="h-10 min-h-[42px] px-3 text-xs font-bold"
          onClick={() => goToCrudView('table')}
          aria-label="Vista en tabla"
          aria-selected={!isRotationView && viewMode === 'table'}
          role="tab"
        >
          Tabla
        </Button>
        <Button
          variant={!isRotationView && viewMode === 'cards' ? 'primary' : 'ghost'}
          size="sm"
          className="h-10 min-h-[42px] px-3 text-xs font-bold"
          onClick={() => goToCrudView('cards')}
          aria-label="Vista en tarjetas"
          aria-selected={!isRotationView && viewMode === 'cards'}
          role="tab"
        >
          Tarjetas
        </Button>
        <Button
          variant={isRotationView ? 'primary' : 'ghost'}
          size="sm"
          className="h-10 min-h-[42px] gap-1.5 px-3 text-xs font-bold"
          onClick={() => {
            const params = new URLSearchParams(searchParams);
            params.set('view', 'rotation');
            navigate(`?${params.toString()}`);
          }}
          aria-label="Vista de rotación"
          aria-selected={isRotationView}
          role="tab"
        >
          <LayoutDashboard size={14} aria-hidden="true" />
          Rotación
        </Button>
      </div>

      {potreroTools.length > 0 && (
        <div
          className="flex min-w-0 flex-wrap items-center justify-end gap-1.5 self-end sm:self-auto"
          role="group"
          aria-label="Acciones de potrero"
        >
          {highlightedTools.map((tool) => (
            <Button
              key={tool.id}
              variant="outline"
              size="sm"
              onClick={tool.onClick}
              className="h-10 min-h-[42px] gap-1.5 rounded-xl border-border/60 px-3 text-xs font-bold shadow-2xs hover:bg-muted/80"
              title={tool.description || tool.label}
            >
              {tool.icon}
              <span>{tool.shortLabel || tool.label}</span>
            </Button>
          ))}
          {secondaryTools.length > 0 && (
            <ZootecnicToolsDropdown
              tools={secondaryTools}
              label="Más herramientas"
              align="end"
            />
          )}
        </div>
      )}
    </div>
  );
};
