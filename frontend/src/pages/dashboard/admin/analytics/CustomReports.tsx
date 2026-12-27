import React, { useEffect, useRef, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { BarChart3 } from 'lucide-react';
import { apiFetch } from '@/shared/api/apiFetch';
import { unwrapApi } from '@/shared/api/client';
import { DataScreenHeader } from '@/widgets/layout/DataScreenHeader';
import type { ReportConfig } from './custom-reports/constants';
import { downloadReportCSV, downloadReportJSON } from './custom-reports/exportJsonCsv';
import { downloadReportPDF } from './custom-reports/exportPdf';
import { ReportConfigPanel } from './custom-reports/ReportConfigPanel';
import { ReportResultsView } from './custom-reports/ReportResultsView';
import { ReportSummarySidebar } from './custom-reports/ReportSummarySidebar';

export interface CustomReportsProps {
  embedded?: boolean;
}

/**
 * Página para generar reportes personalizados.
 * Consume el endpoint POST /api/analytics/reports/custom.
 */
const CustomReports: React.FC<CustomReportsProps> = ({ embedded = false }) => {
  const successRef = useRef<HTMLDivElement>(null);
  const [config, setConfig] = useState<ReportConfig>({
    period: '1y',
    metrics: ['animals'],
    groupBy: [],
    filters: {},
  });

  const generateReport = useMutation({
    mutationFn: async (cfg: ReportConfig) => {
      const res = await apiFetch({
        url: '/analytics/reports/custom',
        method: 'POST',
        data: cfg,
      } as any);
      return unwrapApi(res);
    },
    onError: (error: any) => {
      console.error('Report generation failed:', error);
    },
  });

  useEffect(() => {
    if (generateReport.isSuccess && successRef.current && window.innerWidth < 768) {
      successRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [generateReport.isSuccess]);

  const handleGenerate = () => {
    generateReport.mutate(config);
  };

  return (
    <div
      className={
        embedded
          ? 'space-y-6 animate-fade-in'
          : 'min-h-full bg-background/50 p-4 sm:p-6 lg:p-8 space-y-8 overflow-x-hidden animate-fade-in'
      }
      tabIndex={0}
    >
      {!embedded && (
        <DataScreenHeader
          icon={<BarChart3 className="h-5 w-5 text-white" />}
          iconClassName="from-emerald-600 to-teal-700 shadow-emerald-600/20"
          title={
            <>
              Reportes <span className="text-primary">Personalizados</span>
            </>
          }
          description="Genera informes a medida con las métricas, períodos y agrupaciones que necesites"
        />
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <ReportConfigPanel
            config={config}
            isPending={generateReport.isPending}
            onChangeConfig={setConfig}
            onGenerate={handleGenerate}
          />
        </div>

        <div className="lg:col-span-1">
          <ReportSummarySidebar
            config={config}
            isSuccess={generateReport.isSuccess}
            isError={generateReport.isError}
            errorMessage={(generateReport.error as any)?.message}
            successRef={successRef}
            onDownloadJSON={() => downloadReportJSON(generateReport.data)}
            onDownloadCSV={() => downloadReportCSV(generateReport.data)}
            onDownloadPDF={() => void downloadReportPDF(generateReport.data, config)}
          />
        </div>
      </div>

      {generateReport.isSuccess && generateReport.data && (
        <ReportResultsView data={generateReport.data} period={config.period} />
      )}
    </div>
  );
};

export default CustomReports;
