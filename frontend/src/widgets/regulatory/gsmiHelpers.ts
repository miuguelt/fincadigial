import type { AnimalMovementInput } from '@/entities/animal/api/animalMovements.service';
import type {
  AnimalIdentityMeta,
  GSMIDestinationValues,
  MovementDestinationType,
} from './gsmI.types';

export const DESTINATION_LABELS: Record<MovementDestinationType, string> = {
  slaughterhouse: 'Planta de Beneficio / Frigorífico',
  auction: 'Subasta Ganadera',
  other_farm: 'Otro Predio (Ceba / Cría)',
  fair: 'Feria / Exposición',
};

export function buildEmptyDestinationValues(
  movementDate: string,
): GSMIDestinationValues {
  return {
    name: '',
    municipality: '',
    dane: '',
    receiverName: '',
    receiverId: '',
    truckPlate: '',
    driverName: '',
    driverId: '',
    movementDate,
    bonoVentaNumero: '',
  };
}

export function getAnimalOfficialCode(animal: any): string | null {
  const candidates = [
    animal?.arete_sinigan,
    animal?.official_code,
    animal?.sinigan_registration?.arete_sinigan,
    animal?.identity?.official_code,
  ];
  for (const value of candidates) {
    if (typeof value === 'string' && value.trim().length > 0) {
      return value.trim();
    }
  }
  return null;
}

export function getAnimalIdentityMeta(animal: any): AnimalIdentityMeta {
  const code = getAnimalOfficialCode(animal);
  const rawStatus =
    animal?.official_identity_status ??
    animal?.identity?.status ??
    animal?.identity_status ??
    null;
  const status =
    typeof rawStatus === 'string' && rawStatus.trim().length > 0
      ? rawStatus.trim().toUpperCase()
      : null;

  if (!code) {
    return {
      code: null,
      status,
      label: 'Sin DIN',
      tone: 'missing',
    };
  }

  if (status === 'VERIFIED') {
    return {
      code,
      status,
      label: 'Verificado oficialmente',
      tone: 'verified',
    };
  }

  return {
    code,
    status,
    label: 'Sin verificar por el ICA',
    tone: 'unverified',
  };
}

export function validateDestinationDraft(
  values: GSMIDestinationValues,
): string | null {
  const trimmedRspp = values.dane.trim();
  if (trimmedRspp && !/^\d{12}$/.test(trimmedRspp)) {
    return 'El código RSPP del predio destino debe contener exactamente 12 dígitos numéricos o dejarse vacío en el borrador.';
  }
  if (!values.movementDate.trim()) {
    return 'Selecciona la fecha prevista de movilización antes de guardar el borrador.';
  }
  return null;
}

export function buildDraftMovementPayload(
  animal: any,
  destinationType: MovementDestinationType,
  values: GSMIDestinationValues,
): AnimalMovementInput {
  const officialCode = getAnimalOfficialCode(animal);
  const noteParts = [
    `Borrador GSMI (${DESTINATION_LABELS[destinationType]})`,
    values.municipality.trim()
      ? `Municipio destino: ${values.municipality.trim()}`
      : null,
    'Pendiente de radicar número oficial en SINIGAN V6.',
  ].filter(Boolean);

  const payload: AnimalMovementInput = {
    animal_id: Number(animal.id),
    tipo_movimiento: 'Venta_Traslado_Externo',
    movement_status: 'BORRADOR',
    fecha_movimiento: values.movementDate.trim(),
    notes: noteParts.join(' · '),
  };

  if (values.name.trim()) payload.finca_destino_externa = values.name.trim();
  if (values.dane.trim()) payload.rpp_destino_externo = values.dane.trim();
  if (values.receiverName.trim()) payload.comprador = values.receiverName.trim();
  if (values.receiverId.trim()) payload.comprador_nit = values.receiverId.trim();
  if (officialCode) payload.arete_sinigan = officialCode;
  if (values.truckPlate.trim()) {
    payload.placa_vehiculo = values.truckPlate.trim().toUpperCase();
  }
  if (values.driverName.trim()) {
    payload.nombre_conductor = values.driverName.trim();
  }
  if (values.driverId.trim()) {
    payload.cedula_conductor = values.driverId.trim();
  }
  if (values.bonoVentaNumero.trim()) {
    payload.bono_venta_numero = values.bonoVentaNumero.trim();
  }

  return payload;
}

export function extractErrorMessage(error: unknown): string {
  const err = error as any;
  const responseMsg =
    err?.response?.data?.message ||
    err?.response?.data?.error ||
    err?.details?.message;
  if (typeof responseMsg === 'string' && responseMsg.trim()) {
    return responseMsg.trim();
  }
  if (err instanceof Error && err.message.trim()) {
    return err.message.trim();
  }
  return 'No se pudo completar la operación.';
}
