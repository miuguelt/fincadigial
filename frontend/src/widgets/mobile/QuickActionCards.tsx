import React, { useState } from 'react';
import {
  Milk,
  Weight,
  Stethoscope,
  Heart,
  ChevronRight,
  ClipboardCheck,
  Zap,
  RefreshCw
} from 'lucide-react';
import { GenericModal } from '@/shared/ui/common/GenericModal';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { Label } from '@/shared/ui/label';
import { useToast } from '@/app/providers/ToastContext';
import { milkService } from '@/entities/milk/api/milk.service';
import { controlService } from '@/entities/control/api/control.service';
import { treatmentsService } from '@/entities/treatment/api/treatments.service';
import { reproductionService } from '@/entities/reproduction/api/reproduction.service';
import { useAnimals } from '@/entities/animal/model/useAnimals';
import { motion } from 'framer-motion';
import { cn } from '@/shared/ui/cn.ts';
import { getTodayColombia } from '@/shared/utils/dateUtils';
import { emitDataRefresh } from '@/shared/utils/dataRefresh';

export default function QuickActionCards() {
  const { showToast } = useToast();
  const { animals } = useAnimals({ limit: 100 });
  const [activeModal, setActiveModal] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState<any>({});

  const actions = [
    {
      id: 'milk',
      title: 'Leche',
      subtitle: 'Registrar ordeño',
      icon: <Milk className="h-6 w-6" />,
      color: 'from-blue-500 to-blue-700',
      shadow: 'shadow-blue-500/20'
    },
    {
      id: 'weight',
      title: 'Peso',
      subtitle: 'Control de masa',
      icon: <Weight className="h-6 w-6" />,
      color: 'from-orange-500 to-orange-700',
      shadow: 'shadow-orange-500/20'
    },
    {
      id: 'health',
      title: 'Salud',
      subtitle: 'Nuevo tratamiento',
      icon: <Stethoscope className="h-6 w-6" />,
      color: 'from-rose-500 to-rose-700',
      shadow: 'shadow-rose-500/20'
    },
    {
      id: 'repro',
      title: 'Celo',
      subtitle: 'Reportar evento',
      icon: <Heart className="h-6 w-6" />,
      color: 'from-pink-500 to-pink-700',
      shadow: 'shadow-pink-500/20'
    },
  ];

  const handleAction = (id: string) => {
    setFormData({ date: getTodayColombia() });
    setActiveModal(id);
  };

  const closeModal = () => {
    setActiveModal(null);
    setFormData({});
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      if (activeModal === 'milk') {
        await milkService.create({
          animal_id: parseInt(formData.animal_id),
          liters: parseFloat(formData.liters),
          milking_session: formData.session || 'AM',
          date: formData.date,
          notes: formData.notes
        } as any);
      } else if (activeModal === 'weight') {
        await controlService.create({
          animal_id: parseInt(formData.animal_id),
          weight: parseInt(formData.weight),
          checkup_date: formData.date,
          health_status: 'Sano',
          observations: formData.notes
        } as any);
      } else if (activeModal === 'health') {
        await treatmentsService.create({
          animal_id: parseInt(formData.animal_id),
          treatment_date: formData.date,
          description: formData.notes || 'Tratamiento general',
          status: 'En curso'
        } as any);
      } else if (activeModal === 'repro') {
        await reproductionService.create({
          animal_id: parseInt(formData.animal_id),
          event_type: 'Celo',
          event_date: formData.date,
          notes: formData.notes
        } as any);
      }

      const resourceMap: Record<string, string> = {
        milk: 'milk-production',
        weight: 'control',
        health: 'treatments',
        repro: 'reproduction'
      };
      if (activeModal && resourceMap[activeModal]) {
        emitDataRefresh(resourceMap[activeModal]);
      }
      showToast('Registro guardado con éxito', 'success');
      closeModal();
    } catch (error: any) {
      showToast(error.message || 'Error al guardar registro', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 p-6">
      {actions.map((action) => (
        <motion.button
          key={action.id}
          whileHover={{ scale: 1.02, translateY: -5 }}
          whileTap={{ scale: 0.95 }}
          onClick={() => handleAction(action.id)}
          className={cn(
            "relative flex items-center gap-4 p-5 rounded-xl border border-white/10 overflow-hidden text-left group transition-all",
            "bg-gradient-to-br bg-card/40 backdrop-blur-xl shadow-xl",
            action.shadow
          )}
        >
          <div className={cn(
            "h-10 w-10 rounded-lg flex items-center justify-center bg-gradient-to-br shadow-lg text-white shrink-0 group-hover:rotate-12 transition-transform",
            action.color
          )}>
            {action.icon}
          </div>
          <div className="flex-1 min-w-0">
            <h3 className="font-black text-lg tracking-tighter leading-tight">{action.title}</h3>
            <p className="text-[11px] font-bold uppercase tracking-widest opacity-50">{action.subtitle}</p>
          </div>
          <ChevronRight className="h-5 w-5 opacity-20 group-hover:opacity-100 group-hover:translate-x-1 transition-all" />

          {/* Decorative highlight */}
          <div className="absolute top-0 right-0 h-20 w-20 bg-card/5 rounded-full -mr-10 -mt-10 blur-2xl" />
        </motion.button>
      ))}

      <GenericModal
        isOpen={Boolean(activeModal)}
        onOpenChange={(open) => !open && closeModal()}
        title={actions.find(a => a.id === activeModal)?.title ?? 'Acción rápida'}
        subtitle={actions.find(a => a.id === activeModal)?.subtitle ?? 'Acción Rápida de Campo'}
        description="Registro rápido de actividad en campo"
        icon={actions.find(a => a.id === activeModal)?.icon}
        themeColor="emerald"
        size="xl"
        footer={
          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 px-5 sm:px-6 py-3.5">
            <Button
              type="button"
              variant="outline"
              className="h-10 rounded-xl font-semibold text-sm"
              onClick={closeModal}
            >
              Descartar
            </Button>
            <Button
              type="submit"
              form="quick-action-form"
              className="h-10 rounded-xl font-semibold text-sm bg-primary shadow-md shadow-primary/20"
              disabled={loading}
            >
              {loading ? (
                <RefreshCw className="h-4 w-4 animate-spin" />
              ) : (
                <>
                  <ClipboardCheck className="h-4 w-4 mr-2" />
                  Guardar
                </>
              )}
            </Button>
          </div>
        }
      >
        <form id="quick-action-form" onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="animal_id" className="text-xs font-bold uppercase tracking-wider">Animal *</Label>
            <div className="relative">
              <select
                id="animal_id"
                className="w-full h-10 rounded-lg border border-input bg-background px-4 py-2 text-sm font-medium appearance-none focus:ring-2 focus:ring-primary/20 transition-all outline-none"
                value={formData.animal_id || ''}
                onChange={(e) => setFormData({ ...formData, animal_id: e.target.value })}
                required
              >
                <option value="">Buscar en el ganado...</option>
                {animals?.map((a: any) => (
                  <option key={a.id} value={a.id}>{a.record} - {a.alias || ''}</option>
                ))}
              </select>
              <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none opacity-50">
                <ChevronRight className="h-5 w-5 rotate-90" />
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="date" className="text-xs font-bold uppercase tracking-wider">Fecha *</Label>
            <Input
              id="date"
              type="date"
              className="h-10 rounded-lg"
              value={formData.date || ''}
              onChange={(e) => setFormData({ ...formData, date: e.target.value })}
              required
            />
          </div>

          {activeModal === 'milk' && (
            <div className="space-y-2">
              <Label htmlFor="session" className="text-xs font-bold uppercase tracking-wider">Sesión</Label>
              <select
                id="session"
                className="w-full h-10 rounded-lg border border-input bg-background px-4 text-sm font-medium outline-none"
                value={formData.session || 'AM'}
                onChange={(e) => setFormData({ ...formData, session: e.target.value })}
              >
                <option value="AM">Mañana</option>
                <option value="PM">Tarde</option>
              </select>
            </div>
          )}

          {activeModal === 'milk' && (
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="liters" className="text-xs font-bold uppercase tracking-wider text-info">Volumen (Litros) *</Label>
              <div className="relative">
                <Input
                  id="liters"
                  type="number"
                  step="0.1"
                  className="h-10 rounded-lg border-info/30 bg-info/5 text-lg font-black text-center"
                  placeholder="0.0"
                  value={formData.liters || ''}
                  onChange={(e) => setFormData({ ...formData, liters: e.target.value })}
                  required
                />
                <Zap className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-info/50" />
              </div>
            </div>
          )}

          {activeModal === 'weight' && (
            <div className="space-y-2">
              <Label htmlFor="weight" className="text-xs font-bold uppercase tracking-wider text-orange-500">Masa Corporal (Kg) *</Label>
              <Input
                id="weight"
                type="number"
                className="h-10 rounded-lg border-orange-500/30 bg-orange-500/5 text-lg font-black text-center"
                placeholder="0"
                value={formData.weight || ''}
                onChange={(e) => setFormData({ ...formData, weight: e.target.value })}
                required
              />
            </div>
          )}

          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="notes" className="text-xs font-bold uppercase tracking-wider">Notas del Operario</Label>
            <textarea
              id="notes"
              placeholder="Escribe observaciones adicionales..."
              className="w-full min-h-[100px] rounded-lg border border-input bg-background px-4 py-3 text-sm font-medium focus:ring-2 focus:ring-primary/20 transition-all outline-none resize-none"
              value={formData.notes || ''}
              onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
            />
          </div>
        </form>
      </GenericModal>
    </div>
  );
}
