import { useCallback, useEffect, useMemo, useState } from 'react';
import { alertService } from '@/entities/alert/api/alert.service';
import { OfflineChatService } from '@/shared/api/offline/OfflineChatService';
import { offlineQueue } from '@/shared/api/offline/offlineQueue';
import { mapAlertToActionId, mapOpToActionId } from './badgeHelpers';

interface UseQuickActionsBadgesParams {
  userId: string | number;
  onToggleQuickActions: () => void;
}

export function useQuickActionsBadges({
  userId,
  onToggleQuickActions,
}: UseQuickActionsBadgesParams) {
  const [badgesMap, setBadgesMap] = useState<Record<string, number>>({});

  const refreshBadges = useCallback(async () => {
    // Ahorro de batería y datos móviles cuando la pestaña está oculta
    if (typeof document !== 'undefined' && document.hidden) {
      return;
    }
    const nextMap: Record<string, number> = {};

    try {
      const numericUserId = Number(userId);
      if (Number.isFinite(numericUserId) && numericUserId > 0) {
        const chatUnread = await OfflineChatService.getUnreadCount(numericUserId);
        if (chatUnread > 0) nextMap.chat = chatUnread;
      }
    } catch {
      /* noop */
    }

    try {
      const pendingOps = await offlineQueue.getPendingOperations();
      for (const op of pendingOps) {
        const actionId = mapOpToActionId(op);
        if (actionId) nextMap[actionId] = (nextMap[actionId] || 0) + 1;
      }
    } catch {
      /* noop */
    }

    try {
      const page = await alertService.getAlertsPage({ is_read: false, limit: 200 });
      for (const alert of page.items) {
        const actionId = mapAlertToActionId(alert);
        nextMap[actionId] = (nextMap[actionId] || 0) + 1;
      }
      const unclassified = page.total - page.items.length;
      if (unclassified > 0) {
        nextMap.tasks = (nextMap.tasks || 0) + unclassified;
      }
    } catch {
      /* noop */
    }

    setBadgesMap(nextMap);
  }, [userId]);

  useEffect(() => {
    void refreshBadges();

    const handleChatUnread = (event: Event) => {
      const detail = (event as CustomEvent).detail;
      if (typeof detail?.unreadCount === 'number') {
        setBadgesMap((prev) => ({ ...prev, chat: detail.unreadCount }));
      }
    };

    const handleVisibilityChange = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
        void refreshBadges();
      }
    };

    const refreshListener = () => {
      void refreshBadges();
    };

    window.addEventListener('chat-unread-count-updated', handleChatUnread as EventListener);
    window.addEventListener('offline-queue-synced', refreshListener);
    window.addEventListener('alerts-updated', refreshListener);
    window.addEventListener('alert-marked-read', refreshListener);
    window.addEventListener('online', refreshListener);
    window.addEventListener('offline', refreshListener);
    window.addEventListener('toggle-quick-actions', onToggleQuickActions);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    const interval = setInterval(refreshListener, 15000);

    return () => {
      window.removeEventListener('chat-unread-count-updated', handleChatUnread as EventListener);
      window.removeEventListener('offline-queue-synced', refreshListener);
      window.removeEventListener('alerts-updated', refreshListener);
      window.removeEventListener('alert-marked-read', refreshListener);
      window.removeEventListener('online', refreshListener);
      window.removeEventListener('offline', refreshListener);
      window.removeEventListener('toggle-quick-actions', onToggleQuickActions);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      clearInterval(interval);
    };
  }, [refreshBadges, onToggleQuickActions]);

  const totalBadgeCount = useMemo(
    () => Object.values(badgesMap).reduce((acc, count) => acc + (count || 0), 0),
    [badgesMap],
  );

  useEffect(() => {
    window.dispatchEvent(
      new CustomEvent('quick-actions-badge-updated', {
        detail: { count: totalBadgeCount },
      }),
    );
  }, [totalBadgeCount]);

  return { badgesMap, totalBadgeCount };
}
