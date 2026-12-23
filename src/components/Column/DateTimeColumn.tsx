import { useRawValue } from '../../hooks/useCellValue';
import { formatDateValue } from '../../helpers/formatDateValue';
import type { TableColumn, TableRow } from '../../types/table';

export type DateTimeColumnProps = {
  column: TableColumn;
  row: TableRow;
};

export default function DateTimeColumn({ column, row }: DateTimeColumnProps) {
  const rawValue = useRawValue(column, row);
  const displayValue = formatDateValue(column, rawValue);

  return <span>{displayValue}</span>;
}
