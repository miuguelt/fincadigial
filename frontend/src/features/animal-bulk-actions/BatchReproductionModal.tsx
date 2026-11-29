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
  IconFingerprint,
  IconBolt,
  IconActivity,
  IconMeat,
  IconDna,
  IconHeart,
  IconBabyCarriage,
  IconClipboardList,
} from "@/shared/ui/icons";
import { animalsService } from "@/entities/animal/api/animal.service";
import { useToast } from "@/app/providers/ToastContext";
import { Badge } from "@/shared/ui/badge";
import { cn } from "@/shared/ui/cn";
import { getTodayColombia } from "@/shared/utils/dateUtils";

interface Sire {
  id: number;
  record: string;
  name?: string;
}

interface BatchReproductionModalProps {
  isOpen: boolean;
  onClose: () => void;
  selectedAnimalIds: number[];
  onSuccess: () => void;
}

type EventType = "Celo" | "Inseminacion" | "Diagnostico" | "Parto";

export const BatchReproductionModal: React.FC<BatchReproductionModalProps> = ({
  isOpen,
  onClose,
  selectedAnimalIds,
  onSuccess,
}) => {
  const { showToast } = useToast();
  const [eventType, setEventType] = useState<EventType>("Celo");
  const [date, setDate] = useState<string>(getTodayColombia());
  const [notes, setNotes] = useState("");
  const [sires, setSires] = useState<Sire[]>([]);
  const [selectedSireId, setSelectedSireId] = useState<number | null>(null);
  const [technique, setTechnique] = useState<
    "Natural" | "Artificial" | "Transferencia_Embrionaria"
  >("Natural");
  const [diagnosisResult, setDiagnosisResult] = useState<
    "Positivo" | "Negativo" | "Pendiente"
  >("Positivo");
  const [aliveCount, setAliveCount] = useState<number>(1);
  const [deadCount, setDeadCount] = useState<number>(0);
  const [complications, setComplications] = useState<boolean>(false);

  const [loadingSires, setLoadingSires] = useState(false);
  const [saving, setSaving] = useState(false);

  const fetchSires = useCallback(async () => {
    setLoadingSires(true);
    try {
      const resp = await animalsService.getAll({ sex: "Macho", limit: 100 });
      if (Array.isArray(resp)) {
        setSires(resp as any);
      }
    } catch {
      showToast("Error al cargar toros reproductores", "error");
    } finally {
      setLoadingSires(false);
    }
  }, [showToast]);

  useEffect(() => {
    if (isOpen) {
      setEventType("Celo");
      setDate(getTodayColombia());
      setNotes("");
      setSelectedSireId(null);
      setTechnique("Natural");
      setDiagnosisResult("Positivo");
      setAliveCount(1);
      setDeadCount(0);
      setComplications(false);
      fetchSires();
    }
  }, [isOpen, fetchSires]);

  const handleSave = async () => {
    setSaving(true);
    try {
      const payload: any = {
        animal_ids: selectedAnimalIds,
        event_type: eventType,
        event_date: date,
        notes:
          notes ||
          `Registro reproductivo masivo de ${eventType} para ${selectedAnimalIds.length} animales`,
      };

      if (eventType === "Inseminacion") {
        if (!selectedSireId) {
          showToast("Debe seleccionar un toro / padre", "warning");
          setSaving(false);
          return;
        }
        payload.sire_id = selectedSireId;
        payload.technique = technique;
      } else if (eventType === "Diagnostico") {
        payload.diagnosis_result = diagnosisResult;
      } else if (eventType === "Parto") {
        payload.alive_count = aliveCount;
        payload.dead_count = deadCount;
        payload.complications = complications;
      }

      const response = await animalsService.bulkReproduction(payload);

      if (response.success) {
        showToast(
          `Evento reproductivo '${eventType}' registrado para ${selectedAnimalIds.length} animales`,
          "success",
        );
        onSuccess();
        onClose();
      } else {
        showToast(
          response.message || "Error al registrar evento reproductivo masivo",
          "error",
        );
      }
    } catch (error: any) {
      showToast(error.message || "Error al conectar con el servidor", "error");
    } finally {
      setSaving(false);
    }
  };

  const getEventIcon = (type: EventType) => {
    switch (type) {
      case "Celo":
        return <IconHeart className="h-5 w-5" />;
      case "Inseminacion":
        return <IconDna className="h-5 w-5" />;
      case "Diagnostico":
        return <IconActivity className="h-5 w-5" />;
      case "Parto":
        return <IconBabyCarriage className="h-5 w-5" />;
    }
  };

  const eventTypes: {
    type: EventType;
    label: string;
    desc: string;
    color: string;
    border: string;
  }[] = [
    {
      type: "Celo",
      label: "Celo",
      desc: "Registro de celo detectado para control de ciclo.",
      color: "text-pink-500",
      border: "border-pink-500/30",
    },
    {
      type: "Inseminacion",
      label: "Servicio / Inseminación",
      desc: "Monta natural, inseminación artificial o transferencia embrionaria.",
      color: "text-indigo-500",
      border: "border-indigo-500/30",
    },
    {
      type: "Diagnostico",
      label: "Diagnóstico de Preñez",
      desc: "Chequeo ginecológico y resultado de preñez (Positivo/Negativo).",
      color: "text-teal-500",
      border: "border-teal-500/30",
    },
    {
      type: "Parto",
      label: "Parto",
      desc: "Registro de nacimiento de crías vivas/muertas y lactancia.",
      color: "text-emerald-500",
      border: "border-emerald-500/30",
    },
  ];

  const selectedEventInfo = eventTypes.find((e) => e.type === eventType);

  return (
    <GenericModal
      isOpen={isOpen}
      onOpenChange={(open) => !open && onClose()}
      size="6xl"
      themeColor="purple"
      icon={<IconDna className="h-4 w-4 text-white" />}
      title={
        <span className="flex flex-wrap items-center gap-2.5">
          <span>Gestión Reproductiva Masiva</span>
          <Badge className="bg-white/20 text-white font-bold text-[11px] px-2.5 py-0.5 rounded-full border border-white/20 shadow-sm">
            {selectedAnimalIds.length} Animales
          </Badge>
        </span>
      }
      subtitle="Villa Luz • Registro Colectivo de Eventos Reproductivos"
      description="Registro colectivo de eventos reproductivos para el lote seleccionado"
      headerExtra={
        <div className="hidden md:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white/10 border border-white/20 backdrop-blur-sm">
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-white opacity-75" />
            <span className="relative inline-flex rounded-full h-2 w-2 bg-white" />
          </span>
          <span className="text-[11px] font-bold text-white uppercase tracking-tight">
            Sincronización Directa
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
            Cancelar
          </Button>

          <div className="flex items-center justify-end gap-4">
            <div className="hidden lg:flex items-center gap-2.5 pr-4 border-r border-border">
              <IconActivity size="sm" className="text-primary" />
              <div className="flex flex-col text-right">
                <span className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider leading-none mb-0.5">
                  Evento
                </span>
                <span className="text-sm font-bold uppercase tracking-tight leading-none text-foreground">
                  {eventType}
                </span>
              </div>
            </div>

            <Button
              type="button"
              onClick={handleSave}
              disabled={saving}
              className="h-10 w-full sm:w-auto px-6 rounded-xl font-bold uppercase tracking-wider text-xs gap-2 transition-all active:scale-95 shadow-sm bg-primary hover:bg-primary/90 text-primary-foreground shadow-primary/20"
            >
              {saving ? (
                <IconLoader2 className="h-4 w-4 animate-spin" />
              ) : (
                <>
                  <IconBolt size="sm" />
                  <span>Confirmar Evento</span>
                </>
              )}
            </Button>
          </div>
        </div>
      }
    >
      <div className="grid grid-cols-1 lg:grid-cols-[1.15fr_1fr] gap-6 items-start">
        {/* Panel izquierdo: selección del tipo de evento */}
        <div className="space-y-4">
          <div className="flex items-center gap-2.5 pb-2 border-b border-border">
            <div className="h-2 w-2 rounded-full bg-primary" />
            <h3 className="font-bold text-xs uppercase tracking-wider text-muted-foreground">
              Seleccione el Evento a Registrar
            </h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {eventTypes.map((item) => {
              const isSelected = eventType === item.type;
              return (
                <button
                  key={item.type}
                  type="button"
                  onClick={() => setEventType(item.type)}
                  className={cn(
                    "group relative p-4 rounded-xl border transition-all duration-200 flex flex-col gap-3 text-left justify-between",
                    isSelected
                      ? "bg-primary/10 border-primary shadow-md ring-1 ring-primary/20"
                      : "bg-background border-border hover:border-primary/40 hover:shadow-sm",
                  )}
                >
                  <div className="flex items-center justify-between w-full">
                    <div
                      className={cn(
                        "h-9 w-9 rounded-lg flex items-center justify-center shrink-0 border transition-all",
                        isSelected
                          ? "bg-primary text-primary-foreground border-primary/50"
                          : "bg-muted/50 text-muted-foreground border-border/50 group-hover:text-foreground group-hover:bg-muted",
                      )}
                    >
                      {getEventIcon(item.type)}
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
                        "text-sm font-bold transition-colors",
                        isSelected ? "text-primary" : "text-foreground",
                      )}
                    >
                      {item.label}
                    </p>
                    <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                      {item.desc}
                    </p>
                  </div>

                  <div className="h-1 bg-muted rounded-full overflow-hidden w-full">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: isSelected ? "100%" : "15%" }}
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

          <AnimatePresence mode="wait">
            {selectedEventInfo && (
              <motion.div
                key={eventType}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                className={cn(
                  "rounded-xl p-4 bg-primary/5 border flex items-start gap-3 shadow-xs",
                  selectedEventInfo.border,
                )}
              >
                <div className="h-9 w-9 rounded-lg bg-background text-primary border border-border flex items-center justify-center shrink-0">
                  {getEventIcon(eventType)}
                </div>
                <div className="min-w-0 space-y-1">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                    Efecto en el inventario ganadero
                  </p>
                  <p className="text-xs leading-relaxed text-foreground">
                    Este evento actualizará el estado reproductivo y de lactancia de los{" "}
                    <strong>{selectedAnimalIds.length}</strong> animales seleccionados en la base de datos.
                  </p>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Panel derecho: parámetros del registro */}
        <div className="rounded-xl border border-border bg-muted/25 p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="h-7 w-7 rounded-lg bg-primary/10 flex items-center justify-center border border-primary/20">
                <IconFingerprint className="h-4 w-4 text-primary" />
              </div>
              <h4 className="font-bold text-xs uppercase tracking-wider text-muted-foreground">
                Animales Destinatarios
              </h4>
            </div>
            <Badge variant="secondary" className="text-xs font-bold gap-1.5">
              <IconMeat size="sm" className="text-primary" />
              {selectedAnimalIds.length} hembras aptas
            </Badge>
          </div>

          <div className="bg-background p-4 rounded-xl border border-border space-y-4 shadow-xs">
            <div className="flex items-center gap-2 pb-1 border-b border-border/60">
              <IconClipboardList className="h-4 w-4 text-primary" />
              <h4 className="font-bold text-xs uppercase tracking-wider text-muted-foreground">
                Parámetros del Registro
              </h4>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-bold uppercase text-muted-foreground tracking-wider">
                Fecha del Evento
              </Label>
              <Input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="h-10 rounded-lg bg-muted/40 border-border text-sm focus:bg-background focus:border-primary px-3 font-semibold"
              />
            </div>

            {eventType === "Inseminacion" && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label className="text-xs font-bold uppercase text-muted-foreground tracking-wider">
                    Técnica de Servicio
                  </Label>
                  <select
                    value={technique}
                    onChange={(e) =>
                      setTechnique(
                        e.target.value as
                          | "Natural"
                          | "Artificial"
                          | "Transferencia_Embrionaria",
                      )
                    }
                    className="w-full h-10 rounded-lg bg-muted/40 border border-border text-sm focus:bg-background focus:border-primary px-3 font-semibold text-foreground outline-none"
                  >
                    <option value="Natural">Monta Natural</option>
                    <option value="Artificial">Inseminación Artificial</option>
                    <option value="Transferencia_Embrionaria">
                      Transferencia de Embrión
                    </option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs font-bold uppercase text-muted-foreground tracking-wider">
                    Toro / Padre
                  </Label>
                  {loadingSires ? (
                    <div className="flex items-center gap-2 h-10 text-xs text-muted-foreground">
                      <IconLoader2 className="animate-spin h-4 w-4" />
                      Cargando toros disponibles...
                    </div>
                  ) : (
                    <select
                      value={selectedSireId || ""}
                      onChange={(e) =>
                        setSelectedSireId(Number(e.target.value) || null)
                      }
                      className="w-full h-10 rounded-lg bg-muted/40 border border-border text-sm focus:bg-background focus:border-primary px-3 font-semibold text-foreground outline-none"
                    >
                      <option value="">Seleccione un Toro...</option>
                      {sires.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.record} {s.name ? `- ${s.name}` : ""}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              </div>
            )}

            {eventType === "Diagnostico" && (
              <div className="space-y-1.5">
                <Label className="text-xs font-bold uppercase text-muted-foreground tracking-wider">
                  Resultado de Preñez
                </Label>
                <select
                  value={diagnosisResult}
                  onChange={(e) =>
                    setDiagnosisResult(
                      e.target.value as "Positivo" | "Negativo" | "Pendiente",
                    )
                  }
                  className="w-full h-10 rounded-lg bg-muted/40 border border-border text-sm focus:bg-background focus:border-primary px-3 font-semibold text-foreground outline-none"
                >
                  <option value="Positivo">Positivo (Preñada)</option>
                  <option value="Negativo">Negativo (Vacía)</option>
                  <option value="Pendiente">Pendiente (Rechequeo)</option>
                </select>
              </div>
            )}

            {eventType === "Parto" && (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label className="text-xs font-bold uppercase text-muted-foreground tracking-wider">
                      Crías Vivas
                    </Label>
                    <Input
                      type="number"
                      min="0"
                      value={aliveCount}
                      onChange={(e) =>
                        setAliveCount(Math.max(0, parseInt(e.target.value) || 0))
                      }
                      className="h-10 rounded-lg bg-muted/40 border-border text-sm focus:bg-background focus:border-primary px-3 font-semibold text-center"
                    />
                    <SuggestionChips
                      suggestions={[1, 2, 0]}
                      value={aliveCount}
                      onSelect={(v) => setAliveCount(Number(v))}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label className="text-xs font-bold uppercase text-muted-foreground tracking-wider">
                      Crías Muertas
                    </Label>
                    <Input
                      type="number"
                      min="0"
                      value={deadCount}
                      onChange={(e) =>
                        setDeadCount(Math.max(0, parseInt(e.target.value) || 0))
                      }
                      className="h-10 rounded-lg bg-muted/40 border-border text-sm focus:bg-background focus:border-primary px-3 font-semibold text-center"
                    />
                    <SuggestionChips
                      suggestions={[0, 1]}
                      value={deadCount}
                      onSelect={(v) => setDeadCount(Number(v))}
                    />
                  </div>
                </div>

                <div className="flex items-center gap-2.5 pt-1">
                  <input
                    type="checkbox"
                    id="complications-checkbox"
                    checked={complications}
                    onChange={(e) => setComplications(e.target.checked)}
                    className="h-4 w-4 rounded border-border bg-muted/40 text-primary focus:ring-primary"
                  />
                  <label
                    htmlFor="complications-checkbox"
                    className="text-xs font-semibold uppercase text-muted-foreground tracking-wide cursor-pointer select-none"
                  >
                    Hubo Complicaciones
                  </label>
                </div>
              </div>
            )}

            <div className="space-y-1.5">
              <Label className="text-xs font-bold uppercase text-muted-foreground tracking-wider">
                Notas y Observaciones
              </Label>
              <Textarea
                placeholder="Ej. Sin novedad, condición corporal 3.5..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="min-h-[76px] rounded-lg bg-muted/40 border-border p-3 text-sm resize-none focus:bg-background focus:border-primary transition-all"
              />
              <SuggestionChips
                suggestions={[
                  "Lote sincronizado con dispositivo intravaginal",
                  "Inseminación a tiempo fijo (IATF) completada",
                  "Diagnóstico de preñez por ecografía",
                  "Crías nacidas vigorosas en pradera de maternidad",
                  "Secado de vacas al séptimo mes de gestación",
                ]}
                value={notes}
                onSelect={(v) => setNotes(String(v))}
              />
            </div>
          </div>
        </div>
      </div>
    </GenericModal>
  );
};
