import { useRawValue } from '../../hooks/useCellValue';
import { formatDateValue } from '../../helpers/formatDateValue';
import type { TableColumn, TableRow } from '../../types/table';

export type DateColumnProps = {
  column: TableColumn;
  row: TableRow;
};

export default function DateColumn({ column, row }: DateColumnProps) {
  const rawValue = useRawValue(column, row);
  const displayValue = formatDateValue(column, rawValue, true);

  return <span>{displayValue}</span>;
}
