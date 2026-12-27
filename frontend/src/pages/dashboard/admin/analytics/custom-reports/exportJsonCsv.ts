export const downloadReportJSON = (data: unknown): void => {
  if (!data) return;
  const dataStr = JSON.stringify(data, null, 2);
  const dataUri = 'data:application/json;charset=utf-8,' + encodeURIComponent(dataStr);
  const exportFileDefaultName = `reporte-${new Date().toISOString().split('T')[0]}.json`;
  const linkElement = document.createElement('a');
  linkElement.setAttribute('href', dataUri);
  linkElement.setAttribute('download', exportFileDefaultName);
  linkElement.click();
};

const csvEscape = (value: unknown): string => `"${String(value ?? '').replace(/"/g, '""')}"`;

const flattenObject = (obj: Record<string, unknown>, rows: string[][], prefix = ''): void => {
  for (const [key, value] of Object.entries(obj)) {
    if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
      flattenObject(value as Record<string, unknown>, rows, `${prefix}${key}.`);
    } else {
      rows.push([
        `${prefix}${key}`,
        Array.isArray(value) ? JSON.stringify(value) : String(value ?? ''),
      ]);
    }
  }
};

export const downloadReportCSV = (data: unknown): void => {
  if (!data || typeof data !== 'object') return;
  const rows: string[][] = [];
  flattenObject(data as Record<string, unknown>, rows);

  const csv = [['Métrica', 'Valor'], ...rows]
    .map((row) => row.map(csvEscape).join(','))
    .join('\n');
  const blob = new Blob([csv], { type: 'text/csv' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `reporte-${new Date().toISOString().split('T')[0]}.csv`;
  a.click();
  URL.revokeObjectURL(url);
};
