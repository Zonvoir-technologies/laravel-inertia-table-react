import type { TableCellValue, TableColumn, TableMetaValue, TableRow } from '../types/table';

export function useRawValue(column: TableColumn, row: TableRow): TableCellValue {
  if (!column || !row) return (column?.defaultValue ?? null) as TableCellValue;
  const attr = column.attribute || column.key || column.name || '';
  return (row[attr] ?? column.defaultValue) as TableCellValue;
}

export function useDisplayValue(column: TableColumn, row: TableRow): string {
  const value: TableCellValue = useRawValue(column, row);

  if (value === null || value === undefined || value === '') {
    return '-';
  }

  return String(value);
}

export function resolveMeta(map: TableMetaValue, value: string): string | undefined {
  if (!map || typeof map !== 'object' || Array.isArray(map) || map instanceof Date) {
    return undefined;
  }

  const result = map[value.toLowerCase()] ?? map[value];

  return typeof result === 'string' ? result : undefined;
}
