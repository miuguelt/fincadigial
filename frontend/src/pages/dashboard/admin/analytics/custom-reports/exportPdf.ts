import { getPdfEngine } from '@/shared/utils/pdfExport';
import {
  customMetricsOptions,
  groupByOptions,
  periodOptions,
  type ReportConfig,
} from './constants';
import {
  renderAnimalsAndBreedsPdfSections,
  renderHealthAndBiometricsPdfSections,
  renderOperationsPdfSections,
  renderSummaryPdfSection,
  type AutoTableRunner,
} from './exportPdfSections';

export const downloadReportPDF = async (data: any, config: ReportConfig): Promise<void> => {
  if (!data) return;
  const report = data.report || {};
  const summary = report.summary || {};
  const details = report.details || {};
  const metadata = data.metadata || {};

  const { jsPDF, autoTable } = await getPdfEngine();
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

  const runAutoTable: AutoTableRunner = (docObj, options) => {
    try {
      if (typeof autoTable === 'function') autoTable(docObj, options);
      else if (typeof (autoTable as any).default === 'function') {
        (autoTable as any).default(docObj, options);
      }
    } catch (e) {
      console.error('AutoTable error:', e);
    }
  };

  // Banner institucional
  doc.setFillColor(22, 78, 38);
  doc.rect(0, 0, 210, 32, 'F');
  doc.setFillColor(46, 125, 50);
  doc.rect(0, 32, 210, 2.5, 'F');

  doc.setFontSize(18);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(255, 255, 255);
  doc.text('HACIENDA VILLA LUZ', 14, 13);

  doc.setFontSize(8.5);
  doc.setTextColor(200, 230, 201);
  doc.text('SISTEMA DE GESTIÓN GANADERA • REPORTE ANALÍTICO PERSONALIZADO', 14, 20);

  const nowStr = new Date(metadata.generated_at || new Date()).toLocaleString('es-CO', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  doc.setFontSize(10.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(255, 255, 255);
  doc.text('INTELIGENCIA OPERATIVA', 196, 13, { align: 'right' });

  doc.setFontSize(8);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(200, 230, 201);
  doc.text(`Emisión: ${nowStr}`, 196, 20, { align: 'right' });
  doc.text(`Generado por: ${metadata.user || 'Administrador'}`, 196, 26, { align: 'right' });

  // Metadatos y parámetros
  const metaY = 39;
  doc.setFillColor(248, 251, 248);
  doc.setDrawColor(200, 220, 200);
  doc.setLineWidth(0.3);
  doc.rect(14, metaY, 182, 16, 'DF');

  doc.setFontSize(8);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(71, 85, 105);
  doc.text('PARÁMETROS DEL ANÁLISIS:', 18, metaY + 5);

  doc.setFont('helvetica', 'normal');
  doc.setTextColor(30, 41, 59);
  const periodLabel = periodOptions.find((p) => p.value === config.period)?.label || 'Personalizado';
  const metricsLabel = config.metrics
    .map((m) => customMetricsOptions.find((o) => o.value === m)?.label || m)
    .join(', ');
  const groupsLabel =
    config.groupBy.length > 0
      ? config.groupBy.map((g) => groupByOptions.find((o) => o.value === g)?.label || g).join(', ')
      : 'Ninguna';

  doc.text(`Período: ${periodLabel}  |  Métricas: ${metricsLabel}`, 18, metaY + 10.5);
  doc.text(`Agrupaciones activas: ${groupsLabel}`, 18, metaY + 14.5);

  let currentY = metaY + 22;
  currentY = renderSummaryPdfSection({ doc, runAutoTable, startY: currentY }, summary);
  currentY = renderAnimalsAndBreedsPdfSections({ doc, runAutoTable, startY: currentY }, details);
  currentY = renderHealthAndBiometricsPdfSections({ doc, runAutoTable, startY: currentY }, details);
  renderOperationsPdfSections({ doc, runAutoTable, startY: currentY }, details);

  // Pie de página
  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(140, 140, 140);
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.3);
    doc.line(14, 284, 196, 284);
    doc.text('Hacienda Villa Luz • Sistema de Inteligencia y Gestión Ganadera', 14, 289);
    doc.text(`Página ${i} de ${totalPages}`, 196, 289, { align: 'right' });
  }

  doc.save(`VillaLuz_ReporteAnalitico_${new Date().toISOString().split('T')[0]}.pdf`);
};
