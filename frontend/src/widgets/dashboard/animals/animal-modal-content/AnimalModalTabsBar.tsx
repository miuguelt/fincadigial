import { DollarSign, Layers, MapPin, Shield, TrendingUp } from 'lucide-react';
import { TabsList, TabsTrigger } from '@/shared/ui/tabs';

interface AnimalModalTabsBarProps {
  growthCount: number;
  healthCount: number;
  fieldsCount: number;
  imagesCount: number;
}

export function AnimalModalTabsBar({
  growthCount,
  healthCount,
  fieldsCount,
  imagesCount,
}: AnimalModalTabsBarProps) {
  return (
    <div className="overflow-x-auto lg:overflow-visible pb-1 scrollbar-thin">
      <TabsList className="inline-flex lg:flex lg:flex-wrap h-auto min-h-[44px] w-max lg:w-full items-center justify-start gap-1 rounded-xl bg-muted/60 p-1 text-muted-foreground border border-border/50">
        <TabsTrigger
          value="resumen"
          className="gap-1.5 rounded-lg px-3 py-2 text-xs font-bold transition-all data-[state=active]:bg-background data-[state=active]:text-foreground data-[state=active]:shadow-sm"
        >
          <Layers className="h-3.5 w-3.5 text-emerald-500" aria-hidden="true" />
          <span>Resumen</span>
        </TabsTrigger>

        <TabsTrigger
          value="crecimiento"
          className="gap-1.5 rounded-lg px-3 py-2 text-xs font-bold transition-all data-[state=active]:bg-background data-[state=active]:text-foreground data-[state=active]:shadow-sm"
        >
          <TrendingUp className="h-3.5 w-3.5 text-blue-500" aria-hidden="true" />
          <span>Crecimiento y Leche</span>
          <span className="ml-1 px-1.5 py-0.2 rounded-full text-[11px] bg-blue-500/10 text-blue-600 dark:text-blue-400 font-extrabold">
            {growthCount}
          </span>
        </TabsTrigger>

        <TabsTrigger
          value="sanidad"
          className="gap-1.5 rounded-lg px-3 py-2 text-xs font-bold transition-all data-[state=active]:bg-background data-[state=active]:text-foreground data-[state=active]:shadow-sm"
        >
          <Shield className="h-3.5 w-3.5 text-rose-500" aria-hidden="true" />
          <span>Sanidad y Reproducción</span>
          <span className="ml-1 px-1.5 py-0.2 rounded-full text-[11px] bg-rose-500/10 text-rose-600 dark:text-rose-400 font-extrabold">
            {healthCount}
          </span>
        </TabsTrigger>

        <TabsTrigger
          value="potreros"
          className="gap-1.5 rounded-lg px-3 py-2 text-xs font-bold transition-all data-[state=active]:bg-background data-[state=active]:text-foreground data-[state=active]:shadow-sm"
        >
          <MapPin className="h-3.5 w-3.5 text-amber-500" aria-hidden="true" />
          <span>Potreros</span>
          <span className="ml-1 px-1.5 py-0.2 rounded-full text-[11px] bg-amber-500/10 text-amber-600 dark:text-amber-400 font-extrabold">
            {fieldsCount}
          </span>
        </TabsTrigger>

        <TabsTrigger
          value="finanzas"
          className="gap-1.5 rounded-lg px-3 py-2 text-xs font-bold transition-all data-[state=active]:bg-background data-[state=active]:text-foreground data-[state=active]:shadow-sm"
        >
          <DollarSign className="h-3.5 w-3.5 text-emerald-500" aria-hidden="true" />
          <span>Finanzas y Bitácora</span>
          {imagesCount > 0 && (
            <span className="ml-1 px-1.5 py-0.2 rounded-full text-[11px] bg-purple-500/10 text-purple-600 dark:text-purple-400 font-extrabold">
              {imagesCount}
            </span>
          )}
        </TabsTrigger>
      </TabsList>
    </div>
  );
}
