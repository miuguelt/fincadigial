import type React from "react";
import type { useNavigate } from "react-router-dom";
import type { UserWithProfile } from "../types";
import { getChatAvailability } from "../utils/user.utils";
import { UserFincaGallery } from "./UserFincaGallery";
import { UserContactTab } from "./user-detail-panel/UserContactTab";
import { UserDetailHero } from "./user-detail-panel/UserDetailHero";
import { UserDetailTabsBar } from "./user-detail-panel/UserDetailTabsBar";
import { UserHistoryTab } from "./user-detail-panel/UserHistoryTab";
import { UserPerformanceTab } from "./user-detail-panel/UserPerformanceTab";
import { useUserDetailPanel } from "./useUserDetailPanel";

interface UserDetailPanelProps {
  item: UserWithProfile;
  currentUser: any;
  navigate: ReturnType<typeof useNavigate>;
  onClose?: () => void;
  /** Abre el visor de imágenes a pantalla completa (avatar o foto de finca). */
  onPreviewImage?: (url: string, title: string) => void;
  /** Abre el chat rápido; si no se pasa, se navega a /chat. */
  onStartChat?: (user: UserWithProfile) => void;
  /** Contactos válidos según `/chat/contacts`; null mientras carga. */
  chatContactIds?: Set<number> | null;
  /** Fincas donde el usuario autenticado puede administrar fotos. */
  manageableFincaIds?: Set<number>;
  /** Notifica la nueva URL de avatar para refrescar la lista. */
  onAvatarUpdated?: (userId: number, avatarUrl: string | null) => void;
}

export const UserDetailPanel: React.FC<UserDetailPanelProps> = ({
  item,
  currentUser,
  navigate,
  onClose,
  onPreviewImage,
  onStartChat,
  chatContactIds,
  manageableFincaIds,
  onAvatarUpdated,
}) => {
  const {
    loadingActivities,
    totalActivities,
    hasMore,
    loadingStats,
    hasRecentStats,
    recentEventsCount,
    distinctAnimalsCount,
    activeDaysCount,
    recentStatsDays,
    activeTab,
    setActiveTab,
    historyFilter,
    setHistoryFilter,
    fincas,
    accountAgeDays,
    fincaAgeDays,
    access,
    isActive,
    distributionData,
    trendData,
    filteredActivitiesForTimeline,
    handleLoadMore,
  } = useUserDetailPanel(item);

  const chat = getChatAvailability(item, currentUser, chatContactIds);
  const primaryFinca = fincas.find((finca) => finca.is_primary) || fincas[0];
  const activeFincasCount = fincas.filter(
    (finca) => finca.is_active !== false,
  ).length;

  return (
    <div className="p-2 space-y-6 max-w-full overflow-hidden flex flex-col h-full min-h-0">
      <UserDetailHero
        item={item}
        isActive={isActive}
        access={access}
        primaryFinca={primaryFinca}
        chat={chat}
        onPreviewImage={onPreviewImage}
        onStartChat={onStartChat}
        onAvatarUpdated={onAvatarUpdated}
      />

      <UserDetailTabsBar activeTab={activeTab} onSelectTab={setActiveTab} />

      <div className="flex-1 min-h-0 overflow-y-auto pr-1 pb-4">
        {activeTab === "performance" && (
          <UserPerformanceTab
            fincaCount={fincas.length}
            totalActivities={totalActivities}
            recentEventsCount={recentEventsCount}
            distinctAnimalsCount={distinctAnimalsCount}
            activeDaysCount={activeDaysCount}
            recentStatsDays={recentStatsDays}
            loadingStats={loadingStats}
            hasRecentStats={hasRecentStats}
            distributionData={distributionData}
            trendData={trendData}
          />
        )}

        {activeTab === "history" && (
          <UserHistoryTab
            activities={filteredActivitiesForTimeline}
            totalActivities={totalActivities}
            loadingActivities={loadingActivities}
            hasMore={hasMore}
            historyFilter={historyFilter}
            onFilterChange={setHistoryFilter}
            onLoadMore={handleLoadMore}
            onOpenAnimal={(animalId) => {
              onClose?.();
              navigate(`/animals?search=${animalId}`);
            }}
          />
        )}

        {activeTab === "fincas" && (
          <UserFincaGallery
            fincas={fincas}
            fallbackRole={item.role}
            manageableFincaIds={manageableFincaIds ?? new Set()}
            onPreviewImage={onPreviewImage}
          />
        )}

        {activeTab === "contact" && (
          <UserContactTab
            item={item}
            primaryFinca={primaryFinca}
            fincasCount={fincas.length}
            activeFincasCount={activeFincasCount}
            isActive={isActive}
            access={access}
            accountAgeDays={accountAgeDays}
            fincaAgeDays={fincaAgeDays}
          />
        )}
      </div>
    </div>
  );
};
