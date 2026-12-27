import React from 'react';
import { AlertCircle, ArrowRight, Building2, Loader2, Truck, Users } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { DESTINATION_LABELS } from './gsmiHelpers';
import type {
  GSMIDestinationValues,
  MovementDestinationType,
} from './gsmI.types';

interface GSMIDestinationStepProps {
  fincaName: string;
  fincaRspp: string;
  profileLoading: boolean;
  profileError: string | null;
  destinationType: MovementDestinationType;
  values: GSMIDestinationValues;
  onDestinationTypeChange: (type: MovementDestinationType) => void;
  onValueChange: (field: keyof GSMIDestinationValues, value: string) => void;
  onNext: () => void;
}

const destinationOptions: Array<{
  type: MovementDestinationType;
  icon: React.ReactNode;
  activeClassName: string;
}> = [
  {
    type: 'slaughterhouse',
    icon: <Building2 className="w-4 h-4 shrink-0" />,
    activeClassName: 'bg-rose-600 text-white border-rose-600',
  },
  {
    type: 'auction',
    icon: <Users className="w-4 h-4 shrink-0" />,
    activeClassName: 'bg-indigo-600 text-white border-indigo-600',
  },
  {
    type: 'other_farm',
    icon: <Building2 className="w-4 h-4 shrink-0" />,
    activeClassName: 'bg-emerald-600 text-white border-emerald-600',
  },
  {
    type: 'fair',
    icon: <Building2 className="w-4 h-4 shrink-0" />,
    activeClassName: 'bg-amber-600 text-white border-amber-600',
  },
];

const inputClassName =
  'w-full px-3 py-2 rounded-xl border border-border bg-background text-xs font-bold focus:outline-none focus:ring-2 focus:ring-emerald-500/50';

export const GSMIDestinationStep: React.FC<GSMIDestinationStepProps> = ({
  fincaName,
  fincaRspp,
  profileLoading,
  profileError,
  destinationType,
  values,
  onDestinationTypeChange,
  onValueChange,
  onNext,
}) => (
  <div className="space-y-4">
    <div className="p-3.5 rounded-2xl bg-muted/60 border border-border space-y-1">
      <span className="text-[11px] font-black uppercase text-muted-foreground">
        Predio de origen:
      </span>
      {profileLoading ? (
        <p className="text-xs text-muted-foreground flex items-center gap-1.5">
          <Loader2 className="w-3.5 h-3.5 animate-spin" />
          Consultando perfil regulatorio del predio...
        </p>
      ) : (
        <>
          <p className="text-sm font-black text-foreground">
            {fincaName || 'Sin nombre de predio configurado'}
          </p>
          <p className="text-xs text-muted-foreground">
            RSPP ICA (12 dígitos):{' '}
            <span className="font-mono font-bold text-foreground">
              {fincaRspp || 'Sin configurar'}
            </span>
          </p>
          {profileError && (
            <p className="text-[11px] text-amber-700 dark:text-amber-300 flex items-center gap-1 pt-0.5">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              {profileError}
            </p>
          )}
        </>
      )}
    </div>

    <div>
      <span className="block text-xs font-bold text-foreground mb-1.5">
        Finalidad o tipo de destino:
      </span>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {destinationOptions.map((option) => (
          <button
            key={option.type}
            type="button"
            onClick={() => onDestinationTypeChange(option.type)}
            aria-pressed={destinationType === option.type}
            className={`p-2.5 min-h-[44px] rounded-xl border text-xs font-bold flex items-center gap-2 transition-colors ${
              destinationType === option.type
                ? option.activeClassName
                : 'bg-card border-border hover:bg-muted/40'
            }`}
          >
            {option.icon}
            <span className="text-left">{DESTINATION_LABELS[option.type]}</span>
          </button>
        ))}
      </div>
    </div>

    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
      <label htmlFor="gsmi-dest-name">
        <span className="block text-xs font-bold text-foreground mb-1">
          Nombre del predio o frigorífico destino
        </span>
        <input
          id="gsmi-dest-name"
          type="text"
          value={values.name}
          onChange={(event) => onValueChange('name', event.target.value)}
          className={inputClassName}
          placeholder="Escribe el nombre del destino"
        />
      </label>

      <label htmlFor="gsmi-dest-municipality">
        <span className="block text-xs font-bold text-foreground mb-1">
          Municipio y departamento destino
        </span>
        <input
          id="gsmi-dest-municipality"
          type="text"
          value={values.municipality}
          onChange={(event) => onValueChange('municipality', event.target.value)}
          className={inputClassName}
          placeholder="Municipio, departamento"
        />
      </label>

      <label htmlFor="gsmi-receiver-name">
        <span className="block text-xs font-bold text-foreground mb-1">
          Comprador o titular receptor
        </span>
        <input
          id="gsmi-receiver-name"
          type="text"
          value={values.receiverName}
          onChange={(event) => onValueChange('receiverName', event.target.value)}
          className={inputClassName}
          placeholder="Nombre o razón social"
        />
      </label>

      <label htmlFor="gsmi-receiver-id">
        <span className="block text-xs font-bold text-foreground mb-1">
          Cédula o NIT del receptor
        </span>
        <input
          id="gsmi-receiver-id"
          type="text"
          value={values.receiverId}
          onChange={(event) => onValueChange('receiverId', event.target.value)}
          className={inputClassName}
          placeholder="Número de identificación"
        />
      </label>

      <label htmlFor="gsmi-dest-rspp">
        <span className="block text-xs font-bold text-foreground mb-1">
          Código RSPP destino (12 dígitos)
        </span>
        <input
          id="gsmi-dest-rspp"
          type="text"
          inputMode="numeric"
          maxLength={12}
          value={values.dane}
          onChange={(event) =>
            onValueChange('dane', event.target.value.replace(/[^\d]/g, ''))
          }
          className={`${inputClassName} font-mono`}
          placeholder="12 dígitos numéricos (opcional en borrador)"
        />
      </label>

      <label htmlFor="gsmi-bono-venta">
        <span className="block text-xs font-bold text-foreground mb-1">
          Bono de venta (opcional)
        </span>
        <input
          id="gsmi-bono-venta"
          type="text"
          value={values.bonoVentaNumero}
          onChange={(event) => onValueChange('bonoVentaNumero', event.target.value)}
          className={inputClassName}
          placeholder="Número si ya fue expedido"
        />
      </label>
    </div>

    <div className="p-4 rounded-2xl bg-card border border-border/80 space-y-3">
      <h4 className="text-xs font-black uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
        <Truck className="w-4 h-4 text-emerald-600" />
        Vehículo y conductor
      </h4>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
        <label htmlFor="gsmi-truck-plate">
          <span className="block text-[11px] font-bold text-foreground mb-1">
            Placa del vehículo
          </span>
          <input
            id="gsmi-truck-plate"
            type="text"
            value={values.truckPlate}
            onChange={(event) =>
              onValueChange('truckPlate', event.target.value.toUpperCase())
            }
            className={`${inputClassName} font-black uppercase`}
            placeholder="Placa"
          />
        </label>

        <label htmlFor="gsmi-driver-name">
          <span className="block text-[11px] font-bold text-foreground mb-1">
            Nombre del conductor
          </span>
          <input
            id="gsmi-driver-name"
            type="text"
            value={values.driverName}
            onChange={(event) => onValueChange('driverName', event.target.value)}
            className={inputClassName}
            placeholder="Nombre completo"
          />
        </label>

        <label htmlFor="gsmi-driver-id">
          <span className="block text-[11px] font-bold text-foreground mb-1">
            Cédula del conductor
          </span>
          <input
            id="gsmi-driver-id"
            type="text"
            value={values.driverId}
            onChange={(event) => onValueChange('driverId', event.target.value)}
            className={inputClassName}
            placeholder="Número de documento"
          />
        </label>

        <label htmlFor="gsmi-movement-date">
          <span className="block text-[11px] font-bold text-foreground mb-1">
            Fecha prevista
          </span>
          <input
            id="gsmi-movement-date"
            type="date"
            value={values.movementDate}
            onChange={(event) => onValueChange('movementDate', event.target.value)}
            className={inputClassName}
          />
        </label>
      </div>
    </div>

    <Button
      type="button"
      onClick={onNext}
      className="w-full min-h-[44px] bg-emerald-600 hover:bg-emerald-700 text-white rounded-2xl py-3 text-sm font-black flex items-center justify-center gap-2"
    >
      <span>Continuar a selección de ganado</span>
      <ArrowRight className="w-4 h-4" />
    </Button>
  </div>
);
