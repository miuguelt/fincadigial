import React from 'react';
import { AgricultureInventoryGroupsSection } from './AgricultureInventoryGroupsSection';
import { FieldsFinanceMilkSection } from './FieldsFinanceMilkSection';
import { HealthAndBiometricsSection } from './HealthAndBiometricsSection';
import { InventoryDemographicsSection } from './InventoryDemographicsSection';
import { ReportHeaderAndKpis } from './ReportHeaderAndKpis';

interface ReportResultsViewProps {
  data: any;
  period: string;
}

export const ReportResultsView: React.FC<ReportResultsViewProps> = ({ data, period }) => {
  const report = data?.report || {};
  const summary = report.summary || {};
  const details = report.details || {};
  const metadata = data?.metadata || {};

  return (
    <div className="mt-8 bg-card rounded-xl shadow-lg border border-gray-150 overflow-hidden animate-in fade-in slide-in-from-bottom duration-300">
      <ReportHeaderAndKpis period={period} metadata={metadata} summary={summary} />

      <div className="p-6 space-y-12">
        <InventoryDemographicsSection details={details} />
        <HealthAndBiometricsSection details={details} />
        <FieldsFinanceMilkSection details={details} />
        <AgricultureInventoryGroupsSection details={details} />
      </div>

      {/* Vista Técnica (JSON Acordeón) */}
      <div className="border-t border-gray-150 bg-muted/50 p-4">
        <details className="cursor-pointer group">
          <summary className="text-xs font-bold text-muted-foreground uppercase select-none outline-none flex items-center justify-between">
            <span>Ver Payload Técnico Completo (JSON)</span>
            <span className="text-lg transition-transform group-open:rotate-185">▼</span>
          </summary>
          <div className="mt-4 bg-foreground text-blue-300 p-4 rounded-lg overflow-auto max-h-72 text-left shadow-inner">
            <pre className="text-xs font-mono">{JSON.stringify(data, null, 2)}</pre>
          </div>
        </details>
      </div>
    </div>
  );
};
