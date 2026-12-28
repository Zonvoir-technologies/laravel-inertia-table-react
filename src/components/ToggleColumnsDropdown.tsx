import { useRef, useMemo, useState, type DragEvent } from 'react';
import type { TableColumn, TableDefinition, TableResource, TableMetaValue } from '../types/table';
import type { TableApi } from '../hooks/useTable';
import Switch from './Switch';
import CommonButton from './Common/CommonButton';
import CommonDropdown from './Common/CommonDropdown';
import CommonIcon from './Common/CommonIcon';
import { useTableConfiguration } from '../config/tableConfig';
import { useColumnPersistence } from '../hooks/useColumnPersistence';

export type ToggleColumnsDropdownProps = {
  columns: TableColumn[];
  allColumns?: TableColumn[];
  isColumnVisible: (attribute: string) => boolean;
  reorderable?: boolean;
  tableApi?: TableApi | Pick<TableApi, 'reorderColumns'>;
  table?: TableDefinition | TableResource;
  onToggle?: (attribute: string) => void;
  onReorder?: (columns: string[]) => void;
  onPersistError?: (columns: string[]) => void;
};

export default function ToggleColumnsDropdown({
  columns,
  allColumns,
  isColumnVisible,
  reorderable,
  tableApi,
  table,
  onToggle,
  onReorder,
  onPersistError,
}: ToggleColumnsDropdownProps) {
  const tableConfig = useTableConfiguration();

  const canReorder =
    typeof reorderable === 'boolean'
      ? reorderable
      : Boolean(table?.reorderable ?? (table?.meta?.reorderable as boolean | undefined));

  const latestSave = useRef(0);
  const { persistColumnOrder, resetColumnOrder } = useColumnPersistence({
    table,
  });

  const [search, setSearch] = useState('');
  const [draggedAttr, setDraggedAttr] = useState<string | null>(null);
  const [dropTargetAttr, setDropTargetAttr] = useState<string | null>(null);
  const [dropPosition, setDropPosition] = useState<'before' | 'after' | null>(null);

  const activeColumnsList = useMemo(
    () => (allColumns && allColumns.length > 0 ? allColumns : columns),
    [allColumns, columns],
  );

  const filteredColumns = useMemo(() => {
    const term = search.trim().toLowerCase();

    if (!term) {
      return activeColumnsList;
    }

    return activeColumnsList.filter(
      (column: TableColumn): boolean =>
        column.label.toLowerCase().includes(term) || column.attribute.toLowerCase().includes(term),
    );
  }, [activeColumnsList, search]);

  const onDragEnd = (): void => {
    setDraggedAttr(null);
    setDropTargetAttr(null);
    setDropPosition(null);
  };

  const onDragStart = (event: DragEvent<HTMLDivElement>, attribute: string): void => {
    if (!canReorder) {
      return;
    }
    setDraggedAttr(attribute);
    if (event.dataTransfer) {
      event.dataTransfer.effectAllowed = 'move';
      event.dataTransfer.setData('text/plain', attribute);
    }
  };

  const onDragOver = (event: DragEvent<HTMLDivElement>, attribute: string): void => {
    if (!canReorder || !draggedAttr || draggedAttr === attribute) {
      return;
    }

    event.preventDefault();
    if (event.dataTransfer) {
      event.dataTransfer.dropEffect = 'move';
    }

    const targetEl = event.currentTarget;
    if (targetEl) {
      const rect = targetEl.getBoundingClientRect();
      const midY = rect.top + rect.height / 2;
      setDropPosition(event.clientY < midY ? 'before' : 'after');
      setDropTargetAttr(attribute);
    }
  };

  const onDragLeave = (_event: DragEvent<HTMLDivElement>, attribute: string): void => {
    if (dropTargetAttr === attribute) {
      setDropTargetAttr(null);
      setDropPosition(null);
    }
  };

  const onDrop = (_event: DragEvent<HTMLDivElement>, targetAttribute: string): void => {
    if (!canReorder) {
      return;
    }
    const source = draggedAttr;
    if (!source || source === targetAttribute) {
      onDragEnd();
      return;
    }

    const currentAttrs = activeColumnsList.map((c: TableColumn) => c.attribute);
    const fromIndex = currentAttrs.indexOf(source);
    if (fromIndex === -1 || !currentAttrs.includes(targetAttribute)) {
      onDragEnd();
      return;
    }

    const updatedAttrs = [...currentAttrs];
    const [moved] = updatedAttrs.splice(fromIndex, 1);
    const targetIdx = updatedAttrs.indexOf(targetAttribute);
    const insertIndex = dropPosition === 'before' ? targetIdx : targetIdx + 1;
    updatedAttrs.splice(Math.max(0, insertIndex), 0, moved);

    const applyOrder = (order: string[]): void => {
      if (onReorder) {
        onReorder(order);
      } else if (tableApi && typeof tableApi.reorderColumns === 'function') {
        tableApi.reorderColumns(order);
      }
    };

    applyOrder(updatedAttrs);

    const requestId = ++latestSave.current;
    void persistColumnOrder(updatedAttrs).then((saved) => {
      if (requestId === latestSave.current && !saved && table && (table.name || table.meta?.table)) {
        applyOrder(currentAttrs);
        onPersistError?.(updatedAttrs);
      }
    });
    onDragEnd();
  };

  const handleReset = async (): Promise<void> => {
    const requestId = ++latestSave.current;
    const saved = await resetColumnOrder();
    if (requestId !== latestSave.current) return;
    if (!saved && (table?.name || table?.meta?.table)) {
      onPersistError?.(columns.map(column => column.attribute));
      return;
    }

    const metaCols = table?.meta?.columns;
    const originalOrder = Array.isArray(metaCols)
      ? metaCols
          .map((c) => {
            if (typeof c === 'string') return c;
            if (typeof c === 'object' && c !== null) {
              const col = c as TableColumn | Record<string, TableMetaValue>;
              return String(col.attribute ?? col.key ?? col.name ?? '');
            }
            return '';
          })
          .filter(Boolean)
      : [];

    if (originalOrder.length > 0) {
      if (onReorder) {
        onReorder(originalOrder);
      } else if (tableApi && typeof tableApi.reorderColumns === 'function') {
        tableApi.reorderColumns(originalOrder);
      }
    }
  };

  return (
    <CommonDropdown
      width={canReorder ? 230 : 210}
      offset={8}
      align="start"
      renderTrigger={({ toggle, open }) => (
        <CommonButton
          type="button"
          variant="outline"
          aria-expanded={open}
          aria-haspopup="menu"
          leadingIcon="columns"
          onClick={toggle}
        >
          {tableConfig.labels.columns}
        </CommonButton>
      )}
    >
      <div className={tableConfig.classes.dropdownHeader}>
        {tableConfig.labels.toggleColumns}
      </div>

      <div className={tableConfig.classes.dropdownSearchWrapper}>
        <input
          value={search}
          type="search"
          className={tableConfig.classes.dropdownSearchInput}
          placeholder={tableConfig.labels.toggleColumnSearch}
          onChange={(e) => setSearch(e.target.value)}
          onClick={(e) => e.stopPropagation()}
        />
      </div>

      <div className="max-h-72 overflow-y-auto py-1">
        {filteredColumns.map((column) => (
          <div
            key={column.attribute}
            draggable={canReorder ? true : undefined}
            tabIndex={0}
            className={[
              tableConfig.classes.dropdownItem,
              canReorder ? tableConfig.classes.reorderDropdownItem : '',
              canReorder && draggedAttr === column.attribute
                ? tableConfig.classes.reorderDraggingHeaderCell
                : '',
              canReorder && dropTargetAttr === column.attribute && dropPosition === 'before'
                ? tableConfig.classes.reorderDropTargetTop
                : '',
              canReorder && dropTargetAttr === column.attribute && dropPosition === 'after'
                ? tableConfig.classes.reorderDropTargetBottom
                : '',
            ].filter(Boolean).join(' ')}
            role="menuitemcheckbox"
            aria-checked={isColumnVisible(column.attribute)}
            onDragStart={canReorder ? (e) => onDragStart(e, column.attribute) : undefined}
            onDragOver={canReorder ? (e) => onDragOver(e, column.attribute) : undefined}
            onDragLeave={canReorder ? (e) => onDragLeave(e, column.attribute) : undefined}
            onDrop={canReorder ? (e) => onDrop(e, column.attribute) : undefined}
            onDragEnd={canReorder ? onDragEnd : undefined}
            onClick={() => onToggle?.(column.attribute)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onToggle?.(column.attribute);
              }
            }}
          >
            {canReorder ? (
              <span
                className={tableConfig.classes.dragHandle}
                title={tableConfig.labels.dragToReorder}
              >
                {tableConfig.icons.dragHandle ? (
                  <CommonIcon icon={tableConfig.icons.dragHandle} className="h-3.5 w-3.5" />
                ) : null}
              </span>
            ) : null}

            <span className="truncate">{column.label}</span>

            <span
              className="ml-auto pl-2"
              onClick={(e) => e.stopPropagation()}
            >
              <Switch
                size="sm"
                tabIndex={-1}
                ariaLabel={column.label}
                checked={isColumnVisible(column.attribute)}
                onChange={() => onToggle?.(column.attribute)}
              />
            </span>
          </div>
        ))}

        {filteredColumns.length === 0 ? (
          <div className={tableConfig.classes.dropdownEmpty}>
            {tableConfig.labels.noColumnsFound}
          </div>
        ) : null}
      </div>

      {canReorder ? (
        <div className="border-t border-slate-100 dark:border-slate-800 p-1.5">
          <button
            type="button"
            className={tableConfig.classes.reorderResetButton}
            onClick={(e) => {
              e.stopPropagation();
              void handleReset();
            }}
          >
            {tableConfig.labels.resetOrder}
          </button>
        </div>
      ) : null}
    </CommonDropdown>
  );
}
