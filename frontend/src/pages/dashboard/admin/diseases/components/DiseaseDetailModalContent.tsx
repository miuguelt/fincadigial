import { useMemo, useState } from 'react';
import { computeDiseaseAnalytics, filterDiseaseRecords } from './disease-detail-modal/analytics';
import { DiseaseAnimalsTab } from './disease-detail-modal/DiseaseAnimalsTab';
import { DiseaseDetailHero } from './disease-detail-modal/DiseaseDetailHero';
import { DiseasePreventionTab } from './disease-detail-modal/DiseasePreventionTab';
import { DiseaseStatsTab } from './disease-detail-modal/DiseaseStatsTab';
import type {
  DiseaseDetailModalContentProps,
  DiseaseTab,
} from './disease-detail-modal/types';
import { useDiseaseDetailData } from './disease-detail-modal/useDiseaseDetailData';

export function DiseaseDetailModalContent({ disease }: DiseaseDetailModalContentProps) {
  const [activeTab, setActiveTab] = useState<DiseaseTab>('stats');
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('todos');

  const diseaseId = disease.id;
  const diseaseName = (disease as any).name || (disease as any).disease || 'Enfermedad';
  const diseaseSymptoms =
    disease.symptoms || (disease as any).description || 'No especificados';
  const diseaseDetails = (disease as any).details || (disease as any).description || '';

  const { records, vaccines, loading } = useDiseaseDetailData(diseaseId);

  const analytics = useMemo(() => computeDiseaseAnalytics(records), [records]);
  const filteredRecords = useMemo(
    () => filterDiseaseRecords(records, statusFilter, searchTerm),
    [records, statusFilter, searchTerm]
  );

  return (
    <div className="space-y-5 animate-in fade-in duration-300">
      <DiseaseDetailHero
        diseaseId={diseaseId}
        diseaseName={diseaseName}
        diseaseSymptoms={diseaseSymptoms}
        analytics={analytics}
        vaccinesCount={vaccines.length}
        activeTab={activeTab}
        onSelectTab={setActiveTab}
      />

      {activeTab === 'stats' && (
        <DiseaseStatsTab diseaseName={diseaseName} analytics={analytics} />
      )}

      {activeTab === 'animals' && (
        <DiseaseAnimalsTab
          loading={loading}
          totalRecords={records.length}
          filteredRecords={filteredRecords}
          analytics={analytics}
          statusFilter={statusFilter}
          searchTerm={searchTerm}
          onStatusFilterChange={setStatusFilter}
          onSearchTermChange={setSearchTerm}
        />
      )}

      {activeTab === 'prevention' && (
        <DiseasePreventionTab
          diseaseSymptoms={diseaseSymptoms}
          diseaseDetails={diseaseDetails}
          vaccines={vaccines}
        />
      )}
    </div>
  );
}

export default DiseaseDetailModalContent;
