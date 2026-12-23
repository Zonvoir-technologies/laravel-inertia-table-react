import { useDisplayValue } from '../../hooks/useCellValue';
import type { TableColumn, TableRow } from '../../types/table';

export type TextColumnProps = {
  column: TableColumn;
  row: TableRow;
};

export default function TextColumn({ column, row }: TextColumnProps) {
  const displayValue = useDisplayValue(column, row);

  return <span>{displayValue}</span>;
}
