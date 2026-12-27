import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Clock, Wifi, WifiOff } from 'lucide-react';
import { useToast } from '@/app/providers/ToastContext';
import { useAuth } from '@/features/auth/model/useAuth';
import { useOnlineStatus } from '@/shared/hooks/useOnlineStatus';
import { IconCow } from '@/shared/icons/cattle';
import { Button } from '@/shared/ui/button';
import { CampesinoViewShell } from '@/widgets/layout/CampesinoViewShell';
import { FinanceModal } from '@/widgets/registro-operativo/modals/FinanceModal';
import { GanaderiaTodayPanel } from './components/GanaderiaTodayPanel';
import { ActivityHistorySection } from './ganaderia-operativa/ActivityHistorySection';
import {
  downloadAnimalHealthReport,
  exportActivitiesToCSV,
  exportActivitiesToPDF,
} from './ganaderia-operativa/exportReports';
import { OperationalStatsGrid } from './ganaderia-operativa/OperationalStatsGrid';
import { QuickActionsGrid } from './ganaderia-operativa/QuickActionsGrid';
import { DiseaseModal } from './ganaderia-operativa/modals/DiseaseModal';
import { MilkingModal } from './ganaderia-operativa/modals/MilkingModal';
import { TransferModal } from './ganaderia-operativa/modals/TransferModal';
import { TreatmentModal } from './ganaderia-operativa/modals/TreatmentModal';
import { useGanaderiaData } from './ganaderia-operativa/useGanaderiaData';
import { useGanaderiaSubmissions } from './ganaderia-operativa/useGanaderiaSubmissions';

export default function GanaderiaOperativaPage() {
  const { user, role } = useAuth() as any;
  const currentRole = role || user?.role || null;
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { showToast } = useToast();
  const { isOnline, totalOperations } = useOnlineStatus();

  const [activeModal, setActiveModal] = useState<string | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [isBitacoraFullScreen, setIsBitacoraFullScreen] = useState(false);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && isBitacoraFullScreen) {
        setIsBitacoraFullScreen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isBitacoraFullScreen]);

  useEffect(() => {
    setActiveModal(searchParams.get('modal') || null);
  }, [searchParams]);

  const openModal = (type: string) => {
    const nextParams = new URLSearchParams(searchParams);
    nextParams.set('modal', type);
    setSearchParams(nextParams);
  };

  const closeModal = () => {
    const nextParams = new URLSearchParams(searchParams);
    nextParams.delete('modal');
    setSearchParams(nextParams);
  };

  const {
    animals,
    fields,
    diseases,
    medications,
    loadingHistory,
    filteredRecords,
    stats,
    todaySummary,
    todayLabel,
    loadHistoryRecords,
    filters,
  } = useGanaderiaData(showToast);

  const submissions = useGanaderiaSubmissions({
    userId: user?.id,
    isOnline,
    showToast,
    closeModal,
    reloadHistory: loadHistoryRecords,
  });

  const handleDownloadReport = async (animalId: number, record: string) => {
    setDownloadingId(`report-${animalId}`);
    try {
      await downloadAnimalHealthReport(animalId, record);
    } catch (err) {
      console.error('Error descargando reporte:', err);
    } finally {
      setDownloadingId(null);
    }
  };

  return (
    <CampesinoViewShell
      title="Ganadería de mi finca"
      description="Ordeño, salud y movimiento del ganado en un solo lugar."
      icon={<IconCow className="h-5 w-5 text-white" aria-hidden="true" />}
      leading={
        <Button
          variant="outline"
          size="icon"
          onClick={() => navigate('/campesino')}
          className="h-10 w-10 shrink-0 rounded-xl"
          aria-label="Volver a mi panel"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        </Button>
      }
      actions={
        <>
          <div className="flex items-center gap-1.5 rounded-full border border-border bg-background px-3 py-1.5 text-xs font-semibold text-foreground">
            {isOnline ? (
              <Wifi className="h-4 w-4 text-success" aria-hidden="true" />
            ) : (
              <WifiOff className="h-4 w-4 text-warning" aria-hidden="true" />
            )}
            <span>{isOnline ? 'En línea' : 'Sin conexión'}</span>
          </div>
          {totalOperations > 0 && (
            <div className="flex items-center gap-1 rounded-lg border border-warning/30 bg-warning/10 px-3 py-1.5 text-[11px] font-bold text-warning-foreground">
              <Clock className="h-3.5 w-3.5" aria-hidden="true" />{' '}
              {totalOperations} pendientes de sincronización
            </div>
          )}
        </>
      }
    >
      <div className="space-y-8">
        <GanaderiaTodayPanel
          summary={todaySummary}
          activeDiseases={stats.activeDiseases}
          totalAnimals={animals.length}
          totalFields={fields.length}
          pendingOperations={totalOperations}
          isOnline={isOnline}
          dateLabel={todayLabel}
          onAction={openModal}
          onOpenHealth={() => navigate('/campesino/health')}
        />

        <QuickActionsGrid currentRole={currentRole} onAction={openModal} />

        <OperationalStatsGrid stats={stats} totalAnimals={animals.length} />

        <ActivityHistorySection
          isFullScreen={isBitacoraFullScreen}
          onToggleFullScreen={() =>
            setIsBitacoraFullScreen((previous) => !previous)
          }
          onExportCSV={() => exportActivitiesToCSV(filteredRecords, showToast)}
          onExportPDF={() =>
            exportActivitiesToPDF(filteredRecords, stats, showToast)
          }
          loadingHistory={loadingHistory}
          filteredRecords={filteredRecords}
          downloadingId={downloadingId}
          onDownloadReport={handleDownloadReport}
          filters={filters}
        />
      </div>

      <MilkingModal
        isOpen={activeModal === 'milk'}
        onClose={closeModal}
        isOnline={isOnline}
        saving={submissions.savingForm}
        animals={animals}
        form={submissions.milkForm}
        setForm={submissions.setMilkForm}
        onSubmit={submissions.handleMilkingSubmit}
      />

      <TransferModal
        isOpen={activeModal === 'transfer'}
        onClose={closeModal}
        isOnline={isOnline}
        saving={submissions.savingForm}
        animals={animals}
        fields={fields}
        form={submissions.transferForm}
        setForm={submissions.setTransferForm}
        onSubmit={submissions.handleTransferSubmit}
      />

      <DiseaseModal
        isOpen={activeModal === 'disease'}
        onClose={closeModal}
        isOnline={isOnline}
        saving={submissions.savingForm}
        animals={animals}
        diseases={diseases}
        form={submissions.diseaseForm}
        setForm={submissions.setDiseaseForm}
        onSubmit={submissions.handleDiseaseSubmit}
      />

      <TreatmentModal
        isOpen={activeModal === 'treatment'}
        onClose={closeModal}
        isOnline={isOnline}
        saving={submissions.savingForm}
        animals={animals}
        medications={medications}
        form={submissions.treatmentForm}
        setForm={submissions.setTreatmentForm}
        onSubmit={submissions.handleTreatmentSubmit}
      />

      <FinanceModal
        open={activeModal === 'finance'}
        onClose={closeModal}
        form={submissions.financeForm}
        setForm={submissions.setFinanceForm}
        animals={animals}
        saving={submissions.savingForm}
        onSubmit={submissions.handleFinanceSubmit}
      />
    </CampesinoViewShell>
  );
}
