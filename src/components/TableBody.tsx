import type { MouseEvent, ReactNode } from 'react';
import type { CellUpdatedPayload, TableCellValue, TableColumn, TableDefinition, TableRow, TableRowKey } from '../types/table';
import { TableRowCells } from './MemoTableRowCells';
import type { CellClickPayload } from './TableCell';
import TableRowComponent from './TableRow';
import { useTableConfiguration } from '../config/tableConfig';

export type TableBodyProps<T extends TableRow> = {
  columns: TableColumn[];
  rows: T[];
  table?: TableDefinition<T>;
  stickyOffsets: Record<string, number>;
  stickySides: Record<string, 'left' | 'right'>;
  rowNumberStart?: number;
  autoVisit?: boolean;
  hasCellClickListener?: boolean;
  onRowClick?: (row: T, column: TableColumn | null, event: MouseEvent) => void;
  onCellClick?: (payload: CellClickPayload<T> & { name?: string }) => void;
  onCellUpdated?: (payload: CellUpdatedPayload<T>) => void;
  onEditError?: (message: string) => void;
  renderRow?: (props: {
    row: T;
    rowIndex: number;
    columns: TableColumn[];
    emitCellClick: (payload: CellClickPayload<TableRow> & { name?: string }) => void;
  }) => ReactNode;
  renderRowPrefix?: (props: { row: T; rowIndex: number }) => ReactNode;
  renderCells?: Record<
    string,
    ((props: { column: TableColumn; row: T; rowIndex: number; value: TableCellValue }) => ReactNode) | undefined
  >;
};

export default function TableBody<T extends TableRow>({
  columns,
  rows,
  table,
  stickyOffsets,
  stickySides,
  rowNumberStart = 1,
  autoVisit = true,
  hasCellClickListener = false,
  onRowClick,
  onCellClick,
  onCellUpdated,
  onEditError,
  renderRow,
  renderRowPrefix,
  renderCells,
}: TableBodyProps<T>) {
  const tableConfig = useTableConfiguration();

  const columnFromEvent = (event: MouseEvent): TableColumn | null => {
    const target: Element | null = event.target instanceof Element ? event.target : null;
    const cell: HTMLElement | null | undefined = target?.closest<HTMLElement>('[data-column]');
    const attribute: string | undefined = cell?.dataset.column;

    return columns.find((column: TableColumn): boolean => column.attribute === attribute) ?? null;
  };

  const emitCellClick = (payload: CellClickPayload<TableRow> & { name?: string }): void => {
    onCellClick?.({
      ...payload,
      row: payload.row as T,
    });
  };

  const renderKeyForRow = (row: T, rowIndex: number): TableRowKey | number => {
    const key: string | null | undefined = table?.rowSelectionKey;
    const value = key ? row[key] : null;

    return typeof value === 'string' || typeof value === 'number' ? value : rowIndex;
  };

  const emitRowClick = (payload: { row: T; event: MouseEvent }): void => {
    onRowClick?.(payload.row, columnFromEvent(payload.event), payload.event);
  };

  return (
    <tbody className={tableConfig.classes.tbody}>
      {rows.map((row, rowIndex) => (
        <TableRowComponent
          key={renderKeyForRow(row, rowIndex)}
          row={row}
          onClick={emitRowClick}
        >
          {renderRow ? (
            renderRow({ row, rowIndex, columns, emitCellClick })
          ) : (
            <>
              {renderRowPrefix?.({ row, rowIndex })}
              <TableRowCells
                row={row}
                rowIndex={rowIndex}
                visibleColumns={columns}
                selectable={false}
                isSelected={false}
                isSelectionDisabled={false}
                selectionCellClass=""
                selectRowLabel=""
                rowNumberStart={rowNumberStart}
                autoVisit={autoVisit}
                hasCellClickListener={hasCellClickListener}
                stickyOffsets={stickyOffsets}
                stickySides={stickySides}
                tableClass={typeof table?.meta?.table === 'string' ? table.meta.table : null}
                tableName={table?.name}
                resolvedCellRenderers={renderCells ?? {}}
                onCellClick={emitCellClick}
                onCellUpdated={onCellUpdated}
                onEditError={onEditError}
              />
            </>
          )}
        </TableRowComponent>
      ))}
    </tbody>
  );
}
