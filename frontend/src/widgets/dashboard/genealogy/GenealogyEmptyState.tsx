import React from 'react';
import { AlertCircle, ArrowRightLeft, Edit, GitBranch, RefreshCw } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { AnimalMiniCard } from '@/widgets/dashboard/AnimalMiniCard';
import type { LineageFilter } from '@/entities/animal/model/pedigreeEngine';

export interface GenealogyEmptyStateProps {
  activeTab: 'ancestors' | 'descendants' | 'full';
  animal: any | null;
  lineageMode?: LineageFilter;
  hasAnyParentsInOtherBranch?: boolean;
  treeError?: string | null;
  onRetry?: () => void;
  onEditParents?: (animal: any) => void;
  onOpenDetail?: (animal: any) => void;
  onSwitchTab?: (tab: 'ancestors' | 'descendants' | 'full') => void;
  onResetLineageFilter?: () => void;
}

export const GenealogyEmptyState: React.FC<GenealogyEmptyStateProps> = ({
  activeTab,
  animal,
  lineageMode = 'ambos',
  hasAnyParentsInOtherBranch = false,
  treeError,
  onRetry,
  onEditParents,
  onOpenDetail,
  onSwitchTab,
  onResetLineageFilter,
}) => {
  if (treeError) {
    return (
      <div className="flex flex-col items-center justify-center text-center py-8 px-4 space-y-4">
        <div className="w-12 h-12 rounded-full bg-destructive/10 text-destructive flex items-center justify-center">
          <AlertCircle className="h-6 w-6" />
        </div>
        <div className="space-y-1 max-w-md">
          <h3 className="text-base font-bold text-foreground">
            No se pudo cargar la genealogía
          </h3>
          <p className="text-sm text-muted-foreground">{treeError}</p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2">
          {onRetry && (
            <Button
              type="button"
              variant="outline"
              onClick={onRetry}
              className="min-h-[44px] rounded-xl gap-2 text-xs font-semibold"
            >
              <RefreshCw className="h-4 w-4" />
              <span>Reintentar</span>
            </Button>
          )}
          {onSwitchTab && (
            <Button
              type="button"
              variant="secondary"
              onClick={() => onSwitchTab(activeTab === 'descendants' ? 'ancestors' : 'descendants')}
              className="min-h-[44px] rounded-xl gap-2 text-xs font-semibold"
            >
              <ArrowRightLeft className="h-4 w-4" />
              <span>
                {activeTab === 'descendants' ? 'Ver antepasados' : 'Ver descendientes'}
              </span>
            </Button>
          )}
        </div>
      </div>
    );
  }

  const isFilteredEmpty =
    (activeTab === 'ancestors' || activeTab === 'full') &&
    lineageMode !== 'ambos' &&
    hasAnyParentsInOtherBranch;

  const title = isFilteredEmpty
    ? `Sin ancestros en la línea ${lineageMode}`
    : activeTab === 'descendants'
      ? 'Este ejemplar aún no tiene crías registradas'
      : 'Este ejemplar no tiene padres registrados';

  const subtitle = isFilteredEmpty
    ? 'Puedes volver a la línea completa para consultar la otra rama genealógica registrada.'
    : activeTab === 'descendants'
      ? 'Cuando registres partos o animales que referencien a este ejemplar como padre o madre, aparecerán aquí.'
      : 'Asigna el padre o la madre en la ficha del animal para construir su pedigree y calcular la consanguinidad.';

  return (
    <div className="flex flex-col items-center justify-center text-center py-6 px-4 space-y-5">
      {animal && (
        <AnimalMiniCard
          animal={animal}
          role="Ejemplar principal"
          levelIndex={0}
          branch="root"
          onClick={onOpenDetail ? () => onOpenDetail(animal) : undefined}
        />
      )}

      <div className="max-w-lg space-y-1.5">
        <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
          <GitBranch className="h-3.5 w-3.5 text-primary" />
          <span>Estado del registro genealógico</span>
        </div>
        <h3 className="text-base font-bold text-foreground">{title}</h3>
        <p className="text-sm text-muted-foreground leading-relaxed">{subtitle}</p>
      </div>

      <div className="flex flex-wrap items-center justify-center gap-2.5">
        {isFilteredEmpty && onResetLineageFilter && (
          <Button
            type="button"
            variant="primary"
            onClick={onResetLineageFilter}
            className="min-h-[44px] rounded-xl gap-2 text-xs font-semibold"
          >
            <span>Ver línea completa</span>
          </Button>
        )}

        {activeTab !== 'descendants' && animal && (onEditParents || onOpenDetail) && (
          <Button
            type="button"
            variant="primary"
            onClick={() => (onEditParents ? onEditParents(animal) : onOpenDetail?.(animal))}
            className="min-h-[44px] rounded-xl gap-2 text-xs font-semibold"
          >
            <Edit className="h-4 w-4" />
            <span>{onEditParents ? 'Asignar o editar padres' : 'Ver ficha para asignar padres'}</span>
          </Button>
        )}

        {onSwitchTab && (
          <Button
            type="button"
            variant="outline"
            onClick={() => onSwitchTab(activeTab === 'descendants' ? 'ancestors' : 'descendants')}
            className="min-h-[44px] rounded-xl gap-2 text-xs font-semibold"
          >
            <ArrowRightLeft className="h-4 w-4" />
            <span>
              {activeTab === 'descendants' ? 'Ver antepasados' : 'Ver descendientes'}
            </span>
          </Button>
        )}
      </div>
    </div>
  );
};
