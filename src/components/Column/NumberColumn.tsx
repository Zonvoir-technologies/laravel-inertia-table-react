import { useMemo } from 'react';
import { useRawValue } from '../../hooks/useCellValue';
import type { TableCellValue, TableColumn, TableRow } from '../../types/table';

export type NumberColumnProps = {
  column: TableColumn;
  row: TableRow;
};

const parseNumber = (value: TableCellValue): number | null => {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : null;
  }

  if (typeof value !== 'string') {
    return null;
  }

  const trimmedValue: string = value.trim();

  if (trimmedValue === '') {
    return null;
  }

  const normalizedValue: string = trimmedValue.replace(/,/g, '');
  const numberValue: number = Number(normalizedValue);

  return Number.isFinite(numberValue) ? numberValue : null;
};

const groupInteger = (value: string, separator: string): string => {
  if (separator === '') {
    return value;
  }

  return value.replace(/\B(?=(\d{3})+(?!\d))/g, separator);
};

export default function NumberColumn({ column, row }: NumberColumnProps) {
  const rawValue = useRawValue(column, row);

  const formattedValue = useMemo((): string => {
    const stringMeta = (key: string, fallback = ''): string => {
      const value = column.meta[key];
      return typeof value === 'string' ? value : fallback;
    };

    const precisionValue = column.meta.precision;
    const precision = Number.isInteger(precisionValue) && Number(precisionValue) >= 0 ? Number(precisionValue) : null;

    const value: TableCellValue = rawValue;
    const placeholder: string = stringMeta('placeholder', '-');

    if (value === null || value === undefined || value === '') {
      return placeholder;
    }

    const numericValue: number | null = parseNumber(value);

    if (numericValue === null) {
      return String(value);
    }

    const decimal = typeof value === 'string' ? value.trim().replace(/,/g, '') : '';
    const fixedValue: string = precision === null
      ? (/^-?\d+(?:\.\d+)?$/.test(decimal) ? decimal : String(numericValue))
      : numericValue.toFixed(precision);
    const isNegative: boolean = fixedValue.startsWith('-');
    const unsignedValue: string = isNegative ? fixedValue.slice(1) : fixedValue;
    const [integerValue = '0', decimalValue] = unsignedValue.split('.');
    const thousandsSeparator: string = stringMeta('thousandsSeparator', '');
    const decimalSeparator: string = stringMeta('decimalSeparator') || '.';
    const prefix: string = stringMeta('prefix');
    const suffix: string = stringMeta('suffix');
    const groupedInteger: string = groupInteger(integerValue, thousandsSeparator);
    const numberText: string = `${isNegative ? '-' : ''}${groupedInteger}${decimalValue !== undefined ? `${decimalSeparator}${decimalValue}` : ''}`;

    return `${prefix}${numberText}${suffix}`;
  }, [column.meta, rawValue]);

  return <span>{formattedValue}</span>;
}
