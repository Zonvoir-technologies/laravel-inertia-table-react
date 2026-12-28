import { twMerge } from 'tailwind-merge';
import { useRawValue } from '../../hooks/useCellValue';
import type { TableCellValue, TableColumn, TableRow } from '../../types/table';
import CommonIcon from '../Common/CommonIcon';
import { useTableConfiguration, useTableDarkMode } from '../../config/tableConfig';

export type BooleanColumnProps = {
  column: TableColumn;
  row: TableRow;
};

function toBool(value: TableCellValue): boolean {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'number') return value !== 0;
  if (typeof value === 'string') {
    return ['true', '1', 'yes'].includes(value.toLowerCase());
  }
  return Boolean(value);
}

export default function BooleanColumn({ column, row }: BooleanColumnProps) {
  const tableConfig = useTableConfiguration();
  const { isDark } = useTableDarkMode(tableConfig);
  const rawValue = useRawValue(column, row);
  const boolValue = toBool(rawValue);

  const meta = column.meta;
  const rawIcon = boolValue ? meta.trueIcon : meta.falseIcon;
  const explicitIcon = typeof rawIcon === 'string' && rawIcon.length > 0 ? rawIcon : '';
  const defaultIconComponent = boolValue ? 'basil:check-solid' : 'basil:cross-solid';

  const rawLabel = boolValue ? meta.trueLabel : meta.falseLabel;
  const label = typeof rawLabel === 'string' ? rawLabel : boolValue ? tableConfig.labels.yes : tableConfig.labels.no;

  const isIconMode = column.meta.displayAs === 'icon';

  const iconClasses = twMerge([
    'h-5 w-5 shrink-0',
    boolValue
      ? `text-green-600${isDark ? ' dark:text-green-300' : ''}`
      : `text-red-600${isDark ? ' dark:text-red-300' : ''}`,
    column.cellClass,
  ].filter(Boolean).join(' '));

  if (isIconMode) {
    return (
      <span
        className={[
          'inline-flex h-7 w-7 items-center justify-center rounded-full',
          boolValue
            ? `bg-green-100${isDark ? ' dark:bg-green-950' : ''}`
            : `bg-red-100${isDark ? ' dark:bg-red-950' : ''}`,
        ].join(' ')}
      >
        <CommonIcon
          icon={explicitIcon || defaultIconComponent}
          className={iconClasses}
        />
      </span>
    );
  }

  return <span>{label}</span>;
}
