import {
  Activity,
  Copy,
  Download,
  Edit,
  FileText,
  Pill,
  RefreshCw,
} from 'lucide-react';
import type { AnimalResponse } from '@/shared/api/generated/swaggerTypes';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { cn } from '@/shared/ui/cn';
import { AnimalActionsMenu } from '@/widgets/dashboard/AnimalActionsMenu';
import { AnimalImageBanner } from '../AnimalImageBanner';
import { getAsideGradient, getHealthTone, getSexTone } from './helpers';
import type { AnimalRecordItem } from './types';

interface AnimalModalHeroProps {
  animal: AnimalRecordItem;
  breedLabel: string;
  gender?: string;
  status: string;
  healthLabel: 'Atención' | 'Estable';
  hasRecentTreatments: boolean | null;
  hasAnimalImages: boolean;
  animalImages: any[];
  refreshTrigger: number;
  currentUserId?: number;
  isBusyRefreshing: boolean;
  isDownloadingReport: boolean;
  isDownloadingSeries: boolean;
  onEdit?: () => void;
  onReplicate?: () => void;
  onDownloadReport: () => void;
  onDownloadSeries: () => void;
  onManualRefresh: () => void;
  onOpenHistory?: () => void;
  onOpenAncestorsTree?: () => void;
  onOpenDescendantsTree?: () => void;
  onRefresh: (type?: string) => void;
}

export function AnimalModalHero({
  animal,
  breedLabel,
  gender,
  status,
  healthLabel,
  hasRecentTreatments,
  hasAnimalImages,
  animalImages,
  refreshTrigger,
  currentUserId,
  isBusyRefreshing,
  isDownloadingReport,
  isDownloadingSeries,
  onEdit,
  onReplicate,
  onDownloadReport,
  onDownloadSeries,
  onManualRefresh,
  onOpenHistory,
  onOpenAncestorsTree,
  onOpenDescendantsTree,
  onRefresh,
}: AnimalModalHeroProps) {
  return (
    <section
      className={cn(
        'grid grid-cols-1 gap-4',
        hasAnimalImages && 'xl:grid-cols-[minmax(0,1.4fr)_minmax(320px,1fr)]',
      )}
    >
      {hasAnimalImages && (
        <div className="min-w-0 overflow-hidden rounded-2xl border border-border/40 shadow-md h-full">
          <div className="relative h-full min-h-[260px]">
            <AnimalImageBanner
              animalId={animal.id}
              height="100%"
              showControls={true}
              autoPlayInterval={5000}
              hideWhenEmpty={true}
              objectFit="cover"
              refreshTrigger={refreshTrigger}
              initialImages={animalImages}
            />
          </div>
        </div>
      )}

      <aside
        className={cn(
          'min-w-0 rounded-2xl border border-border/70 dark:border-white/10 shadow-sm overflow-hidden bg-card transition-all',
          getAsideGradient(healthLabel),
        )}
      >
        <div className="p-4 sm:p-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 text-[11px] font-extrabold uppercase tracking-wider rounded-md bg-primary/10 text-primary border border-primary/20">
                  Ficha Ganadera
                </span>
                <span className="text-xs text-muted-foreground font-semibold">
                  ID #{animal.id}
                </span>
              </div>
              <h2
                className="mt-1 text-2xl sm:text-3xl font-black text-foreground tracking-tight fit-clamp"
                data-testid="animal-modal-title"
              >
                {animal.record || `Animal #${animal.id}`}
              </h2>
              <p className="text-xs sm:text-sm font-medium text-muted-foreground mt-0.5 flex items-center gap-1.5 flex-wrap">
                <span className="font-semibold text-foreground/80">
                  {breedLabel}
                </span>
                {animal.category && <span>· {animal.category}</span>}
                {animal.lot_name && <span>· Lote: {animal.lot_name}</span>}
              </p>
            </div>

            <div className="flex items-center gap-1.5 shrink-0 self-start sm:self-center">
              {onReplicate && (
                <Button
                  variant="outline"
                  size="sm"
                  className="h-8.5 px-2.5 rounded-lg text-xs gap-1.5 hover:bg-muted font-medium shadow-sm"
                  onClick={onReplicate}
                  title="Replicar Animal"
                >
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="hidden md:inline">Replicar</span>
                </Button>
              )}
              {onEdit && (
                <Button
                  variant="outline"
                  size="sm"
                  className="h-8.5 px-2.5 rounded-lg text-xs gap-1.5 hover:bg-muted font-medium shadow-sm"
                  onClick={onEdit}
                  title="Editar Animal"
                >
                  <Edit className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="hidden md:inline">Editar</span>
                </Button>
              )}
              <Button
                variant="outline"
                size="sm"
                className="h-8.5 px-2.5 rounded-lg text-xs gap-1.5 hover:bg-muted font-medium shadow-sm"
                onClick={onDownloadReport}
                disabled={isDownloadingReport}
                title="Descargar Ficha PDF"
              >
                {isDownloadingReport ? (
                  <span className="h-3.5 w-3.5 rounded-full border-2 border-current border-t-transparent animate-spin" />
                ) : (
                  <>
                    <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                    <span className="hidden md:inline">PDF</span>
                  </>
                )}
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="h-8.5 px-2.5 rounded-lg text-xs gap-1.5 hover:bg-muted font-medium shadow-sm"
                onClick={onDownloadSeries}
                disabled={isDownloadingSeries}
                title="Descargar serie de peso y temperatura (CSV)"
              >
                {isDownloadingSeries ? (
                  <span className="h-3.5 w-3.5 rounded-full border-2 border-current border-t-transparent animate-spin" />
                ) : (
                  <>
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    <span className="hidden md:inline">CSV</span>
                  </>
                )}
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="h-8.5 w-8.5 p-0 rounded-lg hover:bg-muted shadow-sm"
                onClick={onManualRefresh}
                title="Refrescar datos"
                aria-label="Refrescar datos"
              >
                <RefreshCw
                  className={cn(
                    'h-3.5 w-3.5',
                    isBusyRefreshing && 'animate-spin',
                  )}
                  aria-hidden="true"
                />
              </Button>
              <AnimalActionsMenu
                animal={animal as AnimalResponse}
                breedLabel={breedLabel}
                currentUserId={currentUserId}
                onOpenHistory={onOpenHistory}
                onOpenAncestorsTree={onOpenAncestorsTree}
                onOpenDescendantsTree={onOpenDescendantsTree}
                onRefresh={onRefresh}
              />
            </div>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <Badge
              variant="outline"
              className={cn(
                'h-6.5 px-2 text-xs font-semibold rounded-lg shadow-sm gap-1.5',
                getHealthTone(healthLabel),
              )}
            >
              <Activity className="h-3 w-3" aria-hidden="true" />
              {healthLabel}
            </Badge>
            <Badge
              variant="outline"
              className={cn(
                'h-6.5 px-2 text-xs font-semibold rounded-lg shadow-sm gap-1.5',
                getSexTone(gender),
              )}
            >
              {gender || 'Sin sexo'}
            </Badge>
            <Badge
              variant="outline"
              className="h-6.5 px-2 text-xs font-semibold rounded-lg shadow-sm border-border/60 bg-background/50 text-foreground/80"
            >
              {status}
            </Badge>
            {hasRecentTreatments && (
              <Badge
                variant="outline"
                className="h-6.5 px-2 text-xs font-semibold rounded-lg shadow-sm border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300 gap-1.5"
              >
                <Pill className="h-3 w-3" aria-hidden="true" />
                Tratamiento Reciente
              </Badge>
            )}
          </div>
        </div>
      </aside>
    </section>
  );
}
