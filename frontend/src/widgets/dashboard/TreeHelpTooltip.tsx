import React from "react";
import { HelpCircle, AlertTriangle, CheckCircle, Info } from "lucide-react";
import { cn } from "@/shared/ui/cn.ts";

interface TreeHelpTooltipProps {
  type: "ancestors" | "descendants" | "full";
  className?: string;
}

export const TreeHelpTooltip: React.FC<TreeHelpTooltipProps> = ({
  type,
  className,
}) => {
  const [isOpen, setIsOpen] = React.useState(false);

  const helpContent =
    type === "descendants"
      ? {
          title: "Árbol de Descendientes",
          description:
            "Muestra las crías, nietos y siguientes generaciones derivadas de este ejemplar.",
          requirements: [
            "Otros animales deben tener este ejemplar como padre o madre.",
            "Las crías también pueden tener su propia descendencia en niveles inferiores.",
          ],
          troubleshooting: [
            "Si aparece vacío: ningún animal tiene este ejemplar asignado como progenitor.",
            "Use «Cargar más generaciones» para explorar niveles más profundos.",
          ],
          tips: [
            "Haz clic en cualquier tarjeta para abrir la ficha completa del ejemplar.",
            "Usa «Centrar árbol» en cualquier cría para navegar por su propia genealogía.",
          ],
        }
      : {
          title: type === "full" ? "Vista Genealógica Completa" : "Árbol de Antepasados",
          description:
            "Muestra el linaje ascendente por ranuras Ahnentafel (padres, abuelos, bisabuelos) y las alertas de consanguinidad.",
          requirements: [
            "El ejemplar debe tener padre o madre registrados en su ficha.",
            "Las ranuras paterna y materna se calculan de forma independiente.",
          ],
          troubleshooting: [
            "Si falta un progenitor, solo se mostrará la rama registrada sin mezclar linajes.",
            "Los ancestros repetidos indican consanguinidad y se resaltan con su coeficiente F de Wright.",
          ],
          tips: [
            "Filtra entre línea Completa, Paterna o Materna para inspeccionar una rama.",
            "Usa «Cargar más generaciones» para ampliar la profundidad del pedigree.",
          ],
        };

  return (
    <div className={cn("relative", className)}>
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-white/10 text-white hover:bg-white/20 focus:outline-none focus-visible:ring-2 focus-visible:ring-white/70 transition-colors"
        title={`Ayuda sobre ${helpContent.title.toLowerCase()}`}
        aria-label={`Ayuda sobre ${helpContent.title.toLowerCase()}`}
      >
        <HelpCircle className="w-4 h-4" />
      </button>

      {isOpen && (
        <>
          <div
            className="fixed inset-0 z-40"
            onClick={() => setIsOpen(false)}
          />

          <div className="absolute right-0 top-9 w-80 max-w-[85vw] bg-popover text-foreground border border-border rounded-xl shadow-xl z-50 p-4 max-h-96 overflow-y-auto text-left font-normal">
            <div className="flex items-center gap-2 mb-3 text-foreground">
              <HelpCircle className="w-4 h-4 text-primary shrink-0" />
              <h3 className="font-semibold text-sm text-foreground">{helpContent.title}</h3>
            </div>

            <p className="text-xs text-muted-foreground mb-3">
              {helpContent.description}
            </p>

            <div className="space-y-3">
              <div>
                <div className="flex items-center gap-1 mb-1">
                  <CheckCircle className="w-3 h-3 text-success" />
                  <span className="text-xs font-medium text-foreground">Cómo funciona:</span>
                </div>
                <ul className="text-xs text-muted-foreground space-y-1 ml-4">
                  {helpContent.requirements.map((req, idx) => (
                    <li key={idx} className="flex items-start gap-1">
                      <span className="text-success mt-0.5">•</span>
                      <span className="text-muted-foreground">{req}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div>
                <div className="flex items-center gap-1 mb-1">
                  <AlertTriangle className="w-3 h-3 text-warning" />
                  <span className="text-xs font-medium text-foreground">Ten en cuenta:</span>
                </div>
                <ul className="text-xs text-muted-foreground space-y-1 ml-4">
                  {helpContent.troubleshooting.map((problem, idx) => (
                    <li key={idx} className="flex items-start gap-1">
                      <span className="text-warning mt-0.5">•</span>
                      <span className="text-muted-foreground">{problem}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div>
                <div className="flex items-center gap-1 mb-1">
                  <Info className="w-3 h-3 text-info" />
                  <span className="text-xs font-medium text-foreground">Consejos:</span>
                </div>
                <ul className="text-xs text-muted-foreground space-y-1 ml-4">
                  {helpContent.tips.map((tip, idx) => (
                    <li key={idx} className="flex items-start gap-1">
                      <span className="text-info mt-0.5">•</span>
                      <span className="text-muted-foreground">{tip}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="mt-3 w-full min-h-[36px] text-xs text-center font-medium text-primary hover:text-primary/80 transition-colors"
            >
              Cerrar ayuda
            </button>
          </div>
        </>
      )}
    </div>
  );
};
