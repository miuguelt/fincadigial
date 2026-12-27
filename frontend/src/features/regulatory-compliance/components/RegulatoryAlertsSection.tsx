import React, { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Loader2, RefreshCw } from 'lucide-react';
import { regulatoryService } from '@/entities/regulatory';
import type { RegulatoryAlertItem } from '@/entities/regulatory';
import { Button } from '@/shared/ui/button';
import {
  extractRegulatoryError,
  getAlertSeverityMeta,
} from '../lib/complianceHelpers';

const WARNING_WINDOWS = [15, 30, 60] as const;

export const RegulatoryAlertsSection: React.FC = () => {
  const [warningDays, setWarningDays] = useState<number>(30);
  const [alerts, setAlerts] = useState<RegulatoryAlertItem[]>([]);
  const [referenceDate, setReferenceDate] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadAlerts = useCallback(async (days: number) => {
    setLoading(true);
    setError(null);
    try {
      const response = await regulatoryService.getAlerts(days);
      setAlerts(response.alerts || []);
      setReferenceDate(response.reference_date || null);
    } catch (err) {
      setAlerts([]);
      setError(extractRegulatoryError(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAlerts(warningDays);
  }, [loadAlerts, warningDays]);

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 p-4 rounded-2xl bg-card border border-border/80">
        <div className="space-y-0.5">
          <h4 className="text-sm font-bold text-foreground">
            Alertas preventivas no bloqueantes
          </h4>
          <p className="text-xs text-muted-foreground">
            Monitorea vencimiento de RSPP, ciclos RUV, identificación de crías y
            borradores GSMI pendientes de radicar.
            {referenceDate ? ` Fecha de corte: ${referenceDate}.` : ''}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor="alerts-warning-days" className="text-xs font-semibold text-muted-foreground">
            Ventana
          </label>
          <select
            id="alerts-warning-days"
            value={warningDays}
            onChange={(event) => setWarningDays(Number(event.target.value))}
            className="min-h-[44px] rounded-xl border border-border bg-background px-3 text-xs font-bold"
          >
            {WARNING_WINDOWS.map((days) => (
              <option key={days} value={days}>
                {days} días
              </option>
            ))}
          </select>
          <Button
            type="button"
            variant="outline"
            onClick={() => void loadAlerts(warningDays)}
            disabled={loading}
            className="min-h-[44px] gap-1.5 text-xs font-bold rounded-xl"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            Actualizar
          </Button>
        </div>
      </div>

      {loading && (
        <div className="flex items-center justify-center p-10 rounded-2xl border border-border bg-card text-xs font-semibold text-muted-foreground gap-2">
          <Loader2 className="w-4 h-4 animate-spin" />
          Consultando alertas regulatorias...
        </div>
      )}

      {!loading && error && (
        <div
          role="alert"
          className="p-4 rounded-2xl border border-rose-300 bg-rose-50 dark:bg-rose-950/30 dark:border-rose-800 text-xs text-rose-800 dark:text-rose-200 flex items-start gap-2"
        >
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {!loading && !error && alerts.length === 0 && (
        <div className="p-8 rounded-2xl border border-emerald-300/70 bg-emerald-50/60 dark:bg-emerald-950/20 dark:border-emerald-800 text-center space-y-2">
          <CheckCircle2 className="w-7 h-7 text-emerald-600 mx-auto" />
          <p className="text-sm font-bold text-foreground">
            Sin alertas preventivas activas en {warningDays} días
          </p>
          <p className="text-xs text-muted-foreground">
            No se detectaron vencimientos próximos, crías pendientes ni borradores
            GSMI sin radicar.
          </p>
        </div>
      )}

      {!loading && !error && alerts.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {alerts.map((alert, idx) => {
            const meta = getAlertSeverityMeta(alert.severity);
            return (
              <div
                key={`${alert.code}-${alert.entity_id ?? idx}`}
                className={`p-4 rounded-2xl border space-y-1.5 ${meta.className}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-black">
                    {alert.title || alert.code}
                  </span>
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-background/70 border border-current/20 shrink-0">
                    {meta.label}
                  </span>
                </div>
                <p className="text-xs leading-relaxed">{alert.message}</p>
                {(alert.due_date || typeof alert.days_remaining === 'number') && (
                  <p className="text-[11px] font-semibold opacity-90">
                    {alert.due_date ? `Vence / límite: ${alert.due_date}` : ''}
                    {alert.due_date && typeof alert.days_remaining === 'number'
                      ? ' · '
                      : ''}
                    {typeof alert.days_remaining === 'number'
                      ? alert.days_remaining < 0
                        ? `Vencido hace ${Math.abs(alert.days_remaining)} día(s)`
                        : `Faltan ${alert.days_remaining} día(s)`
                      : ''}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
