/** Writes a CSV cell that a spreadsheet never runs as a formula. */
const toCsvCell = (value: string | number | null | undefined): string => {
  const text = String(value ?? '');
  const safe =
    typeof value === 'string' && /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;

  return `"${safe.replace(/"/g, '""')}"`;
};

export interface CsvColumn<T> {
  label: string;
  value: (row: T) => string | number | null | undefined;
}

/** Downloads a list for a spreadsheet. */
export function downloadCsv<T>(
  name: string,
  columns: CsvColumn<T>[],
  rows: T[],
): void {
  const lines = [
    columns.map(({ label }) => toCsvCell(label)),
    ...rows.map((row) => columns.map(({ value }) => toCsvCell(value(row)))),
  ];
  const url = URL.createObjectURL(
    new Blob(['\ufeff', lines.map((line) => line.join(',')).join('\r\n')], {
      type: 'text/csv;charset=utf-8',
    }),
  );
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  URL.revokeObjectURL(url);
}
