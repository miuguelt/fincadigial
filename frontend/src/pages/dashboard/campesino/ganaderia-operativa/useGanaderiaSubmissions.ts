import { useState } from 'react';
import { animalDiseasesService } from '@/entities/animal-disease/api/animalDiseases.service';
import { animalFieldsService } from '@/entities/animal-field/api/animalFields.service';
import { treatmentsService } from '@/entities/treatment/api/treatments.service';
import api from '@/shared/api/client';
import { offlineQueue } from '@/shared/api/offline/offlineQueue';
import { wasQueuedOffline } from '@/shared/api/offlineResult';
import type { FinanceFormData } from '@/widgets/registro-operativo/types';
import { getServerErrorMessage } from './helpers';
import {
  createInitialDiseaseForm,
  createInitialFinanceForm,
  createInitialMilkForm,
  createInitialTransferForm,
  createInitialTreatmentForm,
  type ShowToastFn,
} from './types';

interface UseGanaderiaSubmissionsParams {
  userId?: number;
  isOnline: boolean;
  showToast: ShowToastFn;
  closeModal: () => void;
  reloadHistory: () => Promise<void>;
}

export function useGanaderiaSubmissions({
  userId,
  isOnline,
  showToast,
  closeModal,
  reloadHistory,
}: UseGanaderiaSubmissionsParams) {
  const [savingForm, setSavingForm] = useState(false);
  const [milkForm, setMilkForm] = useState(createInitialMilkForm);
  const [transferForm, setTransferForm] = useState(createInitialTransferForm);
  const [diseaseForm, setDiseaseForm] = useState(createInitialDiseaseForm);
  const [treatmentForm, setTreatmentForm] = useState(createInitialTreatmentForm);
  const [financeForm, setFinanceForm] = useState<FinanceFormData>(
    createInitialFinanceForm,
  );

  const handleMilkingSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!milkForm.animalId) {
      showToast('Selecciona el animal', 'error');
      return;
    }
    if (!milkForm.liters || Number(milkForm.liters) <= 0) {
      showToast('Ingresa los litros correctamente (mayor a 0)', 'error');
      return;
    }

    setSavingForm(true);
    const sessionMapped =
      milkForm.session === 'Mañana'
        ? 'AM'
        : milkForm.session === 'Tarde'
          ? 'PM'
          : 'Extra';
    const payload = {
      animal_id: Number(milkForm.animalId),
      date: milkForm.date,
      liters: Number(milkForm.liters),
      milking_session: sessionMapped,
      notes: milkForm.notes || undefined,
    };

    try {
      let pending = !isOnline;
      if (!isOnline) {
        await offlineQueue.enqueue('POST', 'milk-production', payload);
      } else {
        pending = wasQueuedOffline(await api.post('/milk-production', payload));
      }
      showToast(
        pending
          ? 'Registro guardado sin señal. Se sincronizará pronto.'
          : 'Producción de leche registrada correctamente.',
        'success',
      );
      closeModal();
      reloadHistory();
      setMilkForm(createInitialMilkForm());
    } catch (err) {
      showToast(
        getServerErrorMessage(
          err,
          'Error al registrar ordeño. Intenta de nuevo.',
        ),
        'error',
      );
    } finally {
      setSavingForm(false);
    }
  };

  const handleTransferSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!transferForm.animalId || !transferForm.fieldId) {
      showToast('Selecciona el animal y el potrero de destino', 'error');
      return;
    }

    setSavingForm(true);
    const payload = {
      animal_id: Number(transferForm.animalId),
      field_id: Number(transferForm.fieldId),
      assignment_date: transferForm.date,
    };

    try {
      if (!isOnline) {
        await offlineQueue.enqueue('POST', 'animal-fields', payload);
        showToast(
          'Traslado guardado sin señal. Se sincronizará pronto.',
          'success',
        );
      } else {
        await animalFieldsService.createAnimalField(payload);
        showToast('Traslado registrado exitosamente', 'success');
      }
      closeModal();
      reloadHistory();
      setTransferForm(createInitialTransferForm());
    } catch (err) {
      showToast(
        getServerErrorMessage(err, 'Error al registrar traslado'),
        'error',
      );
    } finally {
      setSavingForm(false);
    }
  };

  const handleDiseaseSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!diseaseForm.animalId || !diseaseForm.diseaseId) {
      showToast('Selecciona el animal y el diagnóstico', 'error');
      return;
    }

    setSavingForm(true);
    const payload = {
      animal_id: Number(diseaseForm.animalId),
      disease_id: Number(diseaseForm.diseaseId),
      diagnosis_date: diseaseForm.date,
      status: diseaseForm.status,
      notes: diseaseForm.notes || undefined,
      ...(userId ? { instructor_id: userId } : {}),
    };

    try {
      if (!isOnline) {
        await offlineQueue.enqueue('POST', 'animal-diseases', payload);
        showToast(
          'Caso clínico guardado sin señal. Se sincronizará pronto.',
          'success',
        );
      } else {
        await animalDiseasesService.createAnimalDisease(payload as any);
        showToast('Diagnóstico registrado exitosamente', 'success');
      }
      closeModal();
      reloadHistory();
      setDiseaseForm(createInitialDiseaseForm());
    } catch (err) {
      showToast(
        getServerErrorMessage(err, 'Error al reportar enfermedad'),
        'error',
      );
    } finally {
      setSavingForm(false);
    }
  };

  const handleTreatmentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !treatmentForm.animalId ||
      !treatmentForm.medicationId ||
      !treatmentForm.dose
    ) {
      showToast('Completa todos los campos obligatorios', 'error');
      return;
    }

    setSavingForm(true);
    const payload = {
      animal_id: Number(treatmentForm.animalId),
      medication_id: Number(treatmentForm.medicationId),
      dosis: treatmentForm.dose,
      treatment_date: treatmentForm.date,
      description: treatmentForm.description,
      diagnosis: treatmentForm.description || 'Tratamiento rápido',
    };

    try {
      if (!isOnline) {
        await offlineQueue.enqueue('POST', 'treatments', payload);
        showToast(
          'Tratamiento guardado sin señal. Se sincronizará pronto.',
          'success',
        );
      } else {
        await treatmentsService.createTreatment(payload);
        showToast('Tratamiento registrado exitosamente', 'success');
      }
      closeModal();
      reloadHistory();
      setTreatmentForm(createInitialTreatmentForm());
    } catch (err) {
      showToast(
        getServerErrorMessage(err, 'Error al aplicar tratamiento'),
        'error',
      );
    } finally {
      setSavingForm(false);
    }
  };

  const handleFinanceSubmit = async (): Promise<boolean> => {
    if (
      !financeForm.amount ||
      Number(financeForm.amount) <= 0 ||
      !financeForm.category
    ) {
      showToast('Ingresa un monto mayor a cero y elige una categoría', 'error');
      return false;
    }

    setSavingForm(true);
    const payload: any = {
      transaction_type: financeForm.transaction_type,
      category: financeForm.category,
      amount: Number(financeForm.amount),
      date: financeForm.date,
      description: financeForm.description,
    };
    if (financeForm.animalId) {
      payload.animal_id = Number(financeForm.animalId);
    }

    try {
      let pending = !isOnline;
      if (!isOnline) {
        await offlineQueue.enqueue('POST', 'financial/transactions', payload);
      } else {
        pending = wasQueuedOffline(
          await api.post('/financial/transactions', payload),
        );
      }
      showToast(
        pending
          ? 'Transacción guardada sin señal. Se sincronizará pronto.'
          : 'Transacción registrada exitosamente',
        'success',
      );
      closeModal();
      reloadHistory();
      return true;
    } catch (err) {
      showToast(
        getServerErrorMessage(err, 'Error al registrar transacción'),
        'error',
      );
      return false;
    } finally {
      setSavingForm(false);
    }
  };

  return {
    savingForm,
    milkForm,
    setMilkForm,
    handleMilkingSubmit,
    transferForm,
    setTransferForm,
    handleTransferSubmit,
    diseaseForm,
    setDiseaseForm,
    handleDiseaseSubmit,
    treatmentForm,
    setTreatmentForm,
    handleTreatmentSubmit,
    financeForm,
    setFinanceForm,
    handleFinanceSubmit,
  };
}
