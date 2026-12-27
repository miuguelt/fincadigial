import { useEffect, useMemo, useState } from "react";
import { useAnimalDiseases } from "@/entities/animal-disease/model/useAnimalDiseases";
import { useAnimalFields } from "@/entities/animal-field/model/useAnimalFields";
import { useControls } from "@/entities/control/model/useControl";
import { useTreatment } from "@/entities/treatment/model/useTreatment";
import { safeArray } from "@/shared/utils/apiHelpers";
import {
  buildControlRows,
  buildDiseaseRows,
  buildFieldRows,
  buildTimelineEvents,
  buildTreatmentRows,
} from "./builders";
import { belongsToAnimal, getAnimalAge, isActiveStatus } from "./helpers";
import type { AnimalHistorySubject, RemoteHistoryData } from "./types";

interface UseAnimalHistoryParams {
  animal: AnimalHistorySubject;
  refreshTrigger?: number;
}

export function useAnimalHistory({
  animal,
  refreshTrigger,
}: UseAnimalHistoryParams) {
  const { data: animalDiseases, refetch: refetchDiseases } =
    useAnimalDiseases();
  const { data: animalFields, fetchAnimalFields: refetchFields } =
    useAnimalFields();
  const { data: treatments, refetch: refetchTreatments } = useTreatment();
  const { data: controls, refetch: refetchControls } = useControls();

  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [remoteHistory, setRemoteHistory] = useState<RemoteHistoryData | null>(
    null,
  );

  // Refrescar todos los datos al montar el modal
  useEffect(() => {
    const refreshAllData = async () => {
      try {
        await Promise.all([
          refetchDiseases?.(),
          refetchFields?.(),
          refetchTreatments?.(),
          refetchControls?.(),
        ]);
      } catch (err) {
        console.error("Error refreshing history data:", err);
      }
    };
    refreshAllData();
  }, [refetchDiseases, refetchFields, refetchTreatments, refetchControls]);

  // Refrescar colecciones locales cuando cambia refreshTrigger
  useEffect(() => {
    if (refreshTrigger !== undefined && refreshTrigger > 0) {
      refetchDiseases?.();
      refetchFields?.();
      refetchTreatments?.();
      refetchControls?.();
    }
  }, [
    refreshTrigger,
    refetchDiseases,
    refetchFields,
    refetchTreatments,
    refetchControls,
  ]);

  // Cargar historial médico consolidado desde analytics
  useEffect(() => {
    let active = true;
    const load = async () => {
      setHistoryLoading(true);
      setHistoryError(null);
      try {
        const { analyticsService } = await import(
          "@/features/reporting/api/analytics.service"
        );
        const data = await analyticsService
          .getAnimalMedicalHistory(animal.idAnimal)
          .catch(() => null);
        if (active) setRemoteHistory(data);
      } catch (err: any) {
        if (active) {
          setHistoryError(
            err?.message || "No se pudo cargar el historial remoto",
          );
        }
      } finally {
        if (active) setHistoryLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [animal.idAnimal, refreshTrigger]);

  const animalDiseasesData = useMemo(
    () =>
      safeArray(animalDiseases).filter((item) =>
        belongsToAnimal(item, animal.idAnimal),
      ),
    [animalDiseases, animal.idAnimal],
  );
  const animalFieldsData = useMemo(
    () =>
      safeArray(animalFields).filter((item) =>
        belongsToAnimal(item, animal.idAnimal),
      ),
    [animalFields, animal.idAnimal],
  );
  const animalTreatmentsData = useMemo(
    () =>
      safeArray(treatments).filter((item) =>
        belongsToAnimal(item, animal.idAnimal),
      ),
    [treatments, animal.idAnimal],
  );
  const animalControlsData = useMemo(
    () =>
      safeArray(controls).filter((item) =>
        belongsToAnimal(item, animal.idAnimal),
      ),
    [controls, animal.idAnimal],
  );

  const timelineEvents = useMemo(
    () =>
      buildTimelineEvents({
        diseases: animalDiseasesData,
        treatments: animalTreatmentsData,
        controls: animalControlsData,
        fields: animalFieldsData,
        remoteHistory,
      }),
    [
      animalDiseasesData,
      animalTreatmentsData,
      animalControlsData,
      animalFieldsData,
      remoteHistory,
    ],
  );

  const treatmentRows = useMemo(
    () => buildTreatmentRows(animalTreatmentsData, remoteHistory),
    [animalTreatmentsData, remoteHistory],
  );
  const fieldRows = useMemo(
    () => buildFieldRows(animalFieldsData),
    [animalFieldsData],
  );
  const diseaseRows = useMemo(
    () => buildDiseaseRows(animalDiseasesData, remoteHistory),
    [animalDiseasesData, remoteHistory],
  );
  const controlRows = useMemo(
    () => buildControlRows(animalControlsData, remoteHistory),
    [animalControlsData, remoteHistory],
  );

  const reproductiveEvents = useMemo(
    () =>
      (remoteHistory?.timeline ?? []).filter(
        (event) => event.type === "reproductive",
      ),
    [remoteHistory],
  );

  const currentField = fieldRows.find(
    (row) => row.status === "Asignado" || row.is_active,
  );
  const activeDiseases = diseaseRows.filter((row) =>
    isActiveStatus(row.status),
  );
  const lastControl = controlRows[0];
  const animalAge = getAnimalAge(animal.birth_date);

  return {
    historyLoading,
    historyError,
    timelineEvents,
    treatmentRows,
    fieldRows,
    diseaseRows,
    controlRows,
    reproductiveEvents,
    currentField,
    activeDiseases,
    lastControl,
    animalAge,
  };
}
