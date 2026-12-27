import React, { useState } from 'react';
import {
  Bell,
  FileLock2,
  GitCompare,
  Landmark,
  ShieldCheck,
  Syringe,
} from 'lucide-react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/shared/ui/tabs';
import { FarmBrandsSection } from './FarmBrandsSection';
import { RegulatoryAlertsSection } from './RegulatoryAlertsSection';
import { RegulatoryDocumentsSection } from './RegulatoryDocumentsSection';
import { RegulatoryProfileSection } from './RegulatoryProfileSection';
import { RuvCyclesSection } from './RuvCyclesSection';
import { SiniganReconciliationSection } from './SiniganReconciliationSection';

const COMPLIANCE_TABS = [
  { id: 'alerts', label: 'Alertas', icon: Bell },
  { id: 'profile', label: 'Perfil RSPP', icon: ShieldCheck },
  { id: 'brands', label: 'Hierros', icon: Landmark },
  { id: 'ruv', label: 'Ciclos RUV', icon: Syringe },
  { id: 'documents', label: 'Documentos', icon: FileLock2 },
  { id: 'reconciliation', label: 'Conciliación', icon: GitCompare },
] as const;

export const RegulatoryCompliancePanel: React.FC = () => {
  const [activeTab, setActiveTab] = useState<string>('alerts');

  return (
    <div className="space-y-4">
      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
        <TabsList className="w-full grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-1.5 h-auto p-1.5 bg-muted/60 rounded-2xl border border-border/50">
          {COMPLIANCE_TABS.map((tab) => {
            const Icon = tab.icon;
            return (
              <TabsTrigger
                key={tab.id}
                value={tab.id}
                className="min-h-[44px] gap-1.5 rounded-xl px-3 text-xs font-bold data-[state=active]:bg-card data-[state=active]:text-foreground data-[state=active]:shadow-sm"
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{tab.label}</span>
              </TabsTrigger>
            );
          })}
        </TabsList>

        <TabsContent value="alerts" className="mt-0 focus-visible:outline-none">
          <RegulatoryAlertsSection />
        </TabsContent>
        <TabsContent value="profile" className="mt-0 focus-visible:outline-none">
          <RegulatoryProfileSection />
        </TabsContent>
        <TabsContent value="brands" className="mt-0 focus-visible:outline-none">
          <FarmBrandsSection />
        </TabsContent>
        <TabsContent value="ruv" className="mt-0 focus-visible:outline-none">
          <RuvCyclesSection />
        </TabsContent>
        <TabsContent value="documents" className="mt-0 focus-visible:outline-none">
          <RegulatoryDocumentsSection />
        </TabsContent>
        <TabsContent
          value="reconciliation"
          className="mt-0 focus-visible:outline-none"
        >
          <SiniganReconciliationSection />
        </TabsContent>
      </Tabs>
    </div>
  );
};
