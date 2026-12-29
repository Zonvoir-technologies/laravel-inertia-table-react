import { memo, type KeyboardEvent as ReactKeyboardEvent, type MouseEvent, type ReactNode } from 'react';
import { columnKey } from '../helpers/tableHelpers';
import type { TableRow, TableColumn, TableCellValue } from '../types/table';
import CellValue from './CellValue';
import EditableValue from './EditableValue';
import TableCell, { type CellClickPayload } from './TableCell';
import CommonCheckbox from './Common/CommonCheckbox';

const hasEditor = (row: TableRow, column: TableColumn): boolean =>
  Boolean(column.editor || row._column_editing?.[columnKey(column)]);

export type MemoTableRowCellsProps<T extends TableRow = TableRow> = {
  row: T;
  rowIndex: number;
  visibleColumns: TableColumn[];
  selectable: boolean;
  isSelected: boolean;
  isSelectionDisabled: boolean;
  selectionCellClass: string;
  selectRowLabel: string;
  rowNumberStart: number;
  autoVisit: boolean;
  hasCellClickListener: boolean;
  stickyOffsets: Record<string, number>;
  stickySides: Record<string, 'left' | 'right'>;
  tableClass: string | null;
  tableName?: string;
  resolvedCellRenderers: Record<string, ((props: { column: TableColumn; row: T; rowIndex: number; value: TableCellValue }) => ReactNode) | undefined>;
  onCellClick: (payload: CellClickPayload<TableRow>) => void;
  onToggleRowSelection?: (row: T) => void;
  onCellUpdated?: (payload: { row: T; column: TableColumn; value: TableCellValue; previousValue: TableCellValue }) => void;
  onEditError?: (message: string) => void;
};

export function TableRowCells<T extends TableRow>({
  row,
  rowIndex,
  visibleColumns,
  selectable,
  isSelected,
  isSelectionDisabled,
  selectionCellClass,
  selectRowLabel,
  rowNumberStart,
  autoVisit,
  hasCellClickListener,
  stickyOffsets,
  stickySides,
  tableClass,
  tableName,
  resolvedCellRenderers,
  onCellClick,
  onToggleRowSelection,
  onCellUpdated,
  onEditError,
}: MemoTableRowCellsProps<T>) {
  return (
    <>
      {selectable ? (
        <td
          className={[
            selectionCellClass,
            isSelected ? 'shadow-[inset_4px_0_0_0_rgb(209_213_219)]' : '',
          ].filter(Boolean).join(' ')}
        >
          <CommonCheckbox
            checked={isSelected}
            disabled={isSelectionDisabled}
            ariaLabel={selectRowLabel}
            onClick={(e) => e.stopPropagation()}
            onChange={() => onToggleRowSelection?.(row)}
          />
        </td>
      ) : null}
      {visibleColumns.map((column) => {
        const value = (column.type === 'serial-number' ? rowNumberStart + rowIndex : row[columnKey(column)]) as TableCellValue;
        const cellRenderer =
          resolvedCellRenderers[column.attribute] ??
          resolvedCellRenderers[`cell(${column.attribute})`];
        return (
          <TableCell
            key={column.attribute}
            column={column}
            row={row}
            value={value}
            clickable
            autoVisit={autoVisit}
            hasClickListener={hasCellClickListener}
            stickyOffset={stickyOffsets[column.attribute]}
            stickySide={stickySides[column.attribute]}
            onClick={onCellClick}
          >
            {cellRenderer ? (
              cellRenderer({ column, row, rowIndex, value })
            ) : hasEditor(row, column) ? (
              <EditableValue
                column={column}
                row={row}
                tableClass={tableClass}
                tableName={tableName}
                autoVisit={autoVisit}
                onInteraction={(event: MouseEvent | ReactKeyboardEvent) =>
                  onCellClick({
                    name: row._column_editing?.[columnKey(column)]?.emit ?? column.editor?.emit ?? 'cell-click',
                    row,
                    column,
                    value,
                    event: event as MouseEvent,
                  })
                }
                onUpdated={(payload) => onCellUpdated?.({ row, column, ...payload })}
                onError={(message) => onEditError?.(message)}
              >
                {({ row: editedRow }) => (
                  <CellValue
                    column={column}
                    row={editedRow}
                    rowIndex={rowIndex}
                    rowNumberStart={rowNumberStart}
                  />
                )}
              </EditableValue>
            ) : (
              <CellValue
                column={column}
                row={row}
                rowIndex={rowIndex}
                rowNumberStart={rowNumberStart}
              />
            )}
          </TableCell>
        );
      })}
    </>
  );
}

export default memo(TableRowCells<TableRow>);
