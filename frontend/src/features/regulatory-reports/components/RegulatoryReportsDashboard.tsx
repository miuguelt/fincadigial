import React, { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from '@/shared/ui/card';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { Label } from '@/shared/ui/label';
import { regulatoryApi, ReportSchema, ReportType } from '../api/regulatoryApi';
import { useToast } from '@/app/providers/ToastContext';
import { FileDown, FileSpreadsheet, FileText, Calendar, Activity, ShieldCheck, Loader2, FileText as FilePdf } from 'lucide-react';
import { DataScreenHeader } from '@/widgets/layout/DataScreenHeader';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/shared/ui/tabs';
import { RegulatoryCompliancePanel } from '@/features/regulatory-compliance';

export interface RegulatoryReportsDashboardProps {
  embedded?: boolean;
}

export const RegulatoryReportsDashboard: React.FC<RegulatoryReportsDashboardProps> = ({ embedded = false }) => {
  const { showToast } = useToast();
  const [loadingKey, setLoadingKey] = useState<string | null>(null);
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const handleDownload = async (
    type: ReportType,
    format: 'csv' | 'xlsx' | 'pdf' = 'csv',
    schema?: ReportSchema,
  ) => {
    const key = `${type}-${schema || 'standard'}-${format}`;
    setLoadingKey(key);
    try {
      await regulatoryApi.downloadReport(type, {
        date_from: dateFrom,
        date_to: dateTo,
        format,
        ...(schema ? { schema } : {}),
      });
      const label = schema === 'sinigan_v6' ? `SINIGAN V6 (${format.toUpperCase()})` : format.toUpperCase();
      showToast(`Reporte ${label} generado y descargado correctamente`, 'success');
    } catch (error: any) {
      console.error('Error descargando reporte:', error);
      showToast(error.response?.data?.message || 'No se pudo generar el reporte. Verifica tu conexión.', 'error');
    } finally {
      setLoadingKey(null);
    }
  };

  const reports = [
    {
      id: 'inventory' as ReportType,
      title: 'Inventario de Ganado',
      description: 'Listado completo de animales activos, edades, pesos y ubicaciones para registros ICA.',
      icon: <FileText className="h-6 w-6 text-primary" />,
      color: 'bg-primary/10',
      supportsSiniganV6: true,
    },
    {
      id: 'movements' as ReportType,
      title: 'Movimientos de Ganado',
      description: 'Reporte consolidado de nacimientos, muertes y ventas requeridos para trazabilidad.',
      icon: <Activity className="h-6 w-6 text-amber-500" />,
      color: 'bg-amber-500/10',
      supportsSiniganV6: true,
    },
    {
      id: 'health' as ReportType,
      title: 'Sanidad y Bienestar',
      description: 'Registros de vacunaciones, tratamientos veterinarios y controles sanitarios.',
      icon: <ShieldCheck className="h-6 w-6 text-emerald-600 dark:text-emerald-400" />,
      color: 'bg-emerald-500/10',
      supportsSiniganV6: false,
    },
  ];

  return (
    <div className="space-y-6 animate-fade-in">
      {!embedded && (
        <DataScreenHeader
          icon={<FileText className="h-5 w-5 text-white" />}
          iconClassName="from-emerald-600 to-teal-700 shadow-emerald-600/20"
          title={<>Reportes Regulatorios <span className="text-primary">(ICA / SENA)</span></>}
          description="Genera y descarga los documentos legales requeridos para el cumplimiento normativo de tu finca"
        />
      )}

      <Tabs defaultValue="exports" className="space-y-6">
        <TabsList className="w-full sm:w-auto grid grid-cols-2 sm:inline-flex gap-1.5 h-auto p-1.5 bg-muted/60 rounded-2xl border border-border/50">
          <TabsTrigger
            value="exports"
            className="min-h-[44px] gap-2 rounded-xl px-4 text-xs sm:text-sm font-bold data-[state=active]:bg-card data-[state=active]:text-foreground data-[state=active]:shadow-sm"
          >
            <FileSpreadsheet className="h-4 w-4 shrink-0" />
            <span>Reportes y exportaciones</span>
          </TabsTrigger>
          <TabsTrigger
            value="compliance"
            className="min-h-[44px] gap-2 rounded-xl px-4 text-xs sm:text-sm font-bold data-[state=active]:bg-card data-[state=active]:text-foreground data-[state=active]:shadow-sm"
          >
            <ShieldCheck className="h-4 w-4 shrink-0" />
            <span>Cumplimiento SINIGAN V6</span>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="exports" className="mt-0 space-y-6 focus-visible:outline-none">
      <Card className="bg-card shadow-sm border border-border/80 rounded-2xl overflow-hidden mb-6">
        <div className="bg-muted/30 p-5 md:p-6 flex flex-col md:flex-row md:items-center justify-between gap-6 border-b border-border/50">
          <div>
            <div className="flex items-center gap-2 mb-1.5">
              <div className="bg-primary/10 p-2 rounded-xl">
                <Calendar className="h-5 w-5 text-primary" />
              </div>
              <CardTitle className="text-lg sm:text-xl font-bold">Filtros de Período</CardTitle>
            </div>
            <CardDescription className="text-xs sm:text-sm">
              Selecciona el rango de fechas para generar y acotar los reportes oficiales.
            </CardDescription>
          </div>
          <div className="flex flex-col sm:flex-row items-center gap-4 w-full md:w-auto bg-background/60 p-3 rounded-xl border border-border/50">
            <div className="flex items-center gap-3 w-full sm:w-auto">
              <Label htmlFor="date-from" className="text-xs sm:text-sm font-semibold text-muted-foreground">
                Desde
              </Label>
              <Input
                id="date-from"
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                className="bg-background shadow-sm border-border/80 w-full sm:w-[160px] min-h-[44px] sm:h-9 text-xs sm:text-sm"
              />
            </div>
            <div className="hidden sm:block w-px h-8 bg-border"></div>
            <div className="flex items-center gap-3 w-full sm:w-auto">
              <Label htmlFor="date-to" className="text-xs sm:text-sm font-semibold text-muted-foreground">
                Hasta
              </Label>
              <Input
                id="date-to"
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                className="bg-background shadow-sm border-border/80 w-full sm:w-[160px] min-h-[44px] sm:h-9 text-xs sm:text-sm"
              />
            </div>
          </div>
        </div>
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
        {reports.map((report) => (
          <Card
            key={report.id}
            className="flex flex-col bg-card shadow-sm hover:shadow-md transition-all duration-300 border border-border/70 rounded-2xl group overflow-hidden"
          >
            <CardHeader className="p-5 sm:p-6 pb-4">
              <div className={`w-12 h-12 rounded-xl ${report.color} flex items-center justify-center mb-4 group-hover:scale-105 transition-transform duration-200 shadow-sm border border-black/5 dark:border-white/5`}>
                {report.icon}
              </div>
              <CardTitle className="text-lg font-bold tracking-tight mb-1">{report.title}</CardTitle>
              <CardDescription className="min-h-[48px] text-xs leading-relaxed text-muted-foreground">
                {report.description}
              </CardDescription>
            </CardHeader>
            <CardContent className="px-5 sm:px-6 py-0 flex-1">
              <div className="text-xs text-muted-foreground space-y-1.5 p-3.5 bg-muted/30 rounded-xl border border-border/50">
                <p className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-primary" />
                  {report.supportsSiniganV6
                    ? 'Formatos: CSV / PDF estándar y SINIGAN V6 (CSV / XLSX)'
                    : 'Formatos disponibles: CSV / PDF'}
                </p>
                <p className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-primary" />
                  Fuente: Registros sanitarios de la finca
                </p>
              </div>
            </CardContent>
            <CardFooter className="p-5 sm:p-6 pt-5 flex flex-col gap-2.5">
              <div className="flex w-full gap-3">
                <Button
                  className="flex-1 gap-2 bg-background hover:bg-muted border border-border shadow-sm text-xs font-semibold min-h-[44px]"
                  onClick={() => handleDownload(report.id, 'csv')}
                  disabled={loadingKey !== null}
                  variant="outline"
                >
                  {loadingKey === `${report.id}-standard-csv` ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <FileDown className="h-3.5 w-3.5 text-muted-foreground" />
                  )}
                  CSV
                </Button>
                <Button
                  className="flex-1 gap-2 shadow-sm text-xs font-bold min-h-[44px]"
                  onClick={() => handleDownload(report.id, 'pdf')}
                  disabled={loadingKey !== null}
                >
                  {loadingKey === `${report.id}-standard-pdf` ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <FilePdf className="h-3.5 w-3.5" />
                  )}
                  PDF
                </Button>
              </div>
              {report.supportsSiniganV6 && (
                <div className="flex w-full gap-2 pt-1 border-t border-border/50">
                  <Button
                    className="flex-1 gap-1.5 text-[11px] font-bold min-h-[44px] border-emerald-500/40 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/40"
                    onClick={() => handleDownload(report.id, 'csv', 'sinigan_v6')}
                    disabled={loadingKey !== null}
                    variant="outline"
                    aria-label={`Exportar ${report.title} en formato SINIGAN V6 CSV`}
                  >
                    {loadingKey === `${report.id}-sinigan_v6-csv` ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <FileSpreadsheet className="h-3.5 w-3.5" />
                    )}
                    SINIGAN V6 CSV
                  </Button>
                  <Button
                    className="flex-1 gap-1.5 text-[11px] font-bold min-h-[44px] bg-emerald-600 hover:bg-emerald-700 text-white"
                    onClick={() => handleDownload(report.id, 'xlsx', 'sinigan_v6')}
                    disabled={loadingKey !== null}
                    aria-label={`Exportar ${report.title} en formato SINIGAN V6 XLSX`}
                  >
                    {loadingKey === `${report.id}-sinigan_v6-xlsx` ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <FileSpreadsheet className="h-3.5 w-3.5" />
                    )}
                    SINIGAN V6 XLSX
                  </Button>
                </div>
              )}
            </CardFooter>
          </Card>
        ))}
      </div>

      <Card className="bg-card/40 border border-dashed border-border/70 rounded-2xl">
        <CardContent className="p-5 sm:p-6 flex items-center gap-4">
          <div className="bg-primary/10 p-3 rounded-xl shrink-0">
            <ShieldCheck className="h-6 w-6 text-primary" />
          </div>
          <div>
            <h4 className="font-bold text-sm text-foreground">Sincronización Sanitaria Oficial</h4>
            <p className="text-xs text-muted-foreground mt-0.5">
              Estos reportes están sincronizados directamente con la base de datos de la finca.
              Asegúrate de que las vacunaciones, traslados y novedades estén registrados antes de exportar los documentos de control.
            </p>
          </div>
        </CardContent>
      </Card>
        </TabsContent>

        <TabsContent value="compliance" className="mt-0 focus-visible:outline-none">
          <RegulatoryCompliancePanel />
        </TabsContent>
      </Tabs>
    </div>
  );
};
