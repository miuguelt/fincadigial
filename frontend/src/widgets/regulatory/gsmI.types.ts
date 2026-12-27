export type MovementDestinationType =
  | 'slaughterhouse'
  | 'auction'
  | 'other_farm'
  | 'fair';

export interface GSMIDestinationValues {
  name: string;
  municipality: string;
  dane: string;
  receiverName: string;
  receiverId: string;
  truckPlate: string;
  driverName: string;
  driverId: string;
  movementDate: string;
  bonoVentaNumero: string;
}

export interface GSMIAnimalCategory {
  count: number;
  weightSum: number;
  animals: any[];
}

export type GSMIAnimalCategories = Record<string, GSMIAnimalCategory>;

export type AnimalIdentityTone = 'verified' | 'unverified' | 'missing';

export interface AnimalIdentityMeta {
  code: string | null;
  status: string | null;
  label: 'Verificado oficialmente' | 'Sin verificar por el ICA' | 'Sin DIN';
  tone: AnimalIdentityTone;
}

export interface GSMIDraftSaveResult {
  savedCount: number;
  savedIds: number[];
  failures: Array<{ label: string; reason: string }>;
}
