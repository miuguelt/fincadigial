import React, { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { GenericModal } from "@/shared/ui/common/GenericModal";
import { Button } from "@/shared/ui/button";
import { Label } from "@/shared/ui/label";
import { Input } from "@/shared/ui/input";
import { Textarea } from "@/shared/ui/textarea";
import { SuggestionChips } from "@/shared/ui/SuggestionChips";
import {
  IconLoader2,
  IconCircleCheck,
  IconSearch,
  IconSyringe,
  IconActivity,
  IconFingerprint,
  IconBolt,
  IconStethoscope,
  IconMeat,
} from "@/shared/ui/icons";
import { animalsService } from "@/entities/animal/api/animal.service";
import { vaccinesService } from "@/entities/vaccine/api/vaccines.service";
import { useToast } from "@/app/providers/ToastContext";
import { Badge } from "@/shared/ui/badge";
import { cn } from "@/shared/ui/cn";
import { getTodayColombia } from "@/shared/utils/dateUtils";

interface Vaccine {
  id: number;
  name: string;
  type?: string;
  description?: string;
}

interface BatchVaccinationModalProps {
  isOpen: boolean;
  onClose: () => void;
  selectedAnimalIds: number[];
  onSuccess: () => void;
}

export const BatchVaccinationModal: React.FC<BatchVaccinationModalProps> = ({
  isOpen,
  onClose,
  selectedAnimalIds,
  onSuccess,
}) => {
  const { showToast } = useToast();
  const [vaccines, setVaccines] = useState<Vaccine[]>([]);
  const [selectedVaccineId, setSelectedVaccineId] = useState<number | null>(
    null,
  );
  const [date, setDate] = useState<string>(getTodayColombia());
  const [dosis, setDosis] = useState("");
  const [batchNumber, setBatchNumber] = useState("");
  const [nextDueDate, setNextDueDate] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  const fetchVaccines = useCallback(async () => {
    try {
      const resp = await vaccinesService.getPaginated({ limit: 100 });
      if (resp && resp.data) {
        setVaccines(resp.data as any);
      } else if (Array.isArray(resp)) {
        setVaccines(resp as any);
      }
    } catch {
      showToast("Error al cargar vacunas", "error");
    }
  }, [showToast]);

  useEffect(() => {
    if (isOpen) {
      setSelectedVaccineId(null);
      setDosis("");
      setBatchNumber("");
      setNextDueDate("");
      setNotes("");
      setSearchQuery("");
      fetchVaccines();
    }
  }, [isOpen, fetchVaccines]);

  const filteredVaccines = vaccines.filter((v) =>
    v.name.toLowerCase().includes(searchQuery.toLowerCase()),
  );
  const selectedVaccine = vaccines.find((v) => v.id === selectedVaccineId);

  const handleSave = async () => {
    if (!selectedVaccineId) {
      showToast("Por favor selecciona una vacuna", "warning");
      return;
    }
    setSaving(true);
    try {
      const response = await animalsService.bulkVaccinate({
        animal_ids: selectedAnimalIds,
        vaccine_id: selectedVaccineId,
        vaccination_date: date,
        dosis,
        batch_number: batchNumber,
        next_due_date: nextDueDate || undefined,
        notes:
          notes || `Vacunación masiva de ${selectedAnimalIds.length} animales`,
      });
      if (response.success) {
        showToast(
          `Vacunación registrada para ${selectedAnimalIds.length} animales`,
          "success",
        );
        onSuccess();
        onClose();
      } else {
        showToast(
          response.message || "Error al registrar vacunaciones",
          "error",
        );
      }
    } catch (error: any) {
      showToast(error.message || "Error al conectar con el servidor", "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <GenericModal
      isOpen={isOpen}
      onOpenChange={(open) => !open && onClose()}
      size="6xl"
      themeColor="blue"
      icon={<IconSyringe className="h-4 w-4 text-white" />}
      title={
        <span className="flex flex-wrap items-center gap-2.5">
          <span>Jornada de Vacunación</span>
          <Badge className="bg-white/20 text-white font-bold text-[11px] px-2.5 py-0.5 rounded-full border border-white/20 shadow-sm">
            {selectedAnimalIds.length} Animales
          </Badge>
        </span>
      }
      subtitle="Villa Luz • Gestión Sanitaria & Bioseguridad"
      description="Selección de biológico y parámetros de vacunación masiva"
      headerExtra={
        <div className="hidden md:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white/10 border border-white/20 backdrop-blur-sm">
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-white opacity-75" />
            <span className="relative inline-flex rounded-full h-2 w-2 bg-white" />
          </span>
          <span className="text-[11px] font-bold text-white uppercase tracking-tight">
            Clínica Verificada
          </span>
        </div>
      }
      footer={
        <div className="px-5 py-3.5 sm:px-6 bg-background flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <Button
            type="button"
            variant="ghost"
            onClick={onClose}
            disabled={saving}
            className="h-10 px-4 rounded-xl font-semibold text-sm text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-all"
          >
            Anular Operación
          </Button>

          <div className="flex items-center justify-end gap-4">
            <div className="hidden lg:flex items-center gap-2.5 pr-4 border-r border-border">
              <IconActivity
                size="sm"
                className={
                  selectedVaccine ? "text-primary" : "text-muted-foreground"
                }
              />
              <div className="flex flex-col text-right">
                <span className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider leading-none mb-0.5">
                  Biológico
                </span>
                <span
                  className={cn(
                    "text-sm font-bold uppercase tracking-tight leading-none max-w-[180px] fit-clamp",
                    selectedVaccine
                      ? "text-foreground"
                      : "text-muted-foreground",
                  )}
                >
                  {selectedVaccine ? selectedVaccine.name : "En Espera"}
                </span>
              </div>
            </div>

            <Button
              type="button"
              onClick={handleSave}
              disabled={!selectedVaccineId || saving}
              className={cn(
                "h-10 w-full sm:w-auto px-6 rounded-xl font-bold uppercase tracking-wider text-xs gap-2 transition-all active:scale-95 shadow-sm",
                selectedVaccineId
                  ? "bg-primary hover:bg-primary/90 text-primary-foreground shadow-primary/20"
                  : "bg-muted text-muted-foreground border border-border",
              )}
            >
              {saving ? (
                <IconLoader2 className="h-4 w-4 animate-spin" />
              ) : (
                <>
                  <IconBolt size="sm" />
                  <span>Registrar Aplicación</span>
                </>
              )}
            </Button>
          </div>
        </div>
      }
    >
      <div className="grid grid-cols-1 lg:grid-cols-[1.35fr_1fr] gap-6 items-start">
        {/* Panel izquierdo: repositorio de biológicos */}
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-border">
            <div className="flex items-center gap-2.5">
              <div className="h-2 w-2 rounded-full bg-primary" />
              <h3 className="font-bold text-xs uppercase tracking-wider text-muted-foreground">
                Repositorio Biológico
              </h3>
            </div>
            <div className="relative w-full sm:max-w-xs group">
              <Input
                placeholder="Buscar biológico por nombre..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="h-10 rounded-xl bg-muted/40 border-border pl-10 text-sm focus:bg-background focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all text-foreground placeholder:text-muted-foreground"
              />
              <IconSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground group-focus-within:text-primary transition-colors" />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
            {filteredVaccines.map((v) => {
              const isSelected = selectedVaccineId === v.id;
              return (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => setSelectedVaccineId(v.id)}
                  className={cn(
                    "group relative p-3.5 rounded-xl border transition-all duration-200 flex flex-col gap-3 text-left",
                    isSelected
                      ? "bg-primary/10 border-primary shadow-md ring-1 ring-primary/20"
                      : "bg-background border-border hover:border-primary/40 hover:shadow-sm",
                  )}
                >
                  <div className="flex items-center justify-between w-full">
                    <div
                      className={cn(
                        "h-8 w-8 rounded-lg flex items-center justify-center shrink-0 border transition-all",
                        isSelected
                          ? "bg-primary text-primary-foreground border-primary/50"
                          : "bg-muted/50 text-muted-foreground border-border/50 group-hover:text-foreground group-hover:bg-muted",
                      )}
                    >
                      <IconSyringe size="sm" />
                    </div>
                    {isSelected && (
                      <div className="h-5 w-5 rounded-full bg-primary flex items-center justify-center shadow-xs">
                        <IconCircleCheck className="text-primary-foreground h-3 w-3" />
                      </div>
                    )}
                  </div>

                  <div className="min-w-0">
                    <p
                      className={cn(
                        "text-sm font-bold fit-clamp transition-colors",
                        isSelected ? "text-primary" : "text-foreground",
                      )}
                    >
                      {v.name}
                    </p>
                    <p className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider fit-clamp mt-0.5">
                      {v.type || "Biológico Clínico"}
                    </p>
                  </div>

                  <div className="h-1 bg-muted rounded-full overflow-hidden">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: isSelected ? "100%" : "20%" }}
                      className={cn(
                        "h-full transition-all duration-500",
                        isSelected ? "bg-primary" : "bg-muted-foreground/30",
                      )}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Panel derecho: parámetros clínicos y resumen */}
        <div className="rounded-xl border border-border bg-muted/25 p-4 sm:p-5 space-y-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="h-7 w-7 rounded-lg bg-primary/10 flex items-center justify-center border border-primary/20">
                <IconFingerprint className="h-4 w-4 text-primary" />
              </div>
              <h4 className="font-bold text-xs uppercase tracking-wider text-muted-foreground">
                Lote Seleccionado
              </h4>
            </div>
            <Badge variant="secondary" className="text-xs font-bold gap-1.5">
              <IconMeat size="sm" className="text-primary" />
              {selectedAnimalIds.length} animales
            </Badge>
          </div>

          <div className="space-y-4 bg-background p-4 rounded-xl border border-border shadow-xs">
            <div className="flex items-center gap-2 pb-1 border-b border-border/60">
              <IconStethoscope className="h-4 w-4 text-primary" />
              <h4 className="font-bold text-xs uppercase tracking-wider text-muted-foreground">
                Parámetros Clínicos
              </h4>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs font-bold uppercase text-muted-foreground tracking-wider">
                  Aplicación
                </Label>
                <Input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="h-10 rounded-lg bg-muted/40 border-border text-sm focus:bg-background focus:border-primary px-3"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-bold uppercase text-muted-foreground tracking-wider">
                  Refuerzo
                </Label>
                <Input
                  type="date"
                  value={nextDueDate}
                  onChange={(e) => setNextDueDate(e.target.value)}
                  className="h-10 rounded-lg bg-muted/40 border-border text-sm focus:bg-background focus:border-primary px-3"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-bold uppercase text-muted-foreground tracking-wider">
                  Dosis (ML/CC)
                </Label>
                <Input
                  placeholder="0.00"
                  value={dosis}
                  onChange={(e) => setDosis(e.target.value)}
                  className="h-10 rounded-lg bg-muted/40 border-border text-sm focus:border-primary"
                />
                <SuggestionChips
                  suggestions={["2 ml", "5 ml", "10 ml", "1 ml", "3 ml"]}
                  value={dosis}
                  onSelect={(v) => setDosis(String(v))}
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-bold uppercase text-muted-foreground tracking-wider">
                  Lote No.
                </Label>
                <Input
                  placeholder="Ej: LOT-2026-A"
                  value={batchNumber}
                  onChange={(e) => setBatchNumber(e.target.value)}
                  className="h-10 rounded-lg bg-muted/40 border-border text-sm focus:border-primary"
                />
                <SuggestionChips
                  suggestions={["LOT-2026-A", "LOT-2026-B", "VEC-441", "ZTS-902"]}
                  value={batchNumber}
                  onSelect={(v) => setBatchNumber(String(v))}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-bold uppercase text-muted-foreground tracking-wider">
                Dictamen Clínico
              </Label>
              <Textarea
                placeholder="Ingresar observaciones médicas..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="min-h-[76px] rounded-lg bg-muted/40 border-border p-3 text-sm resize-none focus:bg-background focus:border-primary transition-all"
              />
              <SuggestionChips
                suggestions={[
                  "Jornada oficial de vacunación ICA",
                  "Aplicación vía subcutánea en la tabla del cuello",
                  "Sin reacciones adversas inmediatas observadas",
                  "Animales desparasitados y vitaminizados",
                ]}
                value={notes}
                onSelect={(v) => setNotes(String(v))}
              />
            </div>
          </div>

          <AnimatePresence mode="wait">
            {selectedVaccine ? (
              <motion.div
                initial={{ opacity: 0, scale: 0.97 }}
                animate={{ opacity: 1, scale: 1 }}
                className="rounded-xl p-4 bg-primary/10 border border-primary/20 flex flex-col gap-3 shadow-xs"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground mb-0.5">
                      Biológico Activo
                    </p>
                    <h5 className="text-base font-bold fit-clamp text-primary">
                      {selectedVaccine.name}
                    </h5>
                  </div>
                  <div className="h-10 w-10 rounded-xl bg-background text-primary border border-primary/20 flex items-center justify-center shrink-0">
                    <IconSyringe size="md" />
                  </div>
                </div>
                <p className="text-xs leading-relaxed text-muted-foreground bg-background/80 rounded-lg p-3 border border-border/50">
                  {selectedVaccine.description ||
                    "Este producto requiere manejo de cadena de frío y administración por personal calificado."}
                </p>
              </motion.div>
            ) : (
              <div className="rounded-xl border-2 border-dashed border-border bg-background py-6 flex flex-col items-center justify-center text-center px-6">
                <IconSyringe size="md" className="text-muted-foreground/50" />
                <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider mt-2">
                  Selecciona un biológico de la lista
                </p>
              </div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </GenericModal>
  );
};
