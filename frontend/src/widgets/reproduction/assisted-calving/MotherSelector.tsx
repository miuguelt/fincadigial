import { Search, X } from 'lucide-react';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { Label } from '@/shared/ui/label';

interface MotherSelectorProps {
  motherId?: number;
  selectedMother: any;
  filteredMothers: any[];
  motherSearch: string;
  setMotherSearch: (value: string) => void;
  isSearchingMother: boolean;
  setIsSearchingMother: (value: boolean) => void;
  loadingAnimals: boolean;
  onSelectMother: (cowId: number) => void;
}

export function MotherSelector({
  motherId,
  selectedMother,
  filteredMothers,
  motherSearch,
  setMotherSearch,
  isSearchingMother,
  setIsSearchingMother,
  loadingAnimals,
  onSelectMother,
}: MotherSelectorProps) {
  return (
    <div className="space-y-2">
      <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center justify-between">
        <span>Vaca (Madre) *</span>
        {selectedMother && !motherId && (
          <button
            type="button"
            onClick={() => setIsSearchingMother(true)}
            className="text-[11px] text-primary hover:underline font-semibold"
          >
            Cambiar vaca
          </button>
        )}
      </Label>

      {selectedMother && !isSearchingMother ? (
        <div className="p-3 rounded-xl border border-emerald-500/30 bg-emerald-500/5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <div className="h-9 w-9 rounded-lg bg-emerald-600 text-white flex items-center justify-center font-bold text-sm shadow-sm">
              {selectedMother.record?.slice(0, 3)}
            </div>
            <div className="min-w-0">
              <div className="font-bold text-sm text-foreground flex flex-wrap items-center gap-1.5">
                <span>Arete #{selectedMother.record}</span>
                {(selectedMother?.alias || selectedMother?.name) && (
                  <span className="text-xs font-normal text-muted-foreground">
                    ({selectedMother?.alias || selectedMother?.name})
                  </span>
                )}
              </div>
              <div className="text-[11px] text-muted-foreground">
                {selectedMother.breed?.name ||
                  selectedMother.breed_name ||
                  'Raza no especificada'}
              </div>
            </div>
          </div>
          {motherId ? (
            <Badge className="bg-emerald-600 text-white text-[11px]">
              Preseleccionada
            </Badge>
          ) : (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setIsSearchingMother(true)}
              className="h-8 text-xs text-muted-foreground hover:text-foreground"
            >
              Cambiar
            </Button>
          )}
        </div>
      ) : (
        <div className="space-y-2">
          <div className="relative">
            <Search
              className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              type="text"
              placeholder={
                loadingAnimals
                  ? 'Cargando hembras...'
                  : 'Buscar arete, nombre o raza...'
              }
              aria-label="Buscar vaca madre por arete, nombre o raza"
              value={motherSearch}
              onChange={(event) => setMotherSearch(event.target.value)}
              disabled={loadingAnimals}
              className="pl-9 h-11 rounded-xl bg-background text-sm"
            />
            {motherSearch && (
              <button
                type="button"
                aria-label="Limpiar búsqueda de vaca madre"
                onClick={() => setMotherSearch('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>

          <div className="max-h-44 overflow-y-auto rounded-xl border border-border/70 bg-background/60 divide-y divide-border/40 p-1">
            {filteredMothers.length > 0 ? (
              filteredMothers.map((cow: any) => (
                <button
                  key={cow.id}
                  type="button"
                  onClick={() => onSelectMother(cow.id)}
                  className="w-full text-left p-2.5 rounded-lg hover:bg-muted/60 transition-colors flex flex-wrap items-center justify-between gap-2 group"
                >
                  <div className="min-w-0 flex-1">
                    <div className="font-bold text-xs text-foreground group-hover:text-primary">
                      Arete #{cow.record} {cow.alias ? `· ${cow.alias}` : ''}
                    </div>
                    <div className="text-[11px] text-muted-foreground">
                      {cow.breed?.name || cow.breed_name || 'Sin raza'}
                    </div>
                  </div>
                  <span className="shrink-0 text-[11px] font-semibold px-2.5 py-1 rounded-lg bg-muted text-muted-foreground group-hover:bg-primary/10 group-hover:text-primary">
                    Seleccionar
                  </span>
                </button>
              ))
            ) : (
              <p className="text-center py-4 text-xs text-muted-foreground">
                {loadingAnimals
                  ? 'Consultando hembras...'
                  : 'No se encontraron vacas con ese criterio'}
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
