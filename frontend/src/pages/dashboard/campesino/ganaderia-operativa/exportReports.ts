import { apiClient } from '@/shared/api/client';
import { getTodayColombia } from '@/shared/utils/dateUtils';
import { getPdfEngine } from '@/shared/utils/pdfExport';
import { ACTIVITY_LABELS } from './helpers';
import type { GanaderiaStats, ShowToastFn, UnifiedRecord } from './types';

export async function downloadAnimalHealthReport(
  animalId: number,
  record: string,
): Promise<void> {
  const response = await apiClient.get(
    `/exports/animal/${animalId}/health-report.pdf`,
    { responseType: 'blob' } as any,
  );
  const blob = (response as any).data;
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', `ficha_${record}_${getTodayColombia()}.pdf`);
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
}

export function exportActivitiesToCSV(
  filteredRecords: UnifiedRecord[],
  showToast: ShowToastFn,
): void {
  if (filteredRecords.length === 0) {
    showToast('No hay registros para exportar', 'warning');
    return;
  }

  const headers = [
    'Fecha',
    'Registro Animal',
    'Tipo Actividad',
    'Detalle/Línea',
    'Observaciones',
  ];
  const rows = filteredRecords.map((record) => [
    record.date,
    `"${record.animalLabel.replace(/"/g, '""')}"`,
    `"${ACTIVITY_LABELS[record.type]}"`,
    `"${record.details.replace(/"/g, '""')}"`,
    `"${(record.notes || '').replace(/"/g, '""')}"`,
  ]);

  const csvContent =
    '\uFEFF' + [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute(
    'download',
    `VillaLuz_Actividades_Ganaderas_${getTodayColombia()}.csv`,
  );
  link.style.visibility = 'hidden';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
  showToast('Reporte CSV descargado con éxito', 'success');
}

function drawPdfHeader(doc: any, count: number): void {
  doc.setFillColor(16, 185, 129);
  doc.rect(0, 0, 210, 32, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.setTextColor(255, 255, 255);
  doc.text('HACIENDA VILLA LUZ', 15, 14);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(209, 250, 229);
  doc.text('REPORTE OPERATIVO CONSOLIDADO • GANADERÍA', 15, 20);

  const todayStr = new Date().toLocaleDateString('es-CO', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
  doc.setFontSize(8);
  doc.setTextColor(167, 243, 208);
  doc.text(`Generado: ${todayStr}`, 15, 26);

  doc.setFillColor(255, 255, 255, 0.15);
  doc.roundedRect(155, 6, 40, 20, 2, 2, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(8);
  doc.setFont('helvetica', 'bold');
  doc.text('REGISTROS FILTRADOS', 158, 12);
  doc.setFontSize(12);
  doc.text(`${count} ACTIVIDADES`, 158, 20);
}

function drawPdfSummaryCards(doc: any, stats: GanaderiaStats): void {
  doc.setTextColor(31, 41, 55);
  doc.setFontSize(10);
  doc.setFont('helvetica', 'bold');
  doc.text('RESUMEN DE OPERACIÓN', 15, 42);

  const cardWidth = 42;
  const cardHeight = 15;
  const startY = 46;
  const cardGap = 6;
  const cards = [
    ['Producción Leche', `${stats.milkTotal} Litros`],
    ['Enfermos Activos', `${stats.activeDiseases} Casos`],
    ['Traslados de Ganado', `${stats.transfersCount} Movs`],
    ['Tratamientos', `${stats.treatmentsCount} Aplicados`],
  ];

  cards.forEach(([title, value], idx) => {
    const x = 15 + (cardWidth + cardGap) * idx;
    doc.setFillColor(243, 244, 246);
    doc.setDrawColor(229, 231, 235);
    doc.roundedRect(x, startY, cardWidth, cardHeight, 1.5, 1.5, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7);
    doc.setTextColor(107, 114, 128);
    doc.text(title.toUpperCase(), x + 4, startY + 4.5);

    doc.setFontSize(10);
    doc.setTextColor(16, 185, 129);
    doc.text(value, x + 4, startY + 10.5);
  });
}

export async function exportActivitiesToPDF(
  filteredRecords: UnifiedRecord[],
  stats: GanaderiaStats,
  showToast: ShowToastFn,
): Promise<void> {
  if (filteredRecords.length === 0) {
    showToast('No hay registros para exportar', 'warning');
    return;
  }

  const { jsPDF, autoTable } = await getPdfEngine();
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  drawPdfHeader(doc, filteredRecords.length);
  drawPdfSummaryCards(doc, stats);

  const tableRows = filteredRecords.map((record) => [
    record.date,
    record.animalLabel,
    ACTIVITY_LABELS[record.type],
    record.details,
    record.notes || '---',
  ]);

  try {
    const runAutoTable = (docObj: any, options: any) => {
      if (typeof autoTable === 'function') autoTable(docObj, options);
      else if (typeof (autoTable as any).default === 'function') {
        (autoTable as any).default(docObj, options);
      }
    };

    runAutoTable(doc, {
      startY: 68,
      head: [['Fecha', 'Vaca/Animal', 'Actividad', 'Detalle', 'Observaciones']],
      body: tableRows,
      theme: 'grid',
      headStyles: {
        fillColor: [16, 185, 129],
        textColor: [255, 255, 255],
        fontSize: 8.5,
        fontStyle: 'bold',
      },
      columnStyles: {
        0: { cellWidth: 22 },
        1: { cellWidth: 42, fontStyle: 'bold' },
        2: { cellWidth: 25 },
        3: { cellWidth: 50 },
      },
      styles: { fontSize: 8, cellPadding: 2 },
      margin: { left: 15, right: 15 },
      didDrawPage: (data: any) => {
        const pageCount = doc.getNumberOfPages();
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7.5);
        doc.setTextColor(156, 163, 175);
        doc.line(15, 282, 195, 282);
        doc.text('Hacienda Villa Luz • Sistema Campesino Digital', 15, 287);
        const pageLabel = `Página ${data.pageNumber} de ${pageCount}`;
        doc.text(pageLabel, 195 - doc.getTextWidth(pageLabel), 287);
      },
    });

    let finalY = (doc as any).lastAutoTable.finalY + 15;
    if (finalY > 240) {
      doc.addPage();
      finalY = 25;
    }

    doc.setDrawColor(209, 213, 219);
    doc.line(20, finalY + 12, 80, finalY + 12);
    doc.line(130, finalY + 12, 190, finalY + 12);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(55, 65, 81);
    doc.text('Firma del Capataz / Campesino', 20, finalY + 16);
    doc.text('Firma del Veterinario / Administrador', 130, finalY + 16);

    doc.save(`VillaLuz_ReporteOperativo_${getTodayColombia()}.pdf`);
    showToast('Reporte PDF descargado con éxito', 'success');
  } catch (err) {
    console.error(err);
    showToast('Error al compilar el PDF', 'error');
  }
}
