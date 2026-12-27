import { useCallback, useEffect, useRef, useState } from 'react';
import type { ChatContact } from '@/entities/user/api/chat.service';
import { OfflineChatService } from '@/shared/api/offline/OfflineChatService';

interface UseChatLocationParams {
  user: { id?: number | string; fullname?: string } | null | undefined;
  selectedContact: ChatContact | null;
  showToast: (message: string, type?: 'success' | 'error' | 'info' | 'warning') => void;
}

export function useChatLocation({ user, selectedContact, showToast }: UseChatLocationParams) {
  const [isLiveTracking, setIsLiveTracking] = useState(false);
  const [isGettingLocation, setIsGettingLocation] = useState(false);
  const [showLocationOptions, setShowLocationOptions] = useState(false);
  const liveWatchIdRef = useRef<number | null>(null);
  const lastLocationSentTimeRef = useRef<number>(0);

  const handleStopLiveLocation = useCallback(() => {
    if (
      liveWatchIdRef.current !== null &&
      typeof navigator !== 'undefined' &&
      navigator.geolocation
    ) {
      navigator.geolocation.clearWatch(liveWatchIdRef.current);
      liveWatchIdRef.current = null;
    }
    setIsLiveTracking(false);
    showToast('Transmisión de ubicación en vivo detenida.', 'info');
  }, [showToast]);

  const handleSendCurrentLocation = useCallback(async () => {
    if (!('geolocation' in navigator)) {
      showToast('Tu dispositivo no soporta geolocalización GPS.', 'error');
      setShowLocationOptions(false);
      return;
    }
    if (!selectedContact) return;

    const senderId = Number(user?.id);
    if (!Number.isFinite(senderId)) {
      showToast('Sesión no válida.', 'error');
      return;
    }

    setIsGettingLocation(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const { latitude: lat, longitude: lng, accuracy } = pos.coords;
          const mapUrl = `https://www.google.com/maps?q=${lat},${lng}`;
          await OfflineChatService.send(
            senderId,
            String(user?.fullname || 'Usuario'),
            selectedContact.id,
            `📍 Ubicación GPS: ${lat.toFixed(5)}, ${lng.toFixed(5)}`,
            {
              url: mapUrl,
              type: 'location',
              name: `Ubicación GPS (±${Math.round(accuracy)}m)`,
              latitude: lat,
              longitude: lng,
              accuracy,
            }
          );
          showToast('Ubicación enviada correctamente.', 'success');
        } catch (err) {
          console.error('Error enviando ubicación:', err);
          showToast('Error al enviar ubicación.', 'error');
        } finally {
          setIsGettingLocation(false);
          setShowLocationOptions(false);
        }
      },
      (err) => {
        setIsGettingLocation(false);
        setShowLocationOptions(false);
        console.error('Error de geolocalización:', err);
        showToast('No fue posible obtener la señal GPS del teléfono.', 'error');
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 10000 }
    );
  }, [selectedContact, user, showToast]);

  const handleToggleLiveLocation = useCallback(() => {
    if (isLiveTracking) {
      handleStopLiveLocation();
      setShowLocationOptions(false);
      return;
    }
    if (!('geolocation' in navigator)) {
      showToast('Tu dispositivo no soporta geolocalización GPS.', 'error');
      setShowLocationOptions(false);
      return;
    }
    if (!selectedContact) return;

    const senderId = Number(user?.id);
    if (!Number.isFinite(senderId)) {
      showToast('Sesión no válida.', 'error');
      return;
    }

    setShowLocationOptions(false);
    setIsLiveTracking(true);
    showToast('Compartiendo ubicación en tiempo real...', 'info');

    const targetContactId = selectedContact.id;
    lastLocationSentTimeRef.current = 0;

    liveWatchIdRef.current = navigator.geolocation.watchPosition(
      async (pos) => {
        const now = Date.now();
        if (now - lastLocationSentTimeRef.current < 15000) return;
        lastLocationSentTimeRef.current = now;

        const { latitude: lat, longitude: lng, accuracy } = pos.coords;
        const mapUrl = `https://www.google.com/maps?q=${lat},${lng}`;
        try {
          await OfflineChatService.send(
            senderId,
            String(user?.fullname || 'Usuario'),
            targetContactId,
            `📡 Ubicación en vivo: ${lat.toFixed(5)}, ${lng.toFixed(5)}`,
            {
              url: mapUrl,
              type: 'live_location',
              name: `Ubicación en tiempo real (±${Math.round(accuracy)}m)`,
              latitude: lat,
              longitude: lng,
              accuracy,
            }
          );
        } catch (sendErr) {
          console.error('Error enviando punto en vivo:', sendErr);
        }
      },
      (err) => {
        console.error('Error en watchPosition GPS:', err);
        handleStopLiveLocation();
        showToast('Se interrumpió el rastreo GPS en vivo.', 'warning');
      },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 }
    );
  }, [isLiveTracking, handleStopLiveLocation, selectedContact, user, showToast]);

  useEffect(() => {
    return () => {
      if (
        liveWatchIdRef.current !== null &&
        typeof navigator !== 'undefined' &&
        navigator.geolocation
      ) {
        navigator.geolocation.clearWatch(liveWatchIdRef.current);
        liveWatchIdRef.current = null;
      }
    };
  }, [selectedContact?.id]);

  return {
    isLiveTracking,
    isGettingLocation,
    showLocationOptions,
    setShowLocationOptions,
    handleStopLiveLocation,
    handleSendCurrentLocation,
    handleToggleLiveLocation,
  };
}
