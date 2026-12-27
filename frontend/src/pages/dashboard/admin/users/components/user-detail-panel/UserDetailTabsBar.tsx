import type React from "react";
import { cn } from "@/shared/ui/cn";
import { USER_DETAIL_TABS, type UserDetailTabId } from "./helpers";

interface UserDetailTabsBarProps {
  activeTab: UserDetailTabId;
  onSelectTab: (tab: UserDetailTabId) => void;
}

export const UserDetailTabsBar: React.FC<UserDetailTabsBarProps> = ({
  activeTab,
  onSelectTab,
}) => (
  <div
    role="tablist"
    aria-label="Secciones del perfil"
    className="flex border-b border-border/40 overflow-x-auto scrollbar-none gap-2 pb-px shrink-0"
  >
    {USER_DETAIL_TABS.map((tab) => {
      const isActiveTab = activeTab === tab.id;
      return (
        <button
          key={tab.id}
          type="button"
          role="tab"
          onClick={() => onSelectTab(tab.id)}
          aria-selected={isActiveTab}
          aria-label={`${tab.label.replace(/^\S+\s/, "")} — ${tab.desc}`}
          className={cn(
            "px-5 py-3 border-b-2 font-bold text-sm transition-all duration-200 flex flex-col items-center gap-0.5 whitespace-nowrap",
            isActiveTab
              ? "border-primary text-primary bg-primary/5 rounded-t-xl"
              : "border-transparent text-muted-foreground hover:text-foreground hover:bg-muted/35 rounded-t-xl",
          )}
        >
          <span>{tab.label}</span>
          <span className="text-[11px] font-medium opacity-60 uppercase tracking-widest hidden sm:inline">
            {tab.desc}
          </span>
        </button>
      );
    })}
  </div>
);
