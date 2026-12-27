import { formatSexLabel } from './constants';

export type AutoTableRunner = (docObj: any, options: any) => void;

interface PdfSectionContext {
  doc: any;
  runAutoTable: AutoTableRunner;
  startY: number;
}

const ensureSpace = (ctx: PdfSectionContext): number => {
  if (ctx.startY > 235) {
    ctx.doc.addPage();
    return 30;
  }
  return ctx.startY;
};

const drawSectionTitle = (doc: any, title: string, y: number): number => {
  doc.setFontSize(11);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(22, 78, 38);
  doc.text(title, 14, y);
  return y + 5;
};

const lastTableEndY = (doc: any, fallbackY: number, offset = 10): number =>
  ((doc as any).lastAutoTable?.finalY ?? fallbackY) + offset;

export const renderSummaryPdfSection = (
  ctx: PdfSectionContext,
  summary: Record<string, any>
): number => {
  if (Object.keys(summary).length === 0) return ctx.startY;
  const y = drawSectionTitle(ctx.doc, '1. Resumen Ejecutivo de Indicadores Clave', ctx.startY);
  const body = Object.entries(summary).map(([key, val]) => [
    key.replace(/_/g, ' ').toUpperCase(),
    typeof val === 'number'
      ? key.includes('cop') ||
        key.includes('costo') ||
        key.includes('precio') ||
        key.includes('balance') ||
        key.includes('ingreso') ||
        key.includes('gasto')
        ? `$ ${val.toLocaleString('es-CO')}`
        : val.toLocaleString('es-CO', { maximumFractionDigits: 1 })
      : String(val),
  ]);

  ctx.runAutoTable(ctx.doc, {
    startY: y,
    head: [['Indicador Operativo / Biológico', 'Valor Medido']],
    body,
    headStyles: { fillColor: [22, 78, 38], textColor: [255, 255, 255], fontSize: 8.5, fontStyle: 'bold', halign: 'left' },
    columnStyles: { 0: { cellWidth: 120, fontStyle: 'bold' }, 1: { cellWidth: 62, halign: 'right' } },
    styles: { fontSize: 8, cellPadding: 2.2 },
    theme: 'striped',
    margin: { left: 14, right: 14 },
  });
  return lastTableEndY(ctx.doc, y);
};

export const renderAnimalsAndBreedsPdfSections = (
  ctx: PdfSectionContext,
  details: Record<string, any>
): number => {
  let currentY = ctx.startY;

  if (details.inventario_animales) {
    currentY = ensureSpace({ ...ctx, startY: currentY });
    currentY = drawSectionTitle(ctx.doc, '2. Distribución y Demografía del Ganado', currentY);
    const estadoRows = Object.entries(details.inventario_animales.estados || {}).map(
      ([state, qty]: [string, any]) => [state.toUpperCase(), Number(qty).toLocaleString('es-CO')]
    );
    ctx.runAutoTable(ctx.doc, {
      startY: currentY,
      head: [['Estado del Animal', 'Cantidad Registrada']],
      body: estadoRows,
      headStyles: { fillColor: [30, 41, 59], halign: 'left' },
      columnStyles: { 0: { cellWidth: 120 }, 1: { cellWidth: 62, halign: 'right', fontStyle: 'bold' } },
      styles: { fontSize: 8, cellPadding: 2 },
      theme: 'grid',
      margin: { left: 14, right: 14 },
    });
    currentY = lastTableEndY(ctx.doc, currentY, 8);

    const sexoRows = Object.entries(details.inventario_animales.sexo || {}).map(
      ([sex, qty]: [string, any]) => [formatSexLabel(sex).toUpperCase(), Number(qty).toLocaleString('es-CO')]
    );
    ctx.runAutoTable(ctx.doc, {
      startY: currentY,
      head: [['Distribución por Sexo', 'Cabezas Activas']],
      body: sexoRows,
      headStyles: { fillColor: [14, 165, 233], halign: 'left' },
      columnStyles: { 0: { cellWidth: 120 }, 1: { cellWidth: 62, halign: 'right', fontStyle: 'bold' } },
      styles: { fontSize: 8, cellPadding: 2 },
      theme: 'grid',
      margin: { left: 14, right: 14 },
    });
    currentY = lastTableEndY(ctx.doc, currentY);
  }

  if (details.distribucion_razas && Object.keys(details.distribucion_razas).length > 0) {
    currentY = ensureSpace({ ...ctx, startY: currentY });
    currentY = drawSectionTitle(ctx.doc, '3. Distribución por Razas Predominantes', currentY);
    const breedRows = Object.entries(details.distribucion_razas).map(
      ([breed, qty]: [string, any]) => [breed.toUpperCase(), Number(qty).toLocaleString('es-CO')]
    );
    ctx.runAutoTable(ctx.doc, {
      startY: currentY,
      head: [['Raza del Ganado', 'Cantidad de Cabezas']],
      body: breedRows,
      headStyles: { fillColor: [109, 40, 217], halign: 'left' },
      columnStyles: { 0: { cellWidth: 120 }, 1: { cellWidth: 62, halign: 'right', fontStyle: 'bold' } },
      styles: { fontSize: 8, cellPadding: 2 },
      theme: 'striped',
      margin: { left: 14, right: 14 },
    });
    currentY = lastTableEndY(ctx.doc, currentY);
  }

  return currentY;
};

export const renderHealthAndBiometricsPdfSections = (
  ctx: PdfSectionContext,
  details: Record<string, any>
): number => {
  let currentY = ctx.startY;

  if (details.historial_salud) {
    currentY = ensureSpace({ ...ctx, startY: currentY });
    currentY = drawSectionTitle(ctx.doc, '4. Historial Sanitario e Intervenciones Médicas', currentY);
    const saludRows = (details.historial_salud.ultimos_tratamientos || []).map((t: any) => [
      t.fecha || '-',
      t.descripcion || 'Tratamiento',
      t.dosis || '-',
      t.observaciones || 'Sin observaciones',
    ]);
    ctx.runAutoTable(ctx.doc, {
      startY: currentY,
      head: [['Fecha', 'Descripción del Tratamiento', 'Dosis', 'Observaciones']],
      body: saludRows.length > 0 ? saludRows : [['-', 'Sin tratamientos en el periodo', '-', '-']],
      headStyles: { fillColor: [5, 150, 105], halign: 'center' },
      columnStyles: { 0: { cellWidth: 26, halign: 'center' }, 1: { cellWidth: 54 }, 2: { cellWidth: 28, halign: 'center' }, 3: { cellWidth: 74 } },
      styles: { fontSize: 7.8, cellPadding: 2 },
      theme: 'striped',
      margin: { left: 14, right: 14 },
    });
    currentY = lastTableEndY(ctx.doc, currentY);
  }

  if (details.produccion_y_biometria) {
    currentY = ensureSpace({ ...ctx, startY: currentY });
    currentY = drawSectionTitle(ctx.doc, '5. Controles Biométricos y Pesaje Corporal', currentY);
    const pesoRows = (details.produccion_y_biometria.ultimos_controles || []).map((c: any) => [
      c.fecha || '-',
      `${Number(c.peso_kg || 0).toLocaleString('es-CO', { maximumFractionDigits: 1 })} kg`,
      c.altura_cm ? `${c.altura_cm} cm` : '-',
      c.estado_salud || 'Bueno',
    ]);
    ctx.runAutoTable(ctx.doc, {
      startY: currentY,
      head: [['Fecha Control', 'Peso Corporal', 'Altura', 'Estado de Salud']],
      body: pesoRows.length > 0 ? pesoRows : [['-', 'Sin controles en el periodo', '-', '-']],
      headStyles: { fillColor: [217, 119, 6], halign: 'center' },
      columnStyles: { 0: { cellWidth: 32, halign: 'center' }, 1: { cellWidth: 45, halign: 'right', fontStyle: 'bold' }, 2: { cellWidth: 45, halign: 'center' }, 3: { cellWidth: 60, halign: 'center' } },
      styles: { fontSize: 8, cellPadding: 2 },
      theme: 'striped',
      margin: { left: 14, right: 14 },
    });
    currentY = lastTableEndY(ctx.doc, currentY);
  }

  return currentY;
};

export const renderOperationsPdfSections = (
  ctx: PdfSectionContext,
  details: Record<string, any>
): number => {
  let currentY = ctx.startY;

  if (details.gestion_potreros) {
    currentY = ensureSpace({ ...ctx, startY: currentY });
    currentY = drawSectionTitle(ctx.doc, '6. Estado e Infraestructura de Potreros', currentY);
    const potreroRows = (details.gestion_potreros.potreros || []).map((p: any) => [
      p.nombre || 'Potrero',
      p.ubicacion || 'Sector Principal',
      `${p.area_ha || 0} ha`,
      `${p.capacidad_cabezas || 0} cabezas`,
      p.estado || 'Activo',
    ]);
    ctx.runAutoTable(ctx.doc, {
      startY: currentY,
      head: [['Potrero', 'Ubicación', 'Área', 'Capacidad Máx.', 'Estado Actual']],
      body: potreroRows.length > 0 ? potreroRows : [['-', '-', '-', '-', '-']],
      headStyles: { fillColor: [16, 185, 129], halign: 'center' },
      columnStyles: { 0: { cellWidth: 40 }, 1: { cellWidth: 45 }, 2: { cellWidth: 30, halign: 'right' }, 3: { cellWidth: 35, halign: 'right' }, 4: { cellWidth: 32, halign: 'center' } },
      styles: { fontSize: 8, cellPadding: 2 },
      theme: 'striped',
      margin: { left: 14, right: 14 },
    });
    currentY = lastTableEndY(ctx.doc, currentY);
  }

  if (details.finanzas_y_economia) {
    currentY = ensureSpace({ ...ctx, startY: currentY });
    currentY = drawSectionTitle(ctx.doc, '7. Balance Financiero y Transacciones Recientes', currentY);
    const finRows = (details.finanzas_y_economia.ultimos_movimientos || []).map((f: any) => [
      f.fecha || '-',
      f.tipo || 'Movimiento',
      f.categoria || 'General',
      `$ ${Number(f.monto || 0).toLocaleString('es-CO', { minimumFractionDigits: 2 })}`,
      f.descripcion || 'Sin descripción',
    ]);
    ctx.runAutoTable(ctx.doc, {
      startY: currentY,
      head: [['Fecha', 'Tipo', 'Categoría', 'Monto', 'Descripción']],
      body: finRows.length > 0 ? finRows : [['-', '-', '-', '-', '-']],
      headStyles: { fillColor: [79, 70, 229], halign: 'center' },
      columnStyles: { 0: { cellWidth: 26, halign: 'center' }, 1: { cellWidth: 24, halign: 'center' }, 2: { cellWidth: 36 }, 3: { cellWidth: 36, halign: 'right', fontStyle: 'bold' }, 4: { cellWidth: 60 } },
      styles: { fontSize: 8, cellPadding: 2 },
      theme: 'striped',
      margin: { left: 14, right: 14 },
    });
    currentY = lastTableEndY(ctx.doc, currentY);
  }

  if (details.produccion_lechera) {
    currentY = ensureSpace({ ...ctx, startY: currentY });
    currentY = drawSectionTitle(ctx.doc, '8. Producción Lechera y Ordeños del Período', currentY);
    const milkRows = (details.produccion_lechera.ultimos_ordenos || []).map((m: any) => [
      m.fecha || '-',
      m.jornada || 'Mañana',
      `${Number(m.litros || 0).toLocaleString('es-CO', { maximumFractionDigits: 1 })} L`,
      m.observaciones || 'Sin observaciones',
    ]);
    ctx.runAutoTable(ctx.doc, {
      startY: currentY,
      head: [['Fecha Ordeño', 'Jornada', 'Litros Producidos', 'Observaciones']],
      body: milkRows.length > 0 ? milkRows : [['-', '-', '-', '-']],
      headStyles: { fillColor: [2, 132, 199], halign: 'center' },
      columnStyles: { 0: { cellWidth: 34, halign: 'center' }, 1: { cellWidth: 34, halign: 'center' }, 2: { cellWidth: 44, halign: 'right', fontStyle: 'bold' }, 3: { cellWidth: 70 } },
      styles: { fontSize: 8, cellPadding: 2 },
      theme: 'striped',
      margin: { left: 14, right: 14 },
    });
    currentY = lastTableEndY(ctx.doc, currentY);
  }

  if (details.inventario_insumos) {
    currentY = ensureSpace({ ...ctx, startY: currentY });
    currentY = drawSectionTitle(ctx.doc, '9. Inventario de Insumos, Medicamentos y Existencias', currentY);
    const inventoryRows = (details.inventario_insumos.lotes || []).map((lot: any) => [
      lot.producto || 'Insumo',
      lot.lote || 'S/N',
      `${lot.cantidad} ${lot.unidad || 'uds'}`,
      lot.vencimiento || 'No registra',
      lot.estado || 'Disponible',
    ]);
    ctx.runAutoTable(ctx.doc, {
      startY: currentY,
      head: [['Producto / Medicamento', 'Lote', 'Stock Actual', 'Vencimiento', 'Estado']],
      body: inventoryRows.length > 0 ? inventoryRows : [['-', '-', '-', '-', '-']],
      headStyles: { fillColor: [13, 148, 136], halign: 'center' },
      columnStyles: { 0: { cellWidth: 55 }, 1: { cellWidth: 30, halign: 'center' }, 2: { cellWidth: 35, halign: 'right', fontStyle: 'bold' }, 3: { cellWidth: 32, halign: 'center' }, 4: { cellWidth: 30, halign: 'center' } },
      styles: { fontSize: 8, cellPadding: 2 },
      theme: 'striped',
      margin: { left: 14, right: 14 },
    });
    currentY = lastTableEndY(ctx.doc, currentY);
  }

  return currentY;
};
