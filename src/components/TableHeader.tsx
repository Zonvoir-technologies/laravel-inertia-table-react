import { useRef, useState, type DragEvent, type ReactNode } from 'react';
import type { TableColumn, TableDefinition, TableResource, TableSorting } from '../types/table';
import type { TableApi } from '../hooks/useTable';
import TableCell from './TableCell';
import TableHeaderDropdown from './TableHeaderDropdown';
import CommonTooltip from './Common/CommonTooltip';
import { useTableConfiguration } from '../config/tableConfig';
import { useColumnPersistence } from '../hooks/useColumnPersistence';

type SortDirection = 'asc' | 'desc';

export type TableHeaderProps = {
  columns: TableColumn[];
  allColumns?: TableColumn[];
  sorting: TableSorting;
  sticky?: boolean;
  stickyOffsets: Record<string, number>;
  stickySides: Record<string, 'left' | 'right'>;
  isColumnSticky: (column: TableColumn) => boolean;
  reorderable?: boolean;
  tableApi?: TableApi | Pick<TableApi, 'reorderColumns'>;
  table?: TableDefinition | TableResource;
  prefix?: ReactNode;
  renderHeader?: (props: { column: TableColumn }) => ReactNode;
  headerRenderers?: Record<string, ((props: { column: TableColumn }) => ReactNode) | undefined>;
  onSort?: (payload: { column: TableColumn; direction: SortDirection }) => void;
  onStick?: (column: TableColumn) => void;
  onHide?: (column: TableColumn) => void;
  onReorder?: (columns: string[]) => void;
  onPersistError?: (order: string[]) => void;
};

export default function TableHeader({
  columns,
  allColumns,
  sorting,
  sticky = false,
  stickyOffsets,
  stickySides,
  isColumnSticky,
  reorderable,
  tableApi,
  table,
  prefix,
  renderHeader,
  headerRenderers,
  onSort,
  onStick,
  onHide,
  onReorder,
  onPersistError,
}: TableHeaderProps) {
  const tableConfig = useTableConfiguration();

  const canReorder =
    typeof reorderable === 'boolean'
      ? reorderable
      : Boolean(table?.reorderable ?? (table?.meta?.reorderable as boolean | undefined));

  const latestSave = useRef(0);
  const { persistColumnOrder } = useColumnPersistence({
    table,
  });

  const [draggedAttr, setDraggedAttr] = useState<string | null>(null);
  const [dropTargetAttr, setDropTargetAttr] = useState<string | null>(null);
  const [dropSide, setDropSide] = useState<'left' | 'right' | null>(null);

  const canStick = (column: TableColumn): boolean =>
    Boolean(column.stickable ?? column.sticky ?? column.meta?.defaultToSticky);

  const isHeaderInteractive = (column: TableColumn): boolean =>
    Boolean(column.toggleable || column.sortable || canStick(column));

  const alignmentClass = (column: TableColumn): string =>
    column.alignment === 'right'
      ? 'justify-end'
      : column.alignment === 'center'
        ? 'justify-center'
        : 'justify-start';

  const sortColumn = (column: TableColumn, direction: SortDirection): void => {
    if (!column.sortable) {
      return;
    }
    onSort?.({ column, direction });
  };

  const stickColumn = (column: TableColumn): void => {
    if (!canStick(column)) {
      return;
    }
    onStick?.(column);
  };

  const hideColumn = (column: TableColumn): void => {
    if (!column.toggleable) {
      return;
    }
    onHide?.(column);
  };

  const onDragEnd = (): void => {
    setDraggedAttr(null);
    setDropTargetAttr(null);
    setDropSide(null);
  };

  const onDragStart = (event: DragEvent<HTMLTableCellElement>, column: TableColumn): void => {
    if (!canReorder) {
      return;
    }
    const target = event.target as HTMLElement | null;
    if (target && target.closest('button, [role="button"], input, a')) {
      event.preventDefault();
      return;
    }

    setDraggedAttr(column.attribute);
    if (event.dataTransfer) {
      event.dataTransfer.effectAllowed = 'move';
      event.dataTransfer.setData('text/plain', column.attribute);
    }
  };

  const onDragOver = (event: DragEvent<HTMLTableCellElement>, column: TableColumn): void => {
    if (!canReorder || !draggedAttr || draggedAttr === column.attribute) {
      return;
    }

    event.preventDefault();
    if (event.dataTransfer) {
      event.dataTransfer.dropEffect = 'move';
    }

    const th = event.currentTarget;
    if (th) {
      const rect = th.getBoundingClientRect();
      const midX = rect.left + rect.width / 2;
      setDropSide(event.clientX < midX ? 'left' : 'right');
      setDropTargetAttr(column.attribute);
    }
  };

  const onDragLeave = (_event: DragEvent<HTMLTableCellElement>, column: TableColumn): void => {
    if (dropTargetAttr === column.attribute) {
      setDropTargetAttr(null);
      setDropSide(null);
    }
  };

  const onDrop = (event: DragEvent<HTMLTableCellElement>, targetColumn: TableColumn): void => {
    if (!canReorder) {
      return;
    }
    event.preventDefault();
    const source = draggedAttr;
    if (!source || source === targetColumn.attribute) {
      onDragEnd();
      return;
    }

    const currentAttrs = columns.map((c: TableColumn) => c.attribute);
    const fromIndex = currentAttrs.indexOf(source);
    const toIndex = currentAttrs.indexOf(targetColumn.attribute);

    if (fromIndex === -1 || toIndex === -1) {
      onDragEnd();
      return;
    }

    const updated = [...currentAttrs];
    const [moved] = updated.splice(fromIndex, 1);
    const targetIdx = updated.indexOf(targetColumn.attribute);
    const insertIndex = dropSide === 'left' ? targetIdx : targetIdx + 1;
    updated.splice(Math.max(0, insertIndex), 0, moved);

    let finalOrder = updated;
    if (allColumns && allColumns.length > 0) {
      const allAttrs = allColumns.map((c: TableColumn) => c.attribute);
      const fromAll = allAttrs.indexOf(source);
      if (fromAll !== -1 && allAttrs.includes(targetColumn.attribute)) {
        const allUpdated = [...allAttrs];
        const [movedAll] = allUpdated.splice(fromAll, 1);
        const allTargetIdx = allUpdated.indexOf(targetColumn.attribute);
        const allInsertIndex = dropSide === 'left' ? allTargetIdx : allTargetIdx + 1;
        allUpdated.splice(Math.max(0, allInsertIndex), 0, movedAll);
        finalOrder = allUpdated;
      }
    }

    const previousOrder = (allColumns && allColumns.length > 0 ? allColumns : columns).map((c) => c.attribute);
    const applyOrder = (order: string[]): void => {
      if (onReorder) {
        onReorder(order);
      } else if (tableApi && typeof tableApi.reorderColumns === 'function') {
        tableApi.reorderColumns(order);
      }
    };

    applyOrder(finalOrder);

    const requestId = ++latestSave.current;
    void persistColumnOrder(finalOrder).then((saved) => {
      if (requestId === latestSave.current && !saved && table && (table.name || table.meta?.table)) {
        applyOrder(previousOrder);
        onPersistError?.(finalOrder);
      }
    });
    onDragEnd();
  };

  const renderColumnLabel = (column: TableColumn): ReactNode => {
    const specificHeader =
      headerRenderers?.[column.attribute] ??
      headerRenderers?.[`header(${column.attribute})`];

    if (specificHeader) {
      return specificHeader({ column });
    }

    if (renderHeader) {
      return renderHeader({ column });
    }

    if (column.tooltip) {
      return (
        <CommonTooltip text={column.tooltip}>
          <span className="min-w-0 truncate text-sm">{column.label}</span>
        </CommonTooltip>
      );
    }

    return <span className="min-w-0 truncate text-sm">{column.label}</span>;
  };

  return (
    <thead className={[tableConfig.classes.thead, sticky ? 'sticky top-0 z-50' : 'relative z-50'].join(' ')}>
      <tr className={tableConfig.classes.headerRow}>
        {prefix}
        {columns.map((column) => {
          const dragClasses = [
            canReorder ? tableConfig.classes.reorderableHeaderCell : '',
            canReorder && draggedAttr === column.attribute ? tableConfig.classes.reorderDraggingHeaderCell : '',
            canReorder && dropTargetAttr === column.attribute && dropSide === 'left'
              ? tableConfig.classes.reorderDropTargetLeft
              : '',
            canReorder && dropTargetAttr === column.attribute && dropSide === 'right'
              ? tableConfig.classes.reorderDropTargetRight
              : '',
          ].filter(Boolean).join(' ');

          const ariaSort: 'ascending' | 'descending' | 'none' | undefined = column.sortable
            ? sorting.column === column.attribute && sorting.direction === 'asc'
              ? 'ascending'
              : sorting.column === column.attribute && sorting.direction === 'desc'
                ? 'descending'
                : 'none'
            : undefined;

          return (
            <TableCell
              key={column.attribute}
              as="th"
              column={column}
              stickyOffset={stickyOffsets[column.attribute]}
              stickySide={stickySides[column.attribute]}
              ariaSort={ariaSort}
              draggable={canReorder ? true : undefined}
              className={dragClasses}
              onDragStart={canReorder ? (e) => onDragStart(e, column) : undefined}
              onDragOver={canReorder ? (e) => onDragOver(e, column) : undefined}
              onDragLeave={canReorder ? (e) => onDragLeave(e, column) : undefined}
              onDrop={canReorder ? (e) => onDrop(e, column) : undefined}
              onDragEnd={canReorder ? onDragEnd : undefined}
            >
              {isHeaderInteractive(column) ? (
                <TableHeaderDropdown
                  column={column}
                  canStick={canStick(column)}
                  isSticky={isColumnSticky(column)}
                  triggerClass={[tableConfig.classes.headerButton, alignmentClass(column)]}
                  onSort={(direction) => sortColumn(column, direction)}
                  onStick={() => stickColumn(column)}
                  onHide={() => hideColumn(column)}
                >
                  {renderColumnLabel(column)}
                </TableHeaderDropdown>
              ) : (
                <span className={[tableConfig.classes.headerButton, alignmentClass(column)].join(' ')}>
                  {renderColumnLabel(column)}
                </span>
              )}
            </TableCell>
          );
        })}
      </tr>
    </thead>
  );
}
