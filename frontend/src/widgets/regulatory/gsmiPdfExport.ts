import { getPdfEngine } from '@/shared/utils/pdfExport';
import { getAnimalIdentityMeta } from './gsmiHelpers';
import type {
  GSMIAnimalCategories,
  GSMIDestinationValues,
} from './gsmI.types';

export interface GSMIPdfPayload {
  fincaName: string;
  fincaRspp: string;
  originMunicipality?: string;
  originHolder?: string;
  destination: GSMIDestinationValues;
  selectedAnimals: any[];
  categories: GSMIAnimalCategories;
  totalSelectedWeight: number;
  activeWithdrawals: Map<number, string>;
}

const textOrBlank = (value?: string): string =>
  value && value.trim().length > 0 ? value.trim() : 'Sin registrar';

export async function generateGSMIPrepPdf(
  payload: GSMIPdfPayload,
): Promise<void> {
  const {
    fincaName,
    fincaRspp,
    originMunicipality,
    originHolder,
    destination,
    selectedAnimals,
    categories,
    totalSelectedWeight,
    activeWithdrawals,
  } = payload;

  const { jsPDF, autoTable } = await getPdfEngine();
  const doc = new jsPDF() as any;

  doc.setFillColor(22, 101, 52);
  doc.rect(0, 0, 210, 32, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.text('HOJA DE PREPARACIÓN GSMI (SINIGAN V6 / ICA)', 105, 13, {
    align: 'center',
  });
  doc.setFontSize(9.5);
  doc.setFont('helvetica', 'normal');
  doc.text(
    'BORRADOR INTERNO — NO VÁLIDA COMO GUÍA OFICIAL DE MOVILIZACIÓN',
    105,
    21,
    { align: 'center' },
  );
  doc.setFontSize(8);
  doc.text(
    `Fecha prevista: ${textOrBlank(destination.movementDate)}`,
    105,
    27,
    { align: 'center' },
  );

  doc.setTextColor(0, 0, 0);
  autoTable(doc, {
    startY: 36,
    head: [['1. PREDIO ORIGEN', '2. PREDIO DESTINO']],
    body: [
      [
        [
          `Nombre: ${textOrBlank(fincaName)}`,
          `RSPP (12 dígitos): ${textOrBlank(fincaRspp)}`,
          `DANE municipio: ${textOrBlank(originMunicipality)}`,
          `Titular: ${textOrBlank(originHolder)}`,
        ].join('\n'),
        [
          `Nombre: ${textOrBlank(destination.name)}`,
          `RSPP destino: ${textOrBlank(destination.dane)}`,
          `Municipio: ${textOrBlank(destination.municipality)}`,
          `Receptor: ${textOrBlank(destination.receiverName)} (${textOrBlank(destination.receiverId)})`,
          `Bono de venta: ${textOrBlank(destination.bonoVentaNumero)}`,
        ].join('\n'),
      ],
    ],
    theme: 'grid',
    headStyles: {
      fillColor: [240, 253, 244],
      textColor: [22, 101, 52],
      fontStyle: 'bold',
    },
    styles: { fontSize: 8.5, cellPadding: 3 },
  });

  autoTable(doc, {
    startY: (doc as any).lastAutoTable.finalY + 3,
    head: [['3. INFORMACIÓN DEL TRANSPORTE TERRESTRE']],
    body: [
      [
        `Placa: ${textOrBlank(destination.truckPlate)}   |   Conductor: ${textOrBlank(destination.driverName)}   |   Documento: ${textOrBlank(destination.driverId)}   |   Fecha: ${textOrBlank(destination.movementDate)}`,
      ],
    ],
    theme: 'grid',
    headStyles: {
      fillColor: [241, 245, 249],
      textColor: [15, 23, 42],
      fontStyle: 'bold',
    },
    styles: { fontSize: 8.5, cellPadding: 3 },
  });

  const categoryRows = Object.entries(categories)
    .filter(([, data]) => data.count > 0)
    .map(([category, data]) => [
      category,
      String(data.count),
      `${data.weightSum.toLocaleString('es-CO')} kg`,
      `${data.count > 0 ? Math.round(data.weightSum / data.count) : 0} kg`,
    ]);
  categoryRows.push([
    'TOTAL LOTE PREPARADO',
    String(selectedAnimals.length),
    `${totalSelectedWeight.toLocaleString('es-CO')} kg`,
    `${selectedAnimals.length > 0 ? Math.round(totalSelectedWeight / selectedAnimals.length) : 0} kg`,
  ]);

  autoTable(doc, {
    startY: (doc as any).lastAutoTable.finalY + 3,
    head: [['CATEGORÍA ZOOTÉCNICA', 'CANTIDAD', 'PESO TOTAL', 'PESO PROMEDIO']],
    body: categoryRows,
    theme: 'striped',
    headStyles: {
      fillColor: [22, 101, 52],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
    },
    styles: { fontSize: 8, cellPadding: 2 },
  });

  const animalRows = selectedAnimals.map((animal, index) => {
    const identity = getAnimalIdentityMeta(animal);
    const withdrawalDate = activeWithdrawals.get(Number(animal.id));
    return [
      String(index + 1),
      animal.record || `#${animal.id}`,
      identity.code || 'Sin DIN',
      identity.label,
      animal.sex || 'Sin dato',
      animal.weight ? `${animal.weight} kg` : 'S/P',
      withdrawalDate ? `Retiro hasta ${withdrawalDate}` : 'Sin alerta registrada',
    ];
  });

  autoTable(doc, {
    startY: (doc as any).lastAutoTable.finalY + 3,
    head: [
      ['N°', 'CHAPETA INTERNA', 'DIN / SINIGAN', 'ESTADO ICA', 'SEXO', 'PESO', 'RETIRO'],
    ],
    body: animalRows,
    theme: 'grid',
    headStyles: {
      fillColor: [30, 41, 59],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
    },
    styles: { fontSize: 7.2, cellPadding: 1.5 },
  });

  const finalY = Math.min((doc as any).lastAutoTable.finalY + 15, 270);
  doc.setFontSize(8);
  doc.setFont('helvetica', 'bold');
  doc.text('__________________________________', 25, finalY);
  doc.text('FIRMA RESPONSABLE DEL PREDIO', 25, finalY + 4);
  doc.text('Doc. ___________________________', 25, finalY + 8);
  doc.text('__________________________________', 125, finalY);
  doc.text('FIRMA CONDUCTOR / TRANSPORTADOR', 125, finalY + 4);
  doc.text(`Doc. ${destination.driverId.trim() || '___________________________'}`, 125, finalY + 8);

  const safeFarm = (fincaName || 'predio')
    .trim()
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '');
  doc.save(
    `Hoja_Preparacion_GSMI_${safeFarm || 'predio'}_${destination.movementDate || 'sin_fecha'}.pdf`,
  );
}
