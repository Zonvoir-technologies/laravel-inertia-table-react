import type { ImageConfig, TableAction, TableColumn, TableRow } from '../types/table';
import { columnKey } from '../helpers/tableHelpers';
import BadgeColumn from './Column/BadgeColumn';
import BooleanColumn from './Column/BooleanColumn';
import DateColumn from './Column/DateColumn';
import DateTimeColumn from './Column/DateTimeColumn';
import ImageColumn from './Column/ImageColumn';
import NumberColumn from './Column/NumberColumn';
import TextColumn from './Column/TextColumn';
import TableActions from './TableActions';

export type CellValueProps = {
  column: TableColumn;
  row: TableRow;
  rowIndex?: number;
  rowNumberStart?: number;
};

export default function CellValue({
  column,
  row,
  rowIndex = 0,
  rowNumberStart = 1,
}: CellValueProps) {
  const columnAttr = columnKey(column);
  const image: ImageConfig | null = row._column_images?.[columnAttr] ?? null;
  const actionDropdown: boolean = Boolean(column.meta.asDropdown ?? column.meta.dropdown);
  const rowActions: TableAction[] = Array.isArray(row._actions) ? row._actions : [];
  const serialNumber: number = rowNumberStart + rowIndex;

  if (column.type === 'serial-number') {
    return <span>{serialNumber}</span>;
  }

  if (column.type === 'action') {
    return <TableActions actions={rowActions} row={row} dropdown={actionDropdown} />;
  }

  if (column.type === 'image') {
    return <ImageColumn column={column} row={row} image={image} />;
  }

  const renderTypedColumn = () => {
    switch (column.type) {
      case 'badge':
        return <BadgeColumn column={column} row={row} />;
      case 'boolean':
        return <BooleanColumn column={column} row={row} />;
      case 'numeric':
        return <NumberColumn column={column} row={row} />;
      case 'date':
        return <DateColumn column={column} row={row} />;
      case 'date-time':
        return <DateTimeColumn column={column} row={row} />;
      default:
        return <TextColumn column={column} row={row} />;
    }
  };

  if (image) {
    return (
      <ImageColumn column={column} row={row} image={image} showContent>
        {renderTypedColumn()}
      </ImageColumn>
    );
  }

  return renderTypedColumn();
}
