import React from "react";
import { motion, AnimatePresence } from "framer-motion";
import { GenericModal } from "@/shared/ui/common/GenericModal";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";
import { Label } from "@/shared/ui/label";
import { Textarea } from "@/shared/ui/textarea";
import {
  IconSwitchHorizontal,
  IconSearch,
  IconMapPin,
  IconArrowRight,
  IconMeat,
  IconAlertTriangle,
  IconLoader2,
  IconBox,
  IconClipboardCheck,
  IconBolt,
  IconCircleCheck,
  IconMap2,
  IconRotate,
  IconLeaf,
} from "@/shared/ui/icons";
import { useBatchFieldTransfer, getRotationInfo } from "./useBatchFieldTransfer";
import type { RotationInfo } from "./useBatchFieldTransfer";
import { Badge } from "@/shared/ui/badge";
import { cn } from "@/shared/ui/cn";

interface BatchFieldTransferModalProps {
  isOpen: boolean;
  onClose: () => void;
  selectedAnimalIds: number[];
  onSuccess: () => void;
}

const parseCapacity = (value: unknown) => {
  const parsed = Number.parseInt(String(value ?? ""), 10);
  return Number.isFinite(parsed) ? parsed : null;
};

const getColorClasses = (color: string) => {
  switch (color) {
    case "emerald":
      return {
        badge:
          "bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-900/50",
        progress: "bg-gradient-to-r from-emerald-500 to-teal-500",
        indicatorBar: "bg-emerald-500",
        bg: "hover:bg-emerald-500/[0.02]",
      };
    case "yellow":
      return {
        badge:
          "bg-yellow-50 dark:bg-yellow-950/30 text-yellow-700 dark:text-yellow-400 border border-yellow-200 dark:border-yellow-900/50",
        progress: "bg-gradient-to-r from-yellow-500 to-amber-500",
        indicatorBar: "bg-yellow-500",
        bg: "hover:bg-yellow-500/[0.02]",
      };
    case "orange":
      return {
        badge:
          "bg-orange-50 dark:bg-orange-950/30 text-orange-700 dark:text-orange-400 border border-orange-200 dark:border-orange-900/50",
        progress: "bg-gradient-to-r from-orange-500 to-amber-600",
        indicatorBar: "bg-orange-500",
        bg: "hover:bg-orange-500/[0.02]",
      };
    case "red":
    default:
      return {
        badge:
          "bg-red-50 dark:bg-red-950/30 text-red-700 dark:text-red-400 border border-red-200 dark:border-red-900/50",
        progress: "bg-gradient-to-r from-red-500 to-rose-600",
        indicatorBar: "bg-red-500",
        bg: "hover:bg-red-500/[0.02]",
      };
  }
};

const getRotationBadge = (rotation: RotationInfo) => {
  switch (rotation.status) {
    case "ready":
      return {
        text: "Listo para pastoreo",
        icon: <IconRotate className="h-3 w-3" />,
        className:
          "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800",
      };
    case "critical":
      return {
        text:
          rotation.daysRemaining > 0
            ? `Descanso crítico (${rotation.daysRemaining}d restantes)`
            : "Requiere rotación urgente",
        icon: <IconAlertTriangle className="h-3 w-3" />,
        className:
          "bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-400 border-red-200 dark:border-red-800",
      };
    case "resting":
      return {
        text: `Descansando (${rotation.daysRemaining}d)`,
        icon: <IconRotate className="h-3 w-3" />,
        className:
          "bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 border-amber-200 dark:border-amber-800",
      };
    case "grazing":
      return {
        text: "En pastoreo activo",
        icon: <IconLeaf className="h-3 w-3" />,
        className:
          "bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-400 border-blue-200 dark:border-blue-800",
      };
    case "unknown":
    default:
      return {
        text: "Sin datos de rotación",
        icon: <IconRotate className="h-3 w-3 opacity-60" />,
        className: "bg-muted text-muted-foreground border-border",
      };
  }
};

export const BatchFieldTransferModal: React.FC<BatchFieldTransferModalProps> = ({
  isOpen,
  onClose,
  selectedAnimalIds,
  onSuccess,
}) => {
  const {
    selectedAnimals,
    selectedFieldId,
    setSelectedFieldId,
    transferDate,
    setTransferDate,
    notes,
    setNotes,
    transferring,
    searchQuery,
    setSearchQuery,
    filteredFields,
    selectedField,
    selectedFieldCapacity,
    projectedOccupancy,
    isOverCapacity,
    selectedFieldRotation,
    handleTransfer,
  } = useBatchFieldTransfer(isOpen, selectedAnimalIds, onClose, onSuccess);

  return (
    <GenericModal
      isOpen={isOpen}
      onOpenChange={(open) => !open && onClose()}
      size="6xl"
      themeColor="blue"
      icon={<IconSwitchHorizontal className="h-4 w-4 text-white" />}
      title={
        <span className="flex flex-wrap items-center gap-2.5">
          <span>Traslado de Potrero</span>
          <Badge className="bg-white/20 text-white font-bold text-[11px] px-2.5 py-0.5 rounded-full border border-white/20 shadow-sm">
            {selectedAnimalIds.length} Animales
          </Badge>
        </span>
      }
      subtitle="Villa Luz • Gestión de Potreros y Rotación"
      description="Selecciona el potrero destino y confirma el traslado del lote"
      headerExtra={
        <div className="hidden md:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white/10 border border-white/20 backdrop-blur-sm">
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-white opacity-75" />
            <span className="relative inline-flex rounded-full h-2 w-2 bg-white" />
          </span>
          <span className="text-[11px] font-bold text-white uppercase tracking-tight">
            Sistema en línea
          </span>
        </div>
      }
      footer={
        <div className="px-5 py-3.5 sm:px-6 bg-background flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <Button
            type="button"
            variant="ghost"
            onClick={onClose}
            disabled={transferring}
            className="h-10 px-4 rounded-xl font-semibold text-sm text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-all"
          >
            Cancelar
          </Button>

          <div className="flex items-center justify-end gap-4">
            <div className="hidden lg:flex items-center gap-2.5 pr-4 border-r border-border">
              <IconArrowRight
                className={cn(
                  "h-4 w-4",
                  selectedField ? "text-primary" : "text-muted-foreground",
                )}
              />
              <div className="flex flex-col text-right">
                <span className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider leading-none mb-0.5">
                  Destino
                </span>
                <span
                  className={cn(
                    "text-sm font-bold fit-clamp max-w-[160px]",
                    selectedField ? "text-foreground" : "text-muted-foreground",
                  )}
                >
                  {selectedField ? selectedField.name : "No seleccionado"}
                </span>
              </div>
            </div>

            <Button
              type="button"
              onClick={handleTransfer}
              disabled={selectedFieldId === null || transferring}
              className={cn(
                "h-10 w-full sm:w-auto px-6 rounded-xl font-bold uppercase tracking-wider text-xs gap-2 transition-all active:scale-95 shadow-sm",
                selectedField
                  ? selectedField.id === -1
                    ? "bg-destructive hover:bg-destructive/90 text-destructive-foreground shadow-destructive/20"
                    : "bg-primary hover:bg-primary/90 text-primary-foreground shadow-primary/20"
                  : "bg-muted text-muted-foreground border border-border",
              )}
            >
              {transferring ? (
                <IconLoader2 className="h-4 w-4 animate-spin" />
              ) : (
                <>
                  <IconBolt className="h-4 w-4" />
                  <span>
                    {selectedField?.id === -1
                      ? "Confirmar Retiro"
                      : "Lanzar Traslado"}
                  </span>
                </>
              )}
            </Button>
          </div>
        </div>
      }
    >
      <div className="grid grid-cols-1 lg:grid-cols-[360px_1fr] gap-6 items-start">
        {/* Panel izquierdo: animales seleccionados, protocolo y estado del destino */}
        <div className="rounded-xl border border-border bg-muted/25 p-4 sm:p-5 space-y-5">
          {/* Resumen de animales seleccionados (sin scroll interno anidado) */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="h-7 w-7 rounded-lg bg-primary/10 flex items-center justify-center border border-primary/20">
                  <IconMeat className="h-4 w-4 text-primary" />
                </div>
                <h4 className="font-bold text-xs uppercase tracking-wider text-muted-foreground">
                  Ganado Seleccionado
                </h4>
              </div>
              <Badge className="bg-primary text-primary-foreground border-none text-xs font-bold px-2 py-0.5">
                {selectedAnimalIds.length}
              </Badge>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {selectedAnimals.slice(0, 12).map((animal) => (
                <Badge
                  key={animal.id}
                  variant="outline"
                  className="bg-background border-border text-foreground font-semibold text-xs py-1 px-2.5 gap-1.5"
                >
                  <IconMeat size="sm" className="text-primary" />
                  {animal.record || `ID-${animal.id}`}
                </Badge>
              ))}
              {selectedAnimals.length > 12 && (
                <Badge variant="secondary" className="text-xs font-bold py-1 px-2.5">
                  +{selectedAnimals.length - 12} más
                </Badge>
              )}
            </div>
          </section>

          {/* Protocolo de operación */}
          <section className="space-y-3 bg-background p-4 rounded-xl border border-border shadow-xs">
            <div className="flex items-center gap-2 pb-1 border-b border-border/60">
              <IconClipboardCheck className="h-4 w-4 text-primary" />
              <h4 className="font-bold text-xs uppercase tracking-wider text-muted-foreground">
                Protocolo de Operación
              </h4>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-bold uppercase text-muted-foreground tracking-wider">
                Fecha de Traslado
              </Label>
              <Input
                type="date"
                value={transferDate}
                onChange={(e) => setTransferDate(e.target.value)}
                className="h-10 rounded-lg bg-muted/40 border-border text-sm focus:bg-background focus:border-primary px-3"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-bold uppercase text-muted-foreground tracking-wider">
                Observaciones Técnicas
              </Label>
              <Textarea
                placeholder="Notas sobre el estado del lote..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="min-h-[84px] rounded-lg bg-muted/40 border-border text-sm resize-none focus:bg-background focus:border-primary p-3"
              />
            </div>
          </section>

          {/* Resumen del potrero destino */}
          <AnimatePresence mode="wait">
            {selectedField ? (
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                className={cn(
                  "rounded-xl p-4 flex flex-col gap-4 border shadow-xs",
                  isOverCapacity
                    ? "bg-destructive/10 border-destructive/30"
                    : "bg-primary/10 border-primary/20",
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground mb-0.5">
                      Destino Seleccionado
                    </p>
                    <h5
                      className={cn(
                        "text-lg font-bold fit-clamp",
                        isOverCapacity ? "text-destructive" : "text-primary",
                      )}
                    >
                      {selectedField.name}
                    </h5>
                  </div>
                  <div
                    className={cn(
                      "h-9 w-9 rounded-lg flex items-center justify-center border shrink-0",
                      isOverCapacity
                        ? "bg-background text-destructive border-destructive/30"
                        : "bg-background text-primary border-primary/20",
                    )}
                  >
                    {isOverCapacity ? (
                      <IconAlertTriangle size="md" />
                    ) : (
                      <IconMapPin size="md" />
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div className="bg-background rounded-xl p-2.5 border border-border/60 text-center">
                    <p className="text-[11px] font-bold uppercase text-muted-foreground tracking-wider">
                      Proyectado
                    </p>
                    <p
                      className={cn(
                        "text-xl font-bold tabular-nums mt-0.5",
                        isOverCapacity ? "text-destructive" : "text-primary",
                      )}
                    >
                      {projectedOccupancy}
                    </p>
                  </div>
                  <div className="bg-background rounded-xl p-2.5 border border-border/60 text-center">
                    <p className="text-[11px] font-bold uppercase text-muted-foreground tracking-wider">
                      Capacidad
                    </p>
                    <p className="text-xl font-bold tabular-nums text-foreground mt-0.5">
                      {selectedFieldCapacity || "∞"}
                    </p>
                  </div>
                </div>

                <div
                  className={cn(
                    "flex items-center justify-center py-1.5 px-3 rounded-lg border font-bold text-[11px] uppercase tracking-wider",
                    isOverCapacity
                      ? "bg-destructive text-destructive-foreground border-destructive/50"
                      : "bg-primary/15 border-primary/30 text-primary",
                  )}
                >
                  {isOverCapacity
                    ? "Capacidad Excedida"
                    : selectedField.id === -1
                      ? "Retirar Animales"
                      : "Configuración Segura"}
                </div>
              </motion.div>
            ) : (
              <div className="rounded-xl border-2 border-dashed border-border bg-background py-6 flex flex-col items-center justify-center text-center px-6">
                <IconMapPin size="md" className="text-muted-foreground/50" />
                <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider mt-2">
                  Selecciona un potrero destino
                </p>
              </div>
            )}
          </AnimatePresence>

          {/* Alerta de rotación */}
          <AnimatePresence>
            {selectedFieldRotation &&
              selectedFieldRotation.status !== "ready" &&
              selectedField &&
              selectedField.id !== -1 && (
                <motion.div
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  className={cn(
                    "rounded-xl p-4 border space-y-3 shadow-xs",
                    selectedFieldRotation.status === "critical"
                      ? "bg-red-50/70 dark:bg-red-950/25 border-red-200 dark:border-red-800"
                      : selectedFieldRotation.status === "resting"
                        ? "bg-amber-50/70 dark:bg-amber-950/25 border-amber-200 dark:border-amber-800"
                        : "bg-blue-50/70 dark:bg-blue-950/25 border-blue-200 dark:border-blue-800",
                  )}
                >
                  <div className="flex items-start gap-2.5">
                    {selectedFieldRotation.status === "critical" ? (
                      <IconAlertTriangle className="h-4 w-4 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
                    ) : (
                      <IconLeaf className="h-4 w-4 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
                    )}
                    <div className="flex-1 min-w-0">
                      <p
                        className={cn(
                          "text-xs font-bold",
                          selectedFieldRotation.status === "critical"
                            ? "text-red-700 dark:text-red-300"
                            : selectedFieldRotation.status === "resting"
                              ? "text-amber-700 dark:text-amber-300"
                              : "text-blue-700 dark:text-blue-300",
                        )}
                      >
                        {selectedFieldRotation.status === "critical"
                          ? "Potrero requiere rotación urgente"
                          : selectedFieldRotation.status === "resting"
                            ? "Potrero en período de descanso"
                            : "Potrero en pastoreo activo"}
                      </p>
                      <p className="text-[11px] text-muted-foreground mt-1 leading-relaxed">
                        {selectedFieldRotation.status === "critical"
                          ? `Han pasado más de ${selectedFieldRotation.restDays} días desde el último pastoreo. Se recomienda rotar el ganado para evitar sobrepastoreo.`
                          : selectedFieldRotation.status === "resting"
                            ? `Faltan ${selectedFieldRotation.daysRemaining} días para completar el descanso de ${selectedFieldRotation.restDays} días.`
                            : `El potrero lleva ${selectedFieldRotation.grazingDays - selectedFieldRotation.daysRemaining} días en pastoreo de un máximo de ${selectedFieldRotation.grazingDays} días recomendados.`}
                      </p>
                    </div>
                  </div>
                </motion.div>
              )}
          </AnimatePresence>
        </div>

        {/* Panel derecho: grilla de potreros disponibles */}
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-border">
            <div className="flex items-center gap-2">
              <div className="h-2 w-2 rounded-full bg-primary" />
              <h3 className="font-bold text-xs uppercase tracking-wider text-muted-foreground">
                Destinos Disponibles
              </h3>
            </div>
            <div className="relative w-full sm:max-w-xs group">
              <Input
                placeholder="Buscar potrero por nombre o ubicación..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="h-10 rounded-xl bg-background border-border pl-10 text-sm focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all text-foreground placeholder:text-muted-foreground"
              />
              <IconSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground group-focus-within:text-primary transition-colors" />
            </div>
          </div>

          {filteredFields.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3.5">
              {filteredFields.map((field) => {
                const capacity = parseCapacity(field.capacity);
                const occupancy = field.animal_count ?? 0;
                const isSelected = selectedFieldId === field.id;
                const projected = occupancy + selectedAnimalIds.length;
                const overCap = capacity !== null && projected > capacity;
                const occupancyPercent = capacity
                  ? Math.min((occupancy / capacity) * 100, 100)
                  : 0;
                const projectedPercent = capacity
                  ? Math.min((projected / capacity) * 100, 100)
                  : 0;
                const currentPercent = capacity
                  ? Math.round((occupancy / capacity) * 100)
                  : 0;

                let statusText = "Vacío";
                let statusColor = "emerald";
                let remainingText = "Sin animales";

                if (capacity === null) {
                  statusText = "Ilimitado";
                  statusColor = "emerald";
                  remainingText = "Ilimitado";
                } else {
                  const libres = capacity - occupancy;
                  if (occupancy === 0) {
                    statusText = "Vacío";
                    statusColor = "emerald";
                    remainingText = `${libres} disponibles`;
                  } else if (currentPercent < 50) {
                    statusText = "Bajo";
                    statusColor = "emerald";
                    remainingText = `${libres} libres`;
                  } else if (currentPercent < 80) {
                    statusText = "Medio";
                    statusColor = "yellow";
                    remainingText = `${libres} libres`;
                  } else if (currentPercent < 100) {
                    statusText = "Alto";
                    statusColor = "orange";
                    remainingText = `${libres} libres`;
                  } else {
                    statusText = "Lleno";
                    statusColor = "red";
                    remainingText = "Sin cupo";
                  }
                }

                const colorClasses = getColorClasses(statusColor);
                const rotation =
                  field.id !== -1 ? getRotationInfo(field) : null;
                const rotationBadge = rotation
                  ? getRotationBadge(rotation)
                  : null;

                const textColor = overCap
                  ? "text-destructive font-black"
                  : projectedPercent >= 80
                    ? "text-orange-600 dark:text-orange-400"
                    : projectedPercent >= 50
                      ? "text-yellow-600 dark:text-yellow-400"
                      : "text-emerald-600 dark:text-emerald-400";

                return (
                  <button
                    key={field.id}
                    type="button"
                    onClick={() => setSelectedFieldId(field.id)}
                    className={cn(
                      "group relative p-4 pl-5 rounded-xl border transition-all duration-200 flex flex-col gap-3 text-left overflow-hidden",
                      isSelected
                        ? "bg-primary/[0.04] border-primary shadow-md ring-1 ring-primary/30"
                        : "bg-background border-border hover:border-primary/40 hover:shadow-sm",
                      colorClasses.bg,
                    )}
                  >
                    <div
                      className={cn(
                        "absolute left-0 top-0 bottom-0 w-1.5 rounded-l-xl",
                        isSelected ? "bg-primary" : colorClasses.indicatorBar,
                      )}
                    />

                    <div className="flex items-center justify-between w-full">
                      <div
                        className={cn(
                          "h-8 w-8 rounded-lg flex items-center justify-center shrink-0 border transition-all",
                          isSelected
                            ? "bg-primary text-primary-foreground border-primary/50"
                            : "bg-muted/50 text-muted-foreground border-border/50 group-hover:text-primary group-hover:bg-primary/5",
                        )}
                      >
                        <IconBox size="sm" />
                      </div>

                      <span
                        className={cn(
                          "text-[11px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider",
                          colorClasses.badge,
                        )}
                      >
                        {statusText} {capacity ? `${currentPercent}%` : ""}
                      </span>
                    </div>

                    {rotationBadge && (
                      <div
                        className={cn(
                          "flex items-center gap-1.5 text-[11px] font-semibold px-2 py-0.5 rounded-full border w-fit",
                          rotationBadge.className,
                        )}
                      >
                        {rotationBadge.icon}
                        <span>{rotationBadge.text}</span>
                      </div>
                    )}

                    <div className="min-w-0">
                      <p
                        className={cn(
                          "text-sm font-bold fit-clamp transition-colors",
                          isSelected ? "text-primary" : "text-foreground",
                        )}
                      >
                        {field.name}
                      </p>
                      <div className="flex items-center gap-1.5 mt-1">
                        <IconMap2 className="h-3 w-3 text-muted-foreground shrink-0" />
                        <p className="text-xs text-muted-foreground fit-clamp">
                          {field.ubication || "Sin ubicación"}
                        </p>
                      </div>
                    </div>

                    <div className="space-y-2 w-full">
                      <div className="flex items-end justify-between">
                        <p className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider">
                          Ocupación
                        </p>
                        <div className="flex items-center gap-1.5 tabular-nums">
                          {isSelected ? (
                            <>
                              <span className="text-xs text-muted-foreground font-semibold line-through">
                                {occupancy}
                              </span>
                              <span className="text-[11px] font-bold text-primary px-1.5 py-0.5 bg-primary/10 rounded border border-primary/20">
                                +{selectedAnimalIds.length}
                              </span>
                              <IconArrowRight className="h-3 w-3 text-primary shrink-0" />
                              <span className={cn("text-sm font-bold", textColor)}>
                                {projected}
                              </span>
                            </>
                          ) : (
                            <span
                              className={cn(
                                "text-sm font-bold",
                                occupancy > 0 ? textColor : "text-foreground",
                              )}
                            >
                              {occupancy}
                            </span>
                          )}
                          <span className="text-xs text-muted-foreground font-semibold">
                            / {capacity || "∞"}
                          </span>
                        </div>
                      </div>

                      <div className="h-2 bg-muted rounded-full overflow-hidden relative">
                        {isSelected && (
                          <motion.div
                            initial={{ width: 0 }}
                            animate={{ width: `${projectedPercent}%` }}
                            className={cn(
                              "absolute inset-0 rounded-full opacity-35",
                              overCap ? "bg-red-500" : "bg-primary",
                            )}
                          />
                        )}
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{ width: `${occupancyPercent}%` }}
                          className={cn(
                            "absolute inset-0 rounded-full transition-all duration-500",
                            occupancy > 0
                              ? colorClasses.progress
                              : "bg-muted-foreground/30",
                          )}
                        />
                      </div>
                    </div>

                    <div className="flex items-center justify-between border-t border-border/50 pt-2 text-[11px] font-semibold text-muted-foreground w-full">
                      <span className="flex items-center gap-1.5">
                        <span
                          className={cn(
                            "h-2 w-2 rounded-full",
                            occupancy > 0
                              ? colorClasses.indicatorBar
                              : "bg-muted-foreground/40",
                          )}
                        />
                        {remainingText}
                      </span>
                      {overCap ? (
                        <span className="text-destructive font-bold flex items-center gap-1 bg-destructive/10 px-2 py-0.5 rounded border border-destructive/20">
                          <IconAlertTriangle className="h-3 w-3" />
                          Excede Límite
                        </span>
                      ) : (
                        isSelected && (
                          <span className="text-primary font-bold flex items-center gap-1 bg-primary/10 px-2 py-0.5 rounded border border-primary/20">
                            <IconCircleCheck className="h-3 w-3" />
                            Destino
                          </span>
                        )
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center py-16 text-center text-muted-foreground">
              <div className="h-14 w-14 rounded-full bg-muted flex items-center justify-center mb-3">
                <IconSwitchHorizontal size="lg" />
              </div>
              <p className="text-sm font-bold uppercase tracking-wider">
                No se encontraron potreros
              </p>
              <p className="text-xs mt-1">
                Verifique los filtros de búsqueda
              </p>
            </div>
          )}
        </div>
      </div>
    </GenericModal>
  );
};
