import { Suspense, lazy } from 'react';
import { useSearchParams } from 'react-router-dom';
import { GenericModal } from '@/shared/ui/common/GenericModal';
import LoadingScreen from '@/shared/ui/common/LoadingScreen';

// Lazy load the quick action components to avoid bloating the main bundle
const QuickControl = lazy(() => import('@/pages/quick/QuickControl'));
const QuickTransfer = lazy(() => import('@/pages/quick/QuickTransfer'));
const QuickDisease = lazy(() => import('@/pages/quick/QuickDisease'));
const QuickTreatment = lazy(() => import('@/pages/quick/QuickTreatment'));
const QuickMilk = lazy(() => import('@/pages/quick/QuickMilk'));
const QuickWater = lazy(() => import('@/pages/quick/QuickWater'));
const QuickCare = lazy(() => import('@/pages/quick/QuickCare'));

const QUICK_ACTION_TITLES: Record<string, string> = {
  control: 'Control de Pesaje',
  transfer: 'Traslado de Potrero',
  disease: 'Registrar Enfermedad',
  treatment: 'Registrar Tratamiento',
  milk: 'Registro de Ordeño',
  water: 'Consumo de Agua',
  care: 'Cuidado y Manejo',
};

export function QuickActionsModal() {
  const [searchParams, setSearchParams] = useSearchParams();
  const quickAction = searchParams.get('quick');

  // Si no hay acción rápida, el modal no debe renderizarse ni estar abierto
  const isOpen = !!quickAction;

  const handleClose = () => {
    // Eliminamos el parámetro 'quick' de la URL sin afectar otros parámetros
    const newSearchParams = new URLSearchParams(searchParams);
    newSearchParams.delete('quick');
    setSearchParams(newSearchParams, { replace: true });
  };

  // Renderiza el componente correcto según el parámetro
  const renderActionContent = () => {
    switch (quickAction) {
      case 'control':
        return <QuickControl />;
      case 'transfer':
        return <QuickTransfer />;
      case 'disease':
        return <QuickDisease />;
      case 'treatment':
        return <QuickTreatment />;
      case 'milk':
        return <QuickMilk />;
      case 'water':
        return <QuickWater />;
      case 'care':
        return <QuickCare />;
      default:
        return null;
    }
  };

  if (!isOpen) return null;

  const modalTitle = (quickAction && QUICK_ACTION_TITLES[quickAction]) || 'Acciones Rápidas';

  return (
    <GenericModal
      isOpen={isOpen}
      onOpenChange={(open) => !open && handleClose()}
      title={modalTitle}
      description="Formulario rápido de registro operativo"
      size="2xl"
      enableBackdropBlur
      zIndex={1200}
    >
      <Suspense fallback={<LoadingScreen message="Cargando formulario..." />}>
        {renderActionContent()}
      </Suspense>
    </GenericModal>
  );
}
