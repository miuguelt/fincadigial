/**
 * Alta de un movimiento.
 *
 * Las categorías dependen del tipo, así que al cambiar de ingreso a gasto se
 * reemplaza la categoría por la primera válida: dejar la anterior mandaba al
 * servidor combinaciones que no existen.
 */
import { useState } from 'react';
import { DollarSign } from 'lucide-react';
import { GenericModal } from '@/shared/ui/common/GenericModal';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { SuggestionChips } from '@/shared/ui/SuggestionChips';
import { getTodayColombia } from '@/shared/utils/dateUtils';
import type { NewTransaction } from '../model/useFinancialDashboard';

const CATEGORIES: Record<string, string[]> = {
  Ingreso: ['Venta de Leche', 'Venta de Animal', 'Otros'],
  Gasto: ['Medicamentos', 'Alimento', 'Servicios Veterinarios', 'Otros'],
};

const emptyForm = (): NewTransaction => ({
  transaction_type: 'Ingreso',
  category: CATEGORIES.Ingreso[0],
  amount: '',
  date: getTodayColombia(),
  description: '',
});

const FIELD_CLASS =
  'h-10 w-full rounded-xl border border-border bg-background px-3 text-sm font-semibold text-foreground transition-all focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500';

const LABEL_CLASS = 'block text-xs font-bold uppercase tracking-wider text-muted-foreground';

const TRANSACTION_FORM_ID = 'new-transaction-form';

interface Props {
  onClose: () => void;
  onSubmit: (data: NewTransaction) => void;
  submitting: boolean;
}

export function NewTransactionModal({ onClose, onSubmit, submitting }: Props) {
  const [form, setForm] = useState<NewTransaction>(emptyForm);
  const [amountError, setAmountError] = useState<string | null>(null);

  const update = (patch: Partial<NewTransaction>) => {
    if (patch.amount !== undefined) setAmountError(null);
    setForm((prev) => ({ ...prev, ...patch }));
  };

  const changeType = (transaction_type: string) =>
    update({ transaction_type, category: CATEGORIES[transaction_type][0] });

  return (
    <GenericModal
      isOpen={true}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      size="2xl"
      themeColor="emerald"
      icon={<DollarSign className="h-4 w-4 text-white" />}
      title="Nuevo Movimiento"
      subtitle="Registra una entrada o una salida de plata en la finca"
      description="Formulario para registrar un ingreso o gasto financiero"
      className="max-h-[90dvh]"
      footer={
        <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 px-5 py-3.5 sm:px-6 bg-background">
          <Button
            type="button"
            variant="ghost"
            onClick={onClose}
            disabled={submitting}
            className="h-10 w-full sm:w-auto rounded-xl px-5 font-semibold text-muted-foreground hover:text-foreground"
          >
            Cancelar
          </Button>
          <Button
            type="submit"
            form={TRANSACTION_FORM_ID}
            loading={submitting}
            className="h-10 w-full sm:w-auto rounded-xl px-6 font-bold bg-emerald-600 hover:bg-emerald-700 text-white"
          >
            Registrar
          </Button>
        </div>
      }
    >
      <form
        id={TRANSACTION_FORM_ID}
        onSubmit={(event) => {
          event.preventDefault();
          if (!(Number(form.amount) > 0)) {
            setAmountError('Ingresa un monto mayor a cero.');
            return;
          }
          onSubmit(form);
        }}
        className="space-y-4"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className={LABEL_CLASS} htmlFor="tipo-movimiento">
              Tipo de movimiento
            </label>
            <select
              id="tipo-movimiento"
              className={FIELD_CLASS}
              value={form.transaction_type}
              onChange={(event) => changeType(event.target.value)}
            >
              <option value="Ingreso">Entra plata (+)</option>
              <option value="Gasto">Sale plata (−)</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label className={LABEL_CLASS} htmlFor="categoria-movimiento">
              Categoría
            </label>
            <select
              id="categoria-movimiento"
              className={FIELD_CLASS}
              value={form.category}
              onChange={(event) => update({ category: event.target.value })}
            >
              {CATEGORIES[form.transaction_type].map((category) => (
                <option key={category} value={category}>
                  {category}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-start">
          <div className="space-y-1.5">
            <label className={LABEL_CLASS} htmlFor="monto-movimiento">
              Monto en pesos
            </label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 font-semibold text-muted-foreground">
                $
              </span>
              <Input
                id="monto-movimiento"
                type="number"
                inputMode="numeric"
                step="1"
                min="1"
                required
                placeholder="0"
                className="h-10 rounded-xl border-border bg-background pl-7 font-semibold"
                value={form.amount}
                onChange={(event) => update({ amount: event.target.value })}
              />
            </div>
            {amountError && (
              <p role="alert" className="text-xs font-semibold text-rose-600 dark:text-rose-400">
                {amountError}
              </p>
            )}
            <SuggestionChips
              suggestions={['50000', '100000', '250000', '500000', '1000000', '2500000']}
              value={form.amount}
              onSelect={(v) => update({ amount: String(v) })}
            />
          </div>

          <div className="space-y-1.5">
            <label className={LABEL_CLASS} htmlFor="fecha-movimiento">
              Fecha
            </label>
            <Input
              id="fecha-movimiento"
              type="date"
              max={getTodayColombia()}
              required
              className="h-10 rounded-xl border-border bg-background font-semibold"
              value={form.date}
              onChange={(event) => update({ date: event.target.value })}
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label className={LABEL_CLASS} htmlFor="descripcion-movimiento">
            Descripción
          </label>
          <Input
            id="descripcion-movimiento"
            type="text"
            placeholder="Para acordarte de qué fue"
            className="h-10 rounded-xl border-border bg-background"
            value={form.description}
            onChange={(event) => update({ description: event.target.value })}
          />
          <SuggestionChips
            suggestions={
              form.transaction_type === 'Ingreso'
                ? [
                    'Venta de leche quincenal',
                    'Venta de novillos cebados',
                    'Venta de terneros de destete',
                    'Venta de queso o subproductos',
                    'Ingreso por servicios de monta',
                  ]
                : [
                    'Compra de concentrado y sales',
                    'Pago de jornales y vaquería',
                    'Mantenimiento de cercas y potreros',
                    'Medicamentos y vacunas del lote',
                    'Combustible y transporte',
                  ]
            }
            value={form.description}
            onSelect={(v) => update({ description: String(v) })}
          />
        </div>
      </form>
    </GenericModal>
  );
}

export default NewTransactionModal;
