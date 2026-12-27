import type { Alert } from '@/entities/alert/api/alert.service';
import type { QueuedOperation } from '@/shared/api/offline/offlineQueue';
import type { QuickAction } from './types';

function normalizeText(value?: string | null): string {
  return (value || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

export function mapOpToActionId(op: QueuedOperation): string | null {
  const url = (op.url || '').toLowerCase();
  const entity = (op.entityType || '').toLowerCase();

  if (url.includes('milk') || entity.includes('milk')) return 'milk';
  if (url.includes('control') || url.includes('corral') || entity.includes('control')) return 'weight';
  if (url.includes('disease') || entity.includes('disease')) return 'health';
  if (url.includes('transfer') || url.includes('animal-fields') || entity.includes('field')) return 'transfer';
  if (url.includes('treatment') || entity.includes('treatment')) return 'treatment';
  if (url.includes('vaccine') || entity.includes('vaccine')) return 'vaccine';
  if (url.includes('birth') || entity.includes('birth')) return 'births';
  if (url.includes('water') || entity.includes('water')) return 'water';
  if (url.includes('animal') || entity.includes('animal')) return 'new_animal';
  return null;
}

export function mapAlertToActionId(alert: Alert): string {
  const alertType = normalizeText(alert.alert_type);
  const message = normalizeText(`${alert.message || ''} ${alert.recommendation || ''}`);

  if (alertType.includes('produccion') || alertType.includes('leche') || message.includes('leche') || message.includes('orden')) return 'milk';
  if (alertType.includes('crecimiento') || alertType.includes('peso') || message.includes('peso') || message.includes('pesaje') || message.includes('corporal')) return 'weight';
  if (alertType.includes('salud') || alertType.includes('sanidad') || message.includes('salud') || message.includes('enfermedad') || message.includes('sintoma') || message.includes('mastitis') || message.includes('fiebre')) return 'health';
  if (alertType.includes('vacuna') || message.includes('vacuna') || message.includes('inmuniz') || message.includes('aftosa') || message.includes('brucelosis')) return 'vaccine';
  if (alertType.includes('tratamiento') || message.includes('tratamiento') || message.includes('medicamento') || message.includes('dosis') || message.includes('farmaco')) return 'treatment';
  if (alertType.includes('reproduccion') || message.includes('reproduccion') || message.includes('celo') || message.includes('servicio') || message.includes('inseminac') || message.includes('prenada')) {
    return message.includes('parto') || message.includes('nacimiento') ? 'births' : 'reproduction';
  }
  if (alertType.includes('parto') || message.includes('parto') || message.includes('nacimiento') || message.includes('cria')) return 'births';
  if (alertType.includes('potrero') || alertType.includes('traslado') || message.includes('potrero') || message.includes('traslado') || message.includes('rotacion') || alert.field_id) return 'transfer';
  if (message.includes('agua') || message.includes('hidrat')) return 'water';
  if (message.includes('genet') || message.includes('cruce')) return 'genetics';
  if (message.includes('report') || message.includes('predic')) return 'reports';
  return 'tasks';
}

export const formatQuickCount = (count: number): string =>
  count > 99 ? '99+' : String(count);

export const notificationLabel = (actionId: string, count: number): string => {
  if (actionId === 'chat') return count === 1 ? 'nuevo' : 'nuevos';
  return count === 1 ? 'pendiente' : 'pendientes';
};

export function groupActionsByCategory(
  items: QuickAction[],
): Record<string, QuickAction[]> {
  return items.reduce((acc, item) => {
    const category = item.category || 'registro';
    if (!acc[category]) acc[category] = [];
    acc[category].push(item);
    return acc;
  }, {} as Record<string, QuickAction[]>);
}
