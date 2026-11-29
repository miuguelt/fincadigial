import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { GenericModal } from "@/shared/ui/common/GenericModal";
import { Button } from "@/shared/ui/button";
import { Label } from "@/shared/ui/label";
import { Input } from "@/shared/ui/input";
import { SuggestionChips } from "@/shared/ui/SuggestionChips";
import {
  IconLoader2,
  IconMeat,
  IconScale,
  IconBolt,
  IconActivity,
  IconFingerprint,
} from "@/shared/ui/icons";
import { animalsService } from "@/entities/animal/api/animal.service";
import { useToast } from "@/app/providers/ToastContext";
import { Badge } from "@/shared/ui/badge";
import { cn } from "@/shared/ui/cn";
import { getTodayColombia } from "@/shared/utils/dateUtils";

interface BatchWeightModalProps {
  isOpen: boolean;
  onClose: () => void;
  selectedAnimalIds: number[];
  onSuccess: () => void;
}

export const BatchWeightModal: React.FC<BatchWeightModalProps> = ({
  isOpen,
  onClose,
  selectedAnimalIds,
  onSuccess,
}) => {
  const { showToast } = useToast();
  const [weight, setWeight] = useState<string>("");
  const [date, setDate] = useState<string>(getTodayColombia());
  const [notes, setNotes] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSave = async () => {
    if (!weight || parseFloat(weight) <= 0) {
      showToast("Por favor ingrese un peso válido", "warning");
      return;
    }
    setLoading(true);
    try {
      const response = await animalsService.bulkWeight({
        animal_ids: selectedAnimalIds,
        weight: parseFloat(weight),
        checkup_date: date,
        notes: notes || `Pesaje masivo de ${selectedAnimalIds.length} animales`,
      });
      if (response.success) {
        showToast(
          `Pesaje registrado para ${selectedAnimalIds.length} animales`,
          "success",
        );
        onSuccess();
        onClose();
      } else {
        showToast(response.message || "Error al registrar pesajes", "error");
      }
    } catch (error: any) {
      showToast(error.message || "Error al conectar con el servidor", "error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <GenericModal
      isOpen={isOpen}
      onOpenChange={(open) => !open && onClose()}
      size="3xl"
      themeColor="blue"
      icon={<IconScale className="h-4 w-4 text-white" />}
      title={
        <span className="flex flex-wrap items-center gap-2.5">
          <span>Pesaje de Ganado</span>
          <Badge className="bg-white/20 text-white font-bold text-[11px] px-2.5 py-0.5 rounded-full border border-white/20 shadow-sm">
            {selectedAnimalIds.length} Animales
          </Badge>
        </span>
      }
      subtitle="Villa Luz • Registro de Crecimiento & Rendimiento"
      description="Registro masivo de peso corporal para el lote seleccionado"
      headerExtra={
        <div className="hidden md:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white/10 border border-white/20 backdrop-blur-sm">
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-white opacity-75" />
            <span className="relative inline-flex rounded-full h-2 w-2 bg-white" />
          </span>
          <span className="text-[11px] font-bold text-white uppercase tracking-tight">
            Métrica en Tiempo Real
          </span>
        </div>
      }
      footer={
        <div className="px-5 py-3.5 sm:px-6 bg-background flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <Button
            type="button"
            variant="ghost"
            onClick={onClose}
            disabled={loading}
            className="h-10 px-4 rounded-xl font-semibold text-sm text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-all"
          >
            Cancelar Proceso
          </Button>

          <div className="flex items-center justify-end gap-4">
            <div className="hidden lg:flex items-center gap-2.5 pr-4 border-r border-border">
              <IconActivity
                size="sm"
                className={weight ? "text-primary" : "text-muted-foreground"}
              />
              <div className="flex flex-col text-right">
                <span className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider leading-none mb-0.5">
                  Métrica Actual
                </span>
                <span
                  className={cn(
                    "text-sm font-bold uppercase tracking-tight leading-none max-w-[160px] fit-clamp",
                    weight ? "text-foreground" : "text-muted-foreground",
                  )}
                >
                  {weight ? `${weight} KG` : "Pendiente"}
                </span>
              </div>
            </div>

            <Button
              type="button"
              onClick={handleSave}
              disabled={!weight || loading}
              className={cn(
                "h-10 w-full sm:w-auto px-6 rounded-xl font-bold uppercase tracking-wider text-xs gap-2 transition-all active:scale-95 shadow-sm",
                weight
                  ? "bg-primary hover:bg-primary/90 text-primary-foreground shadow-primary/20"
                  : "bg-muted text-muted-foreground border border-border",
              )}
            >
              {loading ? (
                <IconLoader2 className="h-4 w-4 animate-spin" />
              ) : (
                <>
                  <IconBolt size="sm" />
                  <span>Confirmar Pesaje</span>
                </>
              )}
            </Button>
          </div>
        </div>
      }
    >
      <div className="grid grid-cols-1 lg:grid-cols-[1.35fr_0.85fr] gap-5 items-start">
        {/* Columna izquierda: captura de peso y metadatos */}
        <div className="space-y-4">
          <div className="space-y-2.5">
            <div className="flex items-center gap-2.5">
              <div className="h-7 w-7 rounded-lg bg-primary/10 flex items-center justify-center border border-primary/20">
                <IconScale className="h-4 w-4 text-primary" />
              </div>
              <h4 className="font-bold text-xs uppercase tracking-wider text-muted-foreground">
                Registro de Peso
              </h4>
            </div>

            <div className="relative group">
              <Input
                type="number"
                placeholder="0.00"
                value={weight}
                onChange={(e) => setWeight(e.target.value)}
                className="bg-muted/40 border-border rounded-xl h-20 pl-5 pr-16 text-4xl font-bold focus:border-primary focus:bg-background focus:ring-2 focus:ring-primary/15 transition-all text-foreground placeholder:text-muted-foreground/40 tracking-tight"
              />
              <div className="absolute right-5 top-1/2 -translate-y-1/2 pointer-events-none">
                <span className="text-2xl font-bold text-primary/60 group-focus-within:text-primary transition-colors uppercase tracking-wider">
                  kg
                </span>
              </div>
            </div>

            <SuggestionChips
              suggestions={["180", "250", "320", "380", "420", "480", "520"]}
              value={weight}
              onSelect={(v) => setWeight(String(v))}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label className="text-xs font-bold uppercase text-muted-foreground tracking-wider">
                Fecha del Pesaje
              </Label>
              <Input
                type="date"
                max={getTodayColombia()}
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="h-10 rounded-xl bg-muted/40 border-border font-semibold text-sm text-foreground focus:border-primary focus:bg-background transition-all px-3"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-bold uppercase text-muted-foreground tracking-wider">
                Notas de Seguimiento
              </Label>
              <Input
                placeholder="Ej: Control de engorde..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="h-10 rounded-xl bg-muted/40 border-border font-semibold text-sm text-foreground placeholder:text-muted-foreground/50 focus:border-primary focus:bg-background transition-all px-3"
              />
            </div>
          </div>

          <SuggestionChips
            suggestions={[
              "Pesaje mensual de ganado",
              "Pesaje al destete",
              "Control de ganancia en ceba intensiva",
              "Pesaje previo a venta / embarque",
            ]}
            value={notes}
            onSelect={(v) => setNotes(String(v))}
          />
        </div>

        {/* Columna derecha: resumen biométrico */}
        <div className="rounded-xl border border-border bg-muted/25 p-4 space-y-4">
          <div className="flex items-center gap-2.5">
            <div className="h-7 w-7 rounded-lg bg-primary/10 flex items-center justify-center border border-primary/20">
              <IconFingerprint className="h-4 w-4 text-primary" />
            </div>
            <h4 className="font-bold text-xs uppercase tracking-wider text-muted-foreground">
              Auditoría Biométrica
            </h4>
          </div>

          <AnimatePresence mode="wait">
            {weight ? (
              <motion.div
                key={weight}
                initial={{ opacity: 0, scale: 0.97 }}
                animate={{ opacity: 1, scale: 1 }}
                className="rounded-xl p-4 flex flex-col gap-4 bg-primary/10 border border-primary/20 shadow-sm"
              >
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground mb-1">
                    Impacto Lote
                  </p>
                  <h5 className="text-3xl font-bold tabular-nums tracking-tight text-primary">
                    {weight}
                    <span className="text-sm ml-1.5 opacity-70 uppercase font-bold">
                      kg
                    </span>
                  </h5>
                </div>

                <div className="bg-background rounded-xl p-3.5 border border-border/60 shadow-xs flex items-center justify-between">
                  <span className="text-xs font-bold uppercase text-muted-foreground tracking-wider flex items-center gap-2">
                    <IconMeat size="sm" className="text-primary" />
                    Animales Verificados
                  </span>
                  <span className="text-xl font-bold text-foreground tabular-nums">
                    {selectedAnimalIds.length}
                  </span>
                </div>

                <div className="flex items-center justify-center py-1.5 px-3 rounded-lg border border-primary/30 bg-primary/15 text-primary font-bold text-[11px] uppercase tracking-wider">
                  Datos sincronizados
                </div>
              </motion.div>
            ) : (
              <div className="rounded-xl border-2 border-dashed border-border bg-background py-8 flex flex-col items-center justify-center text-center px-6">
                <IconScale size="lg" className="text-muted-foreground/50" />
                <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider mt-3">
                  Ingresar métrica de peso
                </p>
                <p className="text-[11px] text-muted-foreground mt-1">
                  Pesaje en lote listo para registrar
                </p>
              </div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </GenericModal>
  );
};
