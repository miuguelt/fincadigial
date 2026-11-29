import React, { useMemo, useState } from "react";
import { cn } from "@/shared/ui/cn.ts";
import { Crosshair, Repeat } from "lucide-react";
import { getAnimalLabel } from "@/entities/animal/lib/animalHelpers";
import {
  getNodeBreedName,
  getNodeImageUrl,
  getNodeSex,
} from "@/entities/animal/model/pedigreeHelpers";

export interface AnimalMiniCardProps {
  animal: any;
  role?: string | null;
  levelIndex?: number;
  branch?: "root" | "paternal" | "maternal";
  isRepeated?: boolean;
  onClick?: () => void;
  onCenter?: () => void;
  className?: string;
}

function formatBirthDate(dateStr?: string | null): string | null {
  if (!dateStr) return null;
  const match = String(dateStr).match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (match) {
    const [, y, m, d] = match;
    const date = new Date(Number(y), Number(m) - 1, Number(d));
    return date.toLocaleDateString("es-CO", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  }
  try {
    return new Date(dateStr).toLocaleDateString("es-CO", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  } catch {
    return String(dateStr);
  }
}

function getStatusBadgeStyle(status?: string | null): string {
  const s = String(status || "").trim().toLowerCase();
  if (s === "vivo" || s === "activo" || s === "sano") {
    return "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/25";
  }
  if (s === "muerto" || s === "fallecido") {
    return "bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-500/25";
  }
  if (s === "vendido") {
    return "bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/25";
  }
  return "bg-muted/70 text-muted-foreground border-border/60";
}

export const AnimalMiniCard: React.FC<AnimalMiniCardProps> = ({
  animal,
  role,
  levelIndex = 0,
  branch,
  isRepeated = false,
  onClick,
  onCenter,
  className,
}) => {
  const sex = getNodeSex(animal);
  const breedName = getNodeBreedName(animal);
  const imageUrl = useMemo(() => getNodeImageUrl(animal), [animal]);
  const [imgFailed, setImgFailed] = useState(false);

  const label = getAnimalLabel(animal) || "Sin registro";
  const displayName =
    typeof animal?.name === "string" &&
    animal.name.trim() &&
    animal.name.trim() !== label
      ? animal.name.trim()
      : null;
  const formattedDate = formatBirthDate(animal?.birth_date);
  const statusText = animal?.status ? String(animal.status) : null;

  const isRoot = levelIndex === 0 || branch === "root" || Boolean(role?.toLowerCase().includes("principal"));
  const isPaternal = branch === "paternal" || Boolean(role?.toLowerCase().includes("patern") || role === "Padre");
  const isMaternal = branch === "maternal" || Boolean(role?.toLowerCase().includes("matern") || role === "Madre");

  const hasValidImage = Boolean(imageUrl && !imgFailed);

  return (
    <div
      className={cn(
        "relative flex flex-col items-center w-52 sm:w-56 shrink-0",
        className,
      )}
    >
      {role && (
        <div className="mb-1.5 flex items-center gap-1 flex-wrap justify-center">
          <span
            className={cn(
              "px-2.5 py-0.5 rounded-full text-[11px] font-bold border shadow-xs inline-flex items-center gap-1",
              isRoot &&
                "bg-emerald-500/12 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-500/35",
              !isRoot &&
                isPaternal &&
                !isMaternal &&
                "bg-sky-500/10 dark:bg-sky-900/30 text-sky-700 dark:text-sky-300 border-sky-500/30",
              !isRoot &&
                isMaternal &&
                !isPaternal &&
                "bg-pink-500/10 dark:bg-pink-900/30 text-pink-700 dark:text-pink-300 border-pink-500/30",
              !isRoot &&
                !isPaternal &&
                !isMaternal &&
                "bg-muted text-foreground/80 border-border/60",
            )}
          >
            {role}
          </span>
          {isRepeated && (
            <span
              className="px-2 py-0.5 rounded-full text-[11px] font-bold border bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/40 inline-flex items-center gap-1"
              title="Ancestro repetido por consanguinidad"
            >
              <Repeat className="h-3 w-3" />
              Consanguinidad
            </span>
          )}
        </div>
      )}

      <div
        role={onClick ? "button" : undefined}
        tabIndex={onClick ? 0 : undefined}
        onClick={(e) => {
          e.stopPropagation();
          onClick?.();
        }}
        onKeyDown={(e) => {
          if (onClick && (e.key === "Enter" || e.key === " ")) {
            e.preventDefault();
            e.stopPropagation();
            onClick();
          }
        }}
        aria-label={`Ver detalle de ${label}`}
        className={cn(
          "relative group w-full rounded-xl border overflow-hidden shadow-sm",
          "transition-all duration-200 text-left",
          onClick && "cursor-pointer hover:shadow-md hover:-translate-y-0.5",
          isRoot
            ? "bg-gradient-to-br from-primary/15 via-card to-card border-primary/70 ring-2 ring-primary/20 shadow-md"
            : sex === "Macho"
              ? "bg-gradient-to-br from-sky-50/75 via-card to-card dark:from-sky-950/25 dark:via-card dark:to-card border-sky-300/70 dark:border-sky-800/60"
              : sex === "Hembra"
                ? "bg-gradient-to-br from-pink-50/75 via-card to-card dark:from-pink-950/25 dark:via-card dark:to-card border-pink-300/70 dark:border-pink-800/60"
                : "bg-card border-border/70",
          isRepeated && !isRoot && "ring-1 ring-amber-500/45 border-amber-400/70",
        )}
      >
        <div className="p-3 space-y-2">
          <div className="flex items-start gap-2.5">
            {hasValidImage ? (
              <img
                src={imageUrl!}
                alt={label}
                loading="lazy"
                onError={() => setImgFailed(true)}
                className="w-11 h-11 rounded-lg object-cover border border-border/60 shrink-0 bg-muted/30"
              />
            ) : (
              <div
                aria-hidden="true"
                className={cn(
                  "w-11 h-11 rounded-lg border flex items-center justify-center text-base font-black shrink-0",
                  sex === "Macho"
                    ? "bg-sky-500/10 border-sky-500/30 text-sky-700 dark:text-sky-300"
                    : sex === "Hembra"
                      ? "bg-pink-500/10 border-pink-500/30 text-pink-700 dark:text-pink-300"
                      : "bg-muted/70 border-border/60 text-muted-foreground",
                )}
              >
                {sex === "Macho" ? "♂" : sex === "Hembra" ? "♀" : "?"}
              </div>
            )}

            <div className="min-w-0 flex-1">
              <p
                className={cn(
                  "font-bold text-sm leading-tight fit-clamp",
                  isRoot ? "text-primary" : "text-foreground",
                )}
                title={label}
              >
                {label}
              </p>
              {displayName && (
                <p className="text-xs text-muted-foreground fit-clamp" title={displayName}>
                  {displayName}
                </p>
              )}
              <div className="mt-1 flex items-center gap-1.5 flex-wrap">
                {sex && (
                  <span className="text-[11px] font-semibold text-foreground/75">
                    {sex}
                  </span>
                )}
                {statusText && (
                  <span
                    className={cn(
                      "px-1.5 py-0.5 rounded-full text-[11px] font-semibold border",
                      getStatusBadgeStyle(statusText),
                    )}
                  >
                    {statusText}
                  </span>
                )}
              </div>
            </div>
          </div>

          {(breedName || formattedDate) && (
            <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-border/40 text-[11px] text-muted-foreground">
              <span className="fit-clamp font-medium text-foreground/80" title={breedName || undefined}>
                {breedName || "Raza no registrada"}
              </span>
              {formattedDate && (
                <span className="shrink-0 tabular-nums">{formattedDate}</span>
              )}
            </div>
          )}

          {onCenter && !isRoot && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onCenter();
              }}
              aria-label={`Centrar árbol en ${label}`}
              className="w-full min-h-[44px] sm:min-h-[36px] mt-1 px-2.5 py-1.5 rounded-lg border border-border/60 bg-background/80 hover:bg-primary/10 hover:border-primary/40 hover:text-primary text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors"
            >
              <Crosshair className="h-3.5 w-3.5 shrink-0" />
              <span>Centrar árbol</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
