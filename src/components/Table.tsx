import {
  forwardRef,
  memo,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  type ForwardedRef,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent,
  type ReactElement,
  type ReactNode,
  type Ref,
} from 'react';
import { twMerge } from 'tailwind-merge';
import { useTable, type TableApi, type TableState as UseTableState } from '../hooks/useTable';
import {
  useActions,
  type CustomActionContext,
  type CustomActionHandler,
  type UseActionsApi,
} from '../hooks/useActions';
import {
  CustomActionProvider,
  CustomFilterComponentsProvider,
  FilterSlotsProvider,
  TableContextProvider,
  type CustomFilterComponentMap,
  type CustomFilterRenderer,
  type FilterSlotsMap,
} from '../hooks/useTableContext';
import { normalizeTable } from '../helpers/normalizeTable';
import { visitUrl } from '../helpers/visitUrl';
import { openExternalUrl, safeNavigationUrl } from '../helpers/safeUrl';
import { columnKey, isModifiedClick, isTableDefinition } from '../helpers/tableHelpers';
import { useScreenSize, type ScreenBreakpoint } from '../hooks/useScreenSize';
import { QueryVisitContext, useTableQueryVisit, type QueryValue } from '../hooks/useTableQueryVisit';
import type { ActiveFilterState } from '../hooks/useTableFilters';
import type {
  CardColumnUpdatedPayload,
  CellUpdatedPayload,
  KanbanCardClickPayload,
  KanbanCardColumnClickPayload,
  KanbanCardPayload,
  KanbanColumnPayload,
  KanbanPayload,
  TableAction,
  TableCellValue,
  TableColumn,
  TableDefinition,
  TableExport,
  TableEmptyState,
  TableErrorState as TableErrorStateConfig,
  TableFilterLayout,
  TableMetaValue,
  TablePagination,
  TableResource,
  TableRow,
  TableRowKey,
  TableSorting,
  TableState,
  TableUrl,
  TableUrlValue,
} from '../types/table';
import {
  TableConfigurationProvider,
  useTableConfiguration,
  useTableDarkMode,
  type TableConfiguration,
} from '../config/tableConfig';
import EmptyState from './EmptyState';
import LoadingState from './LoadingState';
import TableErrorState from './TableErrorState';
import CellValue from './CellValue';
import EditableValue from './EditableValue';
import TablePaginationComponent from './TablePagination';
import TableBody from './TableBody';
import TableCell, { type CellClickPayload } from './TableCell';
import TableHeader from './TableHeader';
import ToggleColumnsDropdown from './ToggleColumnsDropdown';
import CommonCheckbox from './Common/CommonCheckbox';
import TableBulkActions from './TableBulkActions';
import TableExports from './TableExports';
import CommonIcon from './Common/CommonIcon';
import TableFilterButton from './TableFilterButton';
import TableFilterHeader from './TableFilterHeader';
import TableFilterPanel from './TableFilterPanel';
import TableFilterDrawer from './TableFilterDrawer';
import KanbanViewSwitcher from './kanban/KanbanViewSwitcher';
import KanbanBoard from './kanban/KanbanBoard';
import type { KanbanCardSlotProps } from './kanban/KanbanCardList';

export type SelectionMode = 'page' | 'all';
type QueryStateKey = 'filters' | 'columns' | 'cursor' | 'direction' | 'page' | 'perPage' | 'search' | 'sort' | 'sticky' | 'view';
type SortPayload = { column: TableColumn; direction: 'asc' | 'desc' };

export type TableSlots<T extends TableRow = TableRow> = {
  toolbar?: (props: { table: TableDefinition<T>; tableApi: TableApi<T> }) => ReactNode;
  beforeSearch?: ReactNode | (() => ReactNode);
  afterSearch?: ReactNode | (() => ReactNode);
  beforeActions?: ReactNode | (() => ReactNode);
  afterActions?: ReactNode | (() => ReactNode);
  'column-toggle'?: (props: { tableApi: TableApi<T> }) => ReactNode;
  exports?: (props: { table: TableDefinition<T>; selectedKeys: TableRowKey[]; state: TableState }) => ReactNode;
  actions?: (props: { table: TableDefinition<T>; tableApi: TableApi<T> }) => ReactNode;
  'filter-button'?: (props: { table: TableDefinition<T>; open: boolean; toggle: () => void; tableApi: TableApi<T> }) => ReactNode;
  'filter-header'?: (props: { table: TableDefinition<T>; open: boolean; close: () => void; tableApi: TableApi<T> }) => ReactNode;
  filters?: (props: {
    table: TableDefinition<T>;
    open: boolean;
    close: () => void;
    layout: TableFilterLayout;
    isLargeScreen: boolean;
    tableApi: TableApi<T>;
  }) => ReactNode;
  'filter-panel'?: (props: {
    table: TableDefinition<T>;
    open: boolean;
    close: () => void;
    isLargeScreen: boolean;
    tableApi: TableApi<T>;
  }) => ReactNode;
  table?: (props: { columns: TableColumn[]; rows: T[]; table: TableDefinition<T>; tableApi: TableApi<T> }) => ReactNode;
  thead?: (props: {
    columns: TableColumn[];
    sorting: TableSorting;
    sticky: boolean;
    stickyOffsets: Record<string, number>;
    stickySides: Record<string, 'left' | 'right'>;
    isColumnSticky: (column: TableColumn) => boolean;
    sortColumn: (payload: SortPayload) => void;
    toggleColumnSticky: (column: TableColumn) => Promise<void>;
    hideColumn: (column: TableColumn) => void;
    selectable: boolean;
    allVisibleRowsSelected: boolean;
    hasSelectableRows: boolean;
    toggleAllVisibleRows: () => void;
  }) => ReactNode;
  header?: (props: { column: TableColumn }) => ReactNode;
  loadingState?: (props: {
    table: TableDefinition<T>;
    tableApi: TableApi<T>;
    columns: TableColumn[];
    colspan: number;
  }) => ReactNode;
  tbody?: (props: {
    columns: TableColumn[];
    rows: T[];
    table: TableDefinition<T>;
    tableApi: TableApi<T>;
    stickyOffsets: Record<string, number>;
    stickySides: Record<string, 'left' | 'right'>;
    rowNumberStart: number;
    autoVisit: boolean;
    hasCellClickListener: boolean;
    handleRowClick: (row: T, column: TableColumn | null, event: MouseEvent) => void;
    handleCellClick: (payload: CellClickPayload<T>) => void;
    selectable: boolean;
    rowKey: (row: T) => TableRowKey | null;
    selectedRows: Set<TableRowKey>;
    toggleRowSelection: (row: T) => void;
  }) => ReactNode;
  row?: (props: {
    row: T;
    rowIndex: number;
    columns: TableColumn[];
    table: TableDefinition<T>;
    tableApi: TableApi<T>;
  }) => ReactNode;
  emptyState?: (props: {
    table: TableDefinition<T>;
    tableApi: TableApi<T>;
    emptyState: TableEmptyState;
    action: TableAction | null;
    columns: TableColumn[];
    rows: T[];
    colspan: number;
  }) => ReactNode;
  pagination?: (props: {
    pagination: TablePagination;
    table: TableDefinition<T>;
    tableApi: TableApi<T>;
  }) => ReactNode;
  'view-switcher'?: (props: {
    activeView: string;
    availableViews: string[];
    setView: (view: string) => void;
  }) => ReactNode;
  kanban?: (props: {
    kanban: KanbanPayload | undefined;
    table: TableDefinition<T>;
    tableApi: TableApi<T>;
  }) => ReactNode;
  'kanban-column'?: (props: { column: KanbanColumnPayload }) => ReactNode;
  'kanban-header'?: (props: { column: KanbanColumnPayload }) => ReactNode;
  'kanban-card'?: (props: KanbanCardSlotProps) => ReactNode;
  'kanban-empty'?: (props: { column: KanbanColumnPayload; emptyState: TableEmptyState }) => ReactNode;
  'kanban-footer'?: (props: { column: KanbanColumnPayload }) => ReactNode;
  [key: `header(${string})`]: ((props: { column: TableColumn }) => ReactNode) | undefined;
  [key: `cell(${string})`]: ((props: { column: TableColumn; row: T; rowIndex: number; value: TableCellValue }) => ReactNode) | undefined;
  [key: `filter(${string})`]: CustomFilterRenderer | undefined;
};

export type TableProps<T extends TableRow = TableRow> = {
  table?: TableResource<T> | TableDefinition<T>;
  loading?: boolean;
  showColumnToggle?: boolean;
  selectable?: boolean;
  autoVisit?: boolean;
  /** Optional Inertia partial reload prop keys passed to table, filter, and Kanban visits. */
  only?: string[];
  searchDebounce?: number;
  config?: TableConfiguration;
  reorderable?: boolean;
  filterBreakpoint?: ScreenBreakpoint | number;
  defaultView?: string;
  filterComponents?: CustomFilterComponentMap;
  slots?: TableSlots<T>;
  renderToolbar?: TableSlots<T>['toolbar'];
  beforeSearch?: ReactNode;
  afterSearch?: ReactNode;
  beforeActions?: ReactNode;
  afterActions?: ReactNode;
  renderViewSwitcher?: TableSlots<T>['view-switcher'];
  renderColumnToggle?: TableSlots<T>['column-toggle'];
  renderExports?: TableSlots<T>['exports'];
  renderActions?: TableSlots<T>['actions'];
  renderFilterButton?: TableSlots<T>['filter-button'];
  renderFilterHeader?: TableSlots<T>['filter-header'];
  renderFilters?: TableSlots<T>['filters'];
  renderFilterPanel?: TableSlots<T>['filter-panel'];
  renderKanban?: TableSlots<T>['kanban'];
  renderKanbanColumn?: TableSlots<T>['kanban-column'];
  renderKanbanHeader?: TableSlots<T>['kanban-header'];
  renderKanbanCard?: TableSlots<T>['kanban-card'];
  renderKanbanEmpty?: TableSlots<T>['kanban-empty'];
  renderKanbanFooter?: TableSlots<T>['kanban-footer'];
  renderTable?: TableSlots<T>['table'];
  renderThead?: TableSlots<T>['thead'];
  renderHeader?: TableSlots<T>['header'];
  renderHeaders?: Record<string, ((props: { column: TableColumn }) => ReactNode) | undefined>;
  renderLoadingState?: TableSlots<T>['loadingState'];
  renderTbody?: TableSlots<T>['tbody'];
  renderRow?: TableSlots<T>['row'];
  renderCells?: Record<string, ((props: { column: TableColumn; row: T; rowIndex: number; value: TableCellValue }) => ReactNode) | undefined>;
  renderEmptyState?: TableSlots<T>['emptyState'];
  renderPagination?: TableSlots<T>['pagination'];
  renderFilter?: Record<string, CustomFilterRenderer | undefined>;
  onPersistError?: (order: string[]) => void;
  onCustomAction?: CustomActionHandler;
  onRowClick?: (row: T, column: TableColumn | null, event: MouseEvent) => void;
  onCellClick?: (payload: CellClickPayload<T>) => void;
  onCellUpdated?: (payload: CellUpdatedPayload<T>) => void;
  onEditError?: (message: string) => void;
  onSearchChange?: (value: string) => void;
  onPerPageChange?: (value: number) => void;
  onPageClick?: (url: string | null) => void;
  onFilterChange?: (filters: ActiveFilterState[]) => void;
  onReorder?: (columns: string[]) => void;
  onViewChange?: (view: string) => void;
  onCardMove?: (payload: { cardId: string | number; fromColumn: string; toColumn: string; card?: KanbanCardPayload }) => void;
  onCardReorder?: (payload: { column: string; ids: Array<string | number> }) => void;
  onCardClick?: (payload: KanbanCardClickPayload) => void;
  onCardColumnClick?: (payload: KanbanCardColumnClickPayload) => void;
  onCardColumnUpdated?: (payload: CardColumnUpdatedPayload) => void;
  onColumnReorder?: (columnKeys: string[]) => void;
  onKanbanError?: (error: string) => void;
  onRetry?: () => void;
};

export type TableRef<T extends TableRow = TableRow> = {
  tableApi: TableApi<T>;
  actionsApi: UseActionsApi;
  state: Readonly<UseTableState<T>>;
  rows: T[];
  columns: TableDefinition<T>['columns'];
  visibleColumns: TableColumn[];
  hideableColumns: TableColumn[];
  pagination: TablePagination;
  sorting: TableSorting;
  search: string;
  activeView: string;
  switchView: (view: string) => void;
  availableViews: string[];
  hasBulkActions: boolean;
  hasFilters: boolean;
  isFiltersOpen: boolean;
  isLargeScreen: boolean;
  toggleFilters: () => void;
  closeFilters: () => void;
  hasSelectableRows: boolean;
  selectedItems: TableRowKey[];
  selectedRows: TableRowKey[];
  allItemsAreSelected: boolean;
  isNavigating: boolean;
  isPerformingAction: boolean;
  /** Updates local search immediately and submits a debounced Inertia visit when `autoVisit` is true. */
  setSearch: (value: string) => void;
  /** Updates page size and resets pagination to page 1. */
  setPerPage: (value: number) => void;
  /** Updates sort column and direction and resets pagination to page 1. */
  setSort: (column: TableColumn | string | null, direction?: 'asc' | 'desc' | null) => void;
  /** Toggles visibility of a toggleable column and syncs the URL query when `autoVisit` is true. */
  toggleColumn: (column: TableColumn | string) => void;
  toggleColumnVisibility: (attribute: string) => void;
  setColumnSticky: (column: TableColumn | string, sticky: boolean) => Promise<void>;
  makeSticky: (column: TableColumn | string) => Promise<void>;
  removeSticky: (column: TableColumn | string) => Promise<void>;
  reorderColumns: (order: string[]) => void;
  /** Applies multiple state changes in a single combined query visit when `autoVisit` is true. */
  putState: (nextState: Partial<TableDefinition<T>['state']>) => void;
  toggleItem: (key: TableRowKey | '*') => void;
  clearSelection: () => void;
  performAction: (action: TableAction, keys?: TableRowKey[]) => void;
};

export type { CellClickPayload };

const isStickyColumn = (column: TableColumn): boolean =>
  Boolean(column.sticky ?? column.meta.defaultToSticky);

const columnSelector = (attribute: string): string => {
  const escapedAttribute: string =
    typeof CSS !== 'undefined' && typeof CSS.escape === 'function'
      ? CSS.escape(attribute)
      : attribute.replace(/"/g, '\\"');

  return `th[data-column="${escapedAttribute}"]`;
};

const normalizeUrl = (value: TableUrlValue | undefined): TableUrl | null => {
  if (!value) {
    return null;
  }

  const normalized = typeof value === 'string' ? { url: value, target: null } : value;
  const url = safeNavigationUrl(normalized.url);
  return url ? { ...normalized, url } : null;
};

const currentUrl = (): string =>
  typeof window === 'undefined' ? '/' : `${window.location.pathname}${window.location.search}`;

const hasEditor = (row: TableRow, column: TableColumn): boolean =>
  Boolean(column.editor || row._column_editing?.[columnKey(column)]);

type MemoTableRowCellsProps = {
  row: TableRow;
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
  tableName: string;
  resolvedCellRenderers: Record<string, ((props: { column: TableColumn; row: TableRow; rowIndex: number; value: TableCellValue }) => ReactNode) | undefined>;
  onCellClick: (payload: CellClickPayload<TableRow>) => void;
  onToggleRowSelection: (row: TableRow) => void;
  onCellUpdated?: (payload: { row: TableRow; column: TableColumn; value: TableCellValue; previousValue: TableCellValue }) => void;
  onEditError?: (message: string) => void;
};

const MemoTableRowCells = memo(function MemoTableRowCells({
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
}: MemoTableRowCellsProps) {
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
            onChange={() => onToggleRowSelection(row)}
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
});

function TableContent<T extends TableRow>(
  props: TableProps<T>,
  ref: ForwardedRef<TableRef<T>>,
) {
  const {
    table: tableProp,
    loading = false,
    showColumnToggle = true,
    selectable: selectableProp = true,
    autoVisit = true,
    only,
    searchDebounce = 300,
    reorderable,
    filterBreakpoint,
    defaultView: defaultViewProp,
    filterComponents,
    slots,
    renderToolbar,
    beforeSearch,
    afterSearch,
    beforeActions,
    afterActions,
    renderViewSwitcher,
    renderColumnToggle,
    renderExports,
    renderActions,
    renderFilterButton,
    renderFilterHeader,
    renderFilters,
    renderFilterPanel,
    renderKanban,
    renderKanbanColumn,
    renderKanbanHeader,
    renderKanbanCard,
    renderKanbanEmpty,
    renderKanbanFooter,
    renderTable,
    renderThead,
    renderHeader,
    renderHeaders,
    renderLoadingState,
    renderTbody,
    renderRow,
    renderCells,
    renderEmptyState,
    renderPagination,
    renderFilter,
    onPersistError,
    onCustomAction,
    onRowClick,
    onCellClick,
    onCellUpdated,
    onEditError,
    onSearchChange,
    onPerPageChange,
    onPageClick,
    onFilterChange,
    onReorder,
    onViewChange,
    onCardMove,
    onCardReorder,
    onCardClick,
    onCardColumnClick,
    onCardColumnUpdated,
    onColumnReorder,
    onKanbanError,
    onRetry,
  } = props;

  const tableConfig = useTableConfiguration();
  const { isDark } = useTableDarkMode(tableConfig);
  const tableRootClasses = useMemo(
    () => twMerge(tableConfig.classes.root, isDark ? tableConfig.classes.rootDark : ''),
    [isDark, tableConfig.classes.root, tableConfig.classes.rootDark],
  );

  const tableDefinition = useMemo<TableDefinition<T>>(
    () => (isTableDefinition(tableProp) ? tableProp : normalizeTable<T>(tableProp ?? {})),
    [tableProp],
  );

  const handleCustomAction = useCallback(
    (
      action: TableAction,
      keys: TableRowKey[],
      onFinish: () => void,
      context?: CustomActionContext,
      hasChildListener = false,
    ): void | PromiseLike<void> => {
      if (onCustomAction) return onCustomAction(action, keys, onFinish, context);
      if (!hasChildListener && !onCustomAction) {
        onFinish();
      }
    },
    [onCustomAction],
  );

  const tableApi = useTable<T>(tableDefinition, true);
  const tableElementRef = useRef<HTMLTableElement | null>(null);
  const [stickyOffsets, setStickyOffsets] = useState<Record<string, number>>({});
  const [stickySides, setStickySides] = useState<Record<string, 'left' | 'right'>>({});
  const [selectedRows, setSelectedRows] = useState<Set<TableRowKey>>(() => new Set<TableRowKey>());
  const selectionMode: SelectionMode = 'page';
  const [isFiltersOpen, setIsFiltersOpen] = useState(false);

  const clearSelection = useCallback((): void => {
    setSelectedRows(new Set<TableRowKey>());
  }, []);

  const localSearch = tableApi.search;
  const searchTimeoutRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const { isLargeScreen } = useScreenSize({
    largeScreenBreakpoint: () => filterBreakpoint ?? 'lg',
  });

  const tableFilterLayout: TableFilterLayout = tableDefinition.filterLayout || 'drawer';

  const toggleFilters = useCallback((): void => {
    setIsFiltersOpen((prev) => !prev);
  }, []);

  const closeFilters = useCallback((): void => {
    setIsFiltersOpen(false);
  }, []);

  const tableHasFilters = useMemo((): boolean => {
    const def = tableDefinition || tableProp;
    if (def?.hasFilters === false) {
      return false;
    }
    return Boolean(def?.hasFilters || (Array.isArray(def?.filters) && def.filters.length > 0));
  }, [tableDefinition, tableProp]);

  const canReorderColumns = useMemo((): boolean => {
    if (typeof reorderable === 'boolean') {
      return reorderable;
    }
    const def = tableDefinition || tableProp;
    return Boolean(def?.reorderable ?? def?.meta?.reorderable);
  }, [reorderable, tableDefinition, tableProp]);

  const handleReorder = useCallback(
    (order: string[]): void => {
      tableApi.reorderColumns(order);
      onReorder?.(order);
    },
    [onReorder, tableApi],
  );

  const stickyHeader = Boolean(tableDefinition.stickyHeader);
  const rows = tableApi.rows;
  const visibleColumns = tableApi.visibleColumns;
  const hideableColumns = tableApi.hideableColumns;
  const pagination = tableApi.pagination;
  const rowNumberStart = pagination.from ?? 1;
  const sorting = tableApi.sorting;
  const isLoading = tableApi.loading;
  const hasRows = rows.length > 0;
  const hasTablePayload = tableProp !== null && typeof tableProp !== 'undefined';

  const tableError: TableErrorStateConfig | null = !hasTablePayload
    ? {
        title: tableConfig.labels.errorTitle,
        message: tableConfig.labels.errorMessage,
        icon: 'error',
        retry: true,
      }
    : null;

  const emptyState: TableEmptyState = tableDefinition.emptyState || {};

  const rowSelectionKey = tableDefinition.rowSelectionKey;
  const selectable = selectableProp && tableDefinition.selectable;
  const persistRowSelectionAcrossPages = tableDefinition.persistRowSelectionAcrossPages;

  const rowKey = useCallback(
    (row: T): TableRowKey | null => {
      if (!rowSelectionKey) {
        return null;
      }

      const value = row[rowSelectionKey];
      return typeof value === 'string' || typeof value === 'number' ? value : null;
    },
    [rowSelectionKey],
  );

  const selectableRows = useMemo(
    (): T[] => rows.filter((row: T): boolean => row._selectable !== false && rowKey(row) !== null),
    [rowKey, rows],
  );

  const hasSelectableRows = selectable && selectableRows.length > 0;
  const selectedRowKeys = useMemo(
    (): TableRowKey[] => Array.from(selectedRows),
    [selectedRows],
  );

  const bulkActions = useMemo(
    (): TableAction[] => tableDefinition.actions.filter((action: TableAction): boolean => Boolean(action.bulk) && !action.hidden),
    [tableDefinition.actions],
  );

  const exportActions = useMemo(
    (): TableExport[] => tableDefinition.exports.filter((exportAction: TableExport): boolean => !exportAction.hidden),
    [tableDefinition.exports],
  );

  const actionsApi = useActions<T>(tableDefinition, {
    onCustomAction: handleCustomAction,
    selectedKeys: selectedRowKeys,
    selectionMode,
  });

  const visibleColumnCount = Math.max(visibleColumns.length + (selectable ? 1 : 0), 1);

  const availableViews = useMemo(
    (): string[] => tableDefinition.views?.available ?? ['table'],
    [tableDefinition.views?.available],
  );
  const defaultView = defaultViewProp ?? tableDefinition.views?.default ?? 'table';
  const [activeView, setActiveView] = useState<string>(
    () => tableDefinition.views?.active ?? defaultView,
  );
  const prevActiveViewPropRef = useRef<string | undefined>(tableDefinition.views?.active);

  useEffect(() => {
    const incomingActive = tableDefinition.views?.active;
    if (incomingActive && incomingActive !== prevActiveViewPropRef.current) {
      prevActiveViewPropRef.current = incomingActive;
      setActiveView(incomingActive);
    }
  }, [tableDefinition.views?.active]);

  const hasMultipleViews = availableViews.length > 1;

  const allVisibleRowsSelected =
    hasSelectableRows &&
    selectableRows.every((row: T): boolean => {
      const key: TableRowKey | null = rowKey(row);
      return key !== null && selectedRows.has(key);
    });

  const stickySideFor = useCallback(
    (column: TableColumn): 'left' | 'right' => {
      const index: number = visibleColumns.findIndex(
        (visibleColumn: TableColumn): boolean => visibleColumn.attribute === column.attribute,
      );
      return index >= visibleColumns.length / 2 ? 'right' : 'left';
    },
    [visibleColumns],
  );

  const isColumnSticky = useCallback(
    (column: TableColumn): boolean => tableApi.isColumnSticky(column.attribute),
    [tableApi],
  );

  const measureStickyOffsets = useCallback(async (): Promise<void> => {
    const table = tableElementRef.current;

    if (!table) {
      setStickyOffsets({});
      setStickySides({});
      return;
    }

    const offsets: Record<string, number> = {};
    const sides: Record<string, 'left' | 'right'> = {};
    let leftOffset = 0;
    let rightOffset = 0;

    for (const column of visibleColumns) {
      if (!isStickyColumn(column) || stickySideFor(column) !== 'left') {
        continue;
      }

      offsets[column.attribute] = leftOffset;
      sides[column.attribute] = 'left';

      const headerCell = table.querySelector<HTMLElement>(columnSelector(column.attribute));
      leftOffset += headerCell?.offsetWidth ?? 0;
    }

    for (const column of [...visibleColumns].reverse()) {
      if (!isStickyColumn(column) || stickySideFor(column) !== 'right') {
        continue;
      }

      offsets[column.attribute] = rightOffset;
      sides[column.attribute] = 'right';

      const headerCell = table.querySelector<HTMLElement>(columnSelector(column.attribute));
      rightOffset += headerCell?.offsetWidth ?? 0;
    }

    setStickyOffsets(offsets);
    setStickySides(sides);
  }, [stickySideFor, visibleColumns]);

  useEffect(() => {
    tableApi.setLoading(loading);
  }, [loading, tableApi]);

  const stickySignature = visibleColumns
    .map((column: TableColumn): string => `${column.attribute}:${isStickyColumn(column) ? 'sticky' : 'static'}`)
    .join('|');

  useEffect(() => {
    void measureStickyOffsets();
  }, [measureStickyOffsets, stickySignature]);

  const rowsSignature = rows.map((row: T): TableRowKey | null => rowKey(row)).join('\u001f');
  const prevRowsSignatureRef = useRef(rowsSignature);
  const lastSearchRef = useRef(tableApi.search);

  useEffect(() => {
    if (prevRowsSignatureRef.current === rowsSignature) {
      return;
    }
    prevRowsSignatureRef.current = rowsSignature;

    const currentSearch = tableApi.search;
    if (!persistRowSelectionAcrossPages || currentSearch !== lastSearchRef.current) {
      clearSelection();
    }
    lastSearchRef.current = currentSearch;
  }, [clearSelection, persistRowSelectionAcrossPages, rowsSignature, tableApi.search]);

  useEffect(() => {
    void measureStickyOffsets();

    if (typeof ResizeObserver === 'undefined' || !tableElementRef.current) {
      return;
    }

    const observer = new ResizeObserver((): void => {
      void measureStickyOffsets();
    });
    observer.observe(tableElementRef.current);

    return () => {
      observer.disconnect();
    };
  }, [measureStickyOffsets]);

  useEffect(() => {
    return () => {
      if (searchTimeoutRef.current) {
        clearTimeout(searchTimeoutRef.current);
      }
    };
  }, []);

  const rowListeners = useRef({ onRowClick, onCellClick, onEditError });
  useEffect(() => {
    rowListeners.current = { onRowClick, onCellClick, onEditError };
  }, [onRowClick, onCellClick, onEditError]);
  const forwardEditError = useCallback((message: string) => rowListeners.current.onEditError?.(message), []);
  const hasRowClickListener = Boolean(onRowClick);
  const hasCellClickListener = Boolean(onCellClick);

  const visitResolvedUrl = useCallback(
    (value: TableUrlValue | undefined, event: MouseEvent): void => {
      const link: TableUrl | null = normalizeUrl(value);

      if (!link?.url || !autoVisit || event.defaultPrevented) {
        return;
      }

      if (link.target || isModifiedClick(event)) {
        openExternalUrl(link.url, isModifiedClick(event) ? '_blank' : link.target || '_blank');
        return;
      }

      visitUrl(link.url, {
        preserveScroll: link.preserveScroll ?? false,
        preserveState: link.preserveState ?? false,
      });
    },
    [autoVisit],
  );

  const handleRowClick = useCallback(
    (row: T, column: TableColumn | null, event: MouseEvent): void => {
      rowListeners.current.onRowClick?.(row, column, event);

      if (hasRowClickListener) {
        return;
      }

      visitResolvedUrl(row._url, event);
    },
    [hasRowClickListener, visitResolvedUrl],
  );

  const handleCellClick = useCallback(
    (payload: CellClickPayload<T>): void => {
      rowListeners.current.onCellClick?.(payload);
    },
    [],
  );

  const handleForwardedCellClick = useCallback(
    (payload: CellClickPayload<TableRow>): void => {
      handleCellClick(payload as CellClickPayload<T>);
    },
    [handleCellClick],
  );

  const queryKey = useCallback(
    (key: QueryStateKey): string => {
      if (key === 'view') {
        const kanbanViewKey = tableDefinition.kanban?.queryString?.view;
        if (typeof kanbanViewKey === 'string' && kanbanViewKey !== '') {
          return kanbanViewKey;
        }
      }

      const queryString: TableMetaValue = tableDefinition.meta.queryString;

      if (queryString && typeof queryString === 'object' && !Array.isArray(queryString)) {
        const configuredKey = queryString[key];

        if (typeof configuredKey === 'string') {
          return configuredKey;
        }
      }

      return tableDefinition.name ? `${tableDefinition.name}[${key}]` : key;
    },
    [tableDefinition.kanban?.queryString?.view, tableDefinition.meta.queryString, tableDefinition.name],
  );

  const queryKeyAliases = useCallback(
    (key: QueryStateKey): string[] => {
      const keys: string[] = [queryKey(key), key];

      if (tableDefinition.name) {
        keys.push(`${tableDefinition.name}[${key}]`);
      }

      if (key === 'view' && tableDefinition.kanban?.queryString?.view) {
        keys.push(tableDefinition.kanban.queryString.view);
      }

      return [...new Set(keys)];
    },
    [queryKey, tableDefinition.kanban, tableDefinition.name],
  );

  const { visitWithQuery, visitDirect } = useTableQueryVisit<QueryStateKey>({
    only,
    queryKey,
    queryKeyAliases,
  });

  const retryTable = useCallback((): void => {
    onRetry?.();

    if (autoVisit) {
      visitDirect(currentUrl());
    }
  }, [autoVisit, onRetry, visitDirect]);

  const switchView = useCallback(
    (view: string): void => {
      setActiveView(view);
      onViewChange?.(view);

      if (autoVisit) {
        visitWithQuery({ view });
      }
    },
    [autoVisit, onViewChange, visitWithQuery],
  );

  const updateSearch = useCallback(
    (value: string): void => {
      clearSelection();
      tableApi.setSearch(value);
      onSearchChange?.(value);

      if (!autoVisit) {
        return;
      }

      if (searchTimeoutRef.current) {
        clearTimeout(searchTimeoutRef.current);
      }

      searchTimeoutRef.current = setTimeout((): void => {
        visitWithQuery(
          { search: value, page: null, cursor: null },
          () => tableApi.clearPendingSearch(value),
        );
      }, searchDebounce);
    },
    [autoVisit, clearSelection, onSearchChange, searchDebounce, tableApi, visitWithQuery],
  );

  const updatePerPage = useCallback(
    (value: number): void => {
      tableApi.setPerPage(value);
      onPerPageChange?.(value);

      if (autoVisit) {
        visitWithQuery({
          perPage: value === pagination.defaultPerPage ? null : value,
          page: null,
          cursor: null,
        });
      }
    },
    [autoVisit, onPerPageChange, pagination.defaultPerPage, tableApi, visitWithQuery],
  );

  const sortColumn = useCallback(
    (payload: SortPayload): void => {
      tableApi.setSort(payload.column.attribute, payload.direction);

      if (!autoVisit) {
        return;
      }

      visitWithQuery({
        sort: payload.column.attribute,
        direction: payload.direction,
        page: null,
        cursor: null,
      });
    },
    [autoVisit, tableApi, visitWithQuery],
  );

  const currentQueryValue = useCallback(
    (key: QueryStateKey): string | null => {
      if (typeof window === 'undefined') {
        return null;
      }

      const url: URL = new URL(currentUrl(), window.location.origin);

      for (const alias of queryKeyAliases(key)) {
        const value: string | null = url.searchParams.get(alias);

        if (value) {
          return value;
        }
      }

      return null;
    },
    [queryKeyAliases],
  );

  const currentDirection = useCallback((): 'asc' | 'desc' | null => {
    const value: string | null = sorting.direction ?? currentQueryValue('direction');

    return value === 'asc' || value === 'desc' ? value : null;
  }, [currentQueryValue, sorting.direction]);

  const visitPage = useCallback(
    (url: string | null): void => {
      onPageClick?.(url);

      if (autoVisit && url) {
        visitDirect(url);
      }
    },
    [autoVisit, onPageClick, visitDirect],
  );

  const hiddenColumnAttributes = useCallback(
    (overrideColumns?: TableColumn[]): string[] => {
      const activeVisible = overrideColumns ?? visibleColumns;
      return tableDefinition.columns
        .filter(
          (column: TableColumn): boolean =>
            !activeVisible.some((visibleColumn: TableColumn): boolean => visibleColumn.attribute === column.attribute),
        )
        .map((column: TableColumn): string => column.attribute);
    },
    [tableDefinition.columns, visibleColumns],
  );

  const stickyColumnAttributes = useCallback(
    (): string[] =>
      visibleColumns
        .filter((column: TableColumn): boolean => tableApi.isColumnSticky(column.attribute))
        .map((column: TableColumn): string => column.attribute),
    [tableApi, visibleColumns],
  );

  const currentExportState = (): TableState => {
    const exportState: TableState = {
      page: pagination.currentPage,
      perPage: pagination.perPage,
      cursor: null,
      search: localSearch,
      sort: sorting.column,
      direction: currentDirection(),
      columns: hiddenColumnAttributes(),
      sticky: stickyColumnAttributes(),
    };

    const stateFilters = tableDefinition.state?.filters;
    if (stateFilters !== undefined && stateFilters !== null) {
      exportState.filters = stateFilters;
    }

    return exportState;
  };

  const syncColumnsQuery = useCallback(
    (overrideColumns?: TableColumn[]): void => {
      if (!autoVisit) {
        return;
      }

      const columns: string[] = hiddenColumnAttributes(overrideColumns);

      visitWithQuery({
        columns: columns.length === 0 ? null : columns,
      });
    },
    [autoVisit, hiddenColumnAttributes, visitWithQuery],
  );

  const toggleColumnVisibility = useCallback(
    (attribute: string): void => {
      const nextVisible = tableApi.columns.filter((c) => {
        if (c.attribute === attribute && c.toggleable) {
          return !tableApi.isColumnVisible(attribute);
        }
        return tableApi.isColumnVisible(c.attribute);
      });
      tableApi.toggleColumnVisibility(attribute);
      syncColumnsQuery(nextVisible);
    },
    [syncColumnsQuery, tableApi],
  );

  const hideColumn = useCallback(
    (column: TableColumn): void => {
      if (!tableApi.isColumnVisible(column.attribute)) {
        return;
      }

      const nextVisible = visibleColumns.filter((c) => c.attribute !== column.attribute);
      tableApi.setColumnVisibility(column.attribute, false);
      syncColumnsQuery(nextVisible);
    },
    [syncColumnsQuery, tableApi, visibleColumns],
  );

  const toggleColumnSticky = useCallback(
    async (column: TableColumn): Promise<void> => {
      const nextSticky = !tableApi.isColumnSticky(column.attribute);
      tableApi.toggleColumnSticky(column.attribute);

      if (autoVisit) {
        const nextStickies = visibleColumns
          .filter((c) => (c.attribute === column.attribute ? nextSticky : tableApi.isColumnSticky(c.attribute)))
          .map((c) => c.attribute);
        visitWithQuery({
          sticky: nextStickies,
        });
      }
    },
    [autoVisit, tableApi, visibleColumns, visitWithQuery],
  );

  const toggleRowSelection = useCallback(
    (row: T): void => {
      const key: TableRowKey | null = rowKey(row);

      if (key === null) {
        return;
      }

      setSelectedRows((prev) => {
        const next = new Set(prev);
        if (next.has(key)) {
          next.delete(key);
        } else {
          next.add(key);
        }
        return next;
      });
    },
    [rowKey],
  );

  const toggleAllVisibleRows = useCallback((): void => {
    setSelectedRows((prev) => {
      const next = new Set(prev);
      if (allVisibleRowsSelected) {
        selectableRows.forEach((row: T): void => {
          const key = rowKey(row);
          if (key !== null) next.delete(key);
        });
      } else {
        selectableRows.forEach((row: T): void => {
          const key = rowKey(row);
          if (key !== null) next.add(key);
        });
      }
      return next;
    });
  }, [allVisibleRowsSelected, rowKey, selectableRows]);

  const setSearch = useCallback((value: string): void => updateSearch(value), [updateSearch]);
  const setPerPage = useCallback((value: number): void => updatePerPage(value), [updatePerPage]);

  const setSort = useCallback(
    (column: TableColumn | string | null, direction: 'asc' | 'desc' | null = 'asc'): void => {
      const attribute: string | null = column === null ? null : columnKey(column);
      tableApi.setSort(attribute, direction);

      if (!autoVisit) {
        return;
      }

      visitWithQuery({
        sort: attribute,
        direction: attribute === null ? null : direction,
        page: null,
        cursor: null,
      });
    },
    [autoVisit, tableApi, visitWithQuery],
  );

  const toggleColumn = useCallback(
    (column: TableColumn | string): void => {
      toggleColumnVisibility(columnKey(column));
    },
    [toggleColumnVisibility],
  );

  const setColumnSticky = useCallback(
    async (column: TableColumn | string, sticky: boolean): Promise<void> => {
      const attr = columnKey(column);
      tableApi.setColumnSticky(attr, sticky);
      await measureStickyOffsets();

      if (autoVisit) {
        const nextStickies = visibleColumns
          .filter((c) => (c.attribute === attr ? sticky : tableApi.isColumnSticky(c.attribute)))
          .map((c) => c.attribute);
        visitWithQuery({
          sticky: nextStickies,
        });
      }
    },
    [autoVisit, measureStickyOffsets, tableApi, visibleColumns, visitWithQuery],
  );

  const makeSticky = useCallback(
    (column: TableColumn | string): Promise<void> => setColumnSticky(column, true),
    [setColumnSticky],
  );

  const removeSticky = useCallback(
    (column: TableColumn | string): Promise<void> => setColumnSticky(column, false),
    [setColumnSticky],
  );

  const putState = useCallback(
    (nextState: Partial<TableDefinition<T>['state']>): void => {
      const queryUpdates: Record<string, QueryValue> = {};
      let submittedSearch: string | undefined;

      if (typeof nextState.search === 'string') {
        submittedSearch = nextState.search;
        clearSelection();
        tableApi.setSearch(nextState.search);
        onSearchChange?.(nextState.search);
        if (searchTimeoutRef.current) {
          clearTimeout(searchTimeoutRef.current);
        }
        queryUpdates.search = nextState.search;
        queryUpdates.page = null;
        queryUpdates.cursor = null;
      }

      if (typeof nextState.perPage === 'number') {
        tableApi.setPerPage(nextState.perPage);
        onPerPageChange?.(nextState.perPage);
        queryUpdates.perPage = nextState.perPage === pagination.defaultPerPage ? null : nextState.perPage;
        queryUpdates.page = null;
        queryUpdates.cursor = null;
      }

      if (typeof nextState.sort === 'string' || nextState.sort === null) {
        const direction: 'asc' | 'desc' | null =
          nextState.direction === 'asc' || nextState.direction === 'desc' ? nextState.direction : null;
        tableApi.setSort(nextState.sort, direction);
        queryUpdates.sort = nextState.sort;
        queryUpdates.direction = nextState.sort === null ? null : direction;
        queryUpdates.page = null;
        queryUpdates.cursor = null;
      }

      if (nextState.filters !== undefined) {
        queryUpdates.filters = Object.keys(nextState.filters ?? {}).length ? JSON.stringify(nextState.filters) : null;
        queryUpdates.page = null;
        queryUpdates.cursor = null;
      }

      if (typeof nextState.page === 'number') {
        queryUpdates.page = nextState.page <= 1 ? null : nextState.page;
        queryUpdates.cursor = null;
      }

      if (nextState.columns && typeof nextState.columns === 'object' && !Array.isArray(nextState.columns)) {
        const columnVisibilityPatch = nextState.columns as Record<string, boolean>;
        Object.entries(columnVisibilityPatch).forEach(([attribute, visible]: [string, boolean]): void => {
          if (typeof visible === 'boolean') {
            tableApi.setColumnVisibility(attribute, visible);
          }
        });

        const nextHidden = tableApi.columns
          .filter((col) => {
            const patch = columnVisibilityPatch[col.attribute];
            const isVisible = col.toggleable && typeof patch === 'boolean'
              ? patch
              : tableApi.isColumnVisible(col.attribute);
            return !isVisible;
          })
          .map((col) => col.attribute);
        queryUpdates.columns = nextHidden.length === 0 ? null : nextHidden;
      }

      if (Array.isArray(nextState.sticky)) {
        tableDefinition.columns.forEach((column: TableColumn): void => {
          tableApi.setColumnSticky(column.attribute, nextState.sticky?.includes(column.attribute) ?? false);
        });
        void measureStickyOffsets();
        queryUpdates.sticky = nextState.sticky;
      }

      if (autoVisit && Object.keys(queryUpdates).length > 0) {
        visitWithQuery(
          queryUpdates,
          submittedSearch !== undefined ? () => tableApi.clearPendingSearch(submittedSearch) : undefined,
        );
      }
    },
    [
      autoVisit,
      clearSelection,
      measureStickyOffsets,
      onPerPageChange,
      onSearchChange,
      pagination.defaultPerPage,
      tableApi,
      tableDefinition.columns,
      visitWithQuery,
    ],
  );

  const toggleItem = useCallback(
    (key: TableRowKey | '*'): void => {
      if (key === '*') {
        toggleAllVisibleRows();
        return;
      }

      const row: T | undefined = rows.find((currentRow: T): boolean => rowKey(currentRow) === key);

      if (row) {
        toggleRowSelection(row);
      }
    },
    [rowKey, rows, toggleAllVisibleRows, toggleRowSelection],
  );

  const performAction = useCallback(
    (action: TableAction, keys?: TableRowKey[]): void => {
      actionsApi.performAction(action, keys ?? selectedRowKeys, selectionMode);
    },
    [actionsApi, selectedRowKeys, selectionMode],
  );

  const handleForwardedToggleRowSelection = useCallback(
    (row: TableRow): void => {
      toggleRowSelection(row as T);
    },
    [toggleRowSelection],
  );

  const handleForwardedCellUpdated = useCallback(
    (payload: { row: TableRow; column: TableColumn; value: TableCellValue; previousValue: TableCellValue }): void => {
      onCellUpdated?.(payload as CellUpdatedPayload<T>);
    },
    [onCellUpdated],
  );

  useImperativeHandle(
    ref,
    () => ({
      tableApi,
      actionsApi,
      state: tableApi.state,
      rows,
      columns: tableApi.columns,
      visibleColumns,
      hideableColumns,
      pagination,
      sorting,
      search: tableApi.search,
      activeView,
      switchView,
      availableViews,
      hasBulkActions: bulkActions.length > 0,
      hasFilters: Boolean(tableDefinition.hasFilters),
      isFiltersOpen,
      isLargeScreen,
      toggleFilters,
      closeFilters,
      hasSelectableRows,
      selectedItems: selectedRowKeys,
      selectedRows: selectedRowKeys,
      allItemsAreSelected: allVisibleRowsSelected,
      isNavigating: isLoading,
      isPerformingAction: actionsApi.isPerformingAction,
      setSearch,
      setPerPage,
      setSort,
      toggleColumn,
      toggleColumnVisibility,
      setColumnSticky,
      makeSticky,
      removeSticky,
      reorderColumns: tableApi.reorderColumns,
      putState,
      toggleItem,
      clearSelection,
      performAction,
    }),
    [
      actionsApi,
      activeView,
      allVisibleRowsSelected,
      availableViews,
      bulkActions.length,
      clearSelection,
      closeFilters,
      hasSelectableRows,
      hideableColumns,
      isFiltersOpen,
      isLargeScreen,
      isLoading,
      makeSticky,
      pagination,
      performAction,
      putState,
      removeSticky,
      rows,
      selectedRowKeys,
      setColumnSticky,
      setPerPage,
      setSearch,
      setSort,
      sorting,
      switchView,
      tableApi,
      tableDefinition.hasFilters,
      toggleColumn,
      toggleColumnVisibility,
      toggleFilters,
      toggleItem,
      visibleColumns,
    ],
  );

  const resolvedHeaderRenderers = useMemo(() => {
    const map: Record<string, ((props: { column: TableColumn }) => ReactNode) | undefined> = {
      ...(renderHeaders ?? {}),
    };
    if (slots) {
      for (const [key, val] of Object.entries(slots)) {
        if (key.startsWith('header(') && key.endsWith(')') && typeof val === 'function') {
          map[key] = val as (props: { column: TableColumn }) => ReactNode;
        }
      }
    }
    return map;
  }, [renderHeaders, slots]);

  const resolvedCellRenderers = useMemo(() => {
    const map: Record<string, ((props: { column: TableColumn; row: T; rowIndex: number; value: TableCellValue }) => ReactNode) | undefined> = {
      ...(renderCells ?? {}),
    };
    if (slots) {
      for (const [key, val] of Object.entries(slots)) {
        if (key.startsWith('cell(') && key.endsWith(')') && typeof val === 'function') {
          map[key] = val as (props: { column: TableColumn; row: T; rowIndex: number; value: TableCellValue }) => ReactNode;
        }
      }
    }
    return map;
  }, [renderCells, slots]);

  const resolvedFilterSlots = useMemo<FilterSlotsMap>(() => {
    const map: FilterSlotsMap = { ...(renderFilter ?? {}) };
    if (slots) {
      for (const [key, val] of Object.entries(slots)) {
        if ((key.startsWith('filter(') || key.startsWith('filter-')) && typeof val === 'function') {
          map[key] = val as CustomFilterRenderer;
        }
      }
    }
    return map;
  }, [renderFilter, slots]);

  const toolbarRenderer = renderToolbar ?? slots?.toolbar;
  const beforeSearchContent = beforeSearch ?? (typeof slots?.beforeSearch === 'function' ? slots.beforeSearch() : slots?.beforeSearch);
  const afterSearchContent = afterSearch ?? (typeof slots?.afterSearch === 'function' ? slots.afterSearch() : slots?.afterSearch);
  const beforeActionsContent = beforeActions ?? (typeof slots?.beforeActions === 'function' ? slots.beforeActions() : slots?.beforeActions);
  const afterActionsContent = afterActions ?? (typeof slots?.afterActions === 'function' ? slots.afterActions() : slots?.afterActions);
  const viewSwitcherRenderer = renderViewSwitcher ?? slots?.['view-switcher'];
  const columnToggleRenderer = renderColumnToggle ?? slots?.['column-toggle'];
  const exportsRenderer = renderExports ?? slots?.exports;
  const actionsRenderer = renderActions ?? slots?.actions;
  const filterButtonRenderer = renderFilterButton ?? slots?.['filter-button'];
  const filterHeaderRenderer = renderFilterHeader ?? slots?.['filter-header'];
  const filtersRenderer = renderFilters ?? slots?.filters;
  const filterPanelRenderer = renderFilterPanel ?? slots?.['filter-panel'];
  const kanbanRenderer = renderKanban ?? slots?.kanban;
  const kanbanColumnRenderer = renderKanbanColumn ?? slots?.['kanban-column'];
  const kanbanHeaderRenderer = renderKanbanHeader ?? slots?.['kanban-header'];
  const kanbanCardRenderer = renderKanbanCard ?? slots?.['kanban-card'];
  const kanbanEmptyRenderer = renderKanbanEmpty ?? slots?.['kanban-empty'];
  const kanbanFooterRenderer = renderKanbanFooter ?? slots?.['kanban-footer'];
  const tableRenderer = renderTable ?? slots?.table;
  const theadRenderer = renderThead ?? slots?.thead;
  const headerRenderer = renderHeader ?? slots?.header;
  const loadingStateRenderer = renderLoadingState ?? slots?.loadingState;
  const tbodyRenderer = renderTbody ?? slots?.tbody;
  const rowRenderer = renderRow ?? slots?.row;
  const emptyStateRenderer = renderEmptyState ?? slots?.emptyState;
  const paginationRenderer = renderPagination ?? slots?.pagination;

  const filterComponentsMap = useMemo<CustomFilterComponentMap>(
    () => filterComponents ?? {},
    [filterComponents],
  );

  return (
    <QueryVisitContext.Provider value={visitWithQuery}>
    <TableContextProvider table={tableDefinition}>
      <CustomActionProvider handler={handleCustomAction}>
        <FilterSlotsProvider slots={resolvedFilterSlots}>
          <CustomFilterComponentsProvider components={filterComponentsMap}>
            <div className="flex w-full min-w-0 gap-4">
              <div className="min-w-0 flex-1 overflow-x-auto">
                <section
                  className={tableRootClasses}
                  data-dark-mode={isDark ? 'enabled' : 'disabled'}
                  data-dark-class={tableConfig.darkMode.class}
                  data-dark-attribute={tableConfig.darkMode.attribute}
                  data-test="zonvoir-table"
                >
                  <div className="zonvoir-table-wrapper flex w-full items-start overflow-hidden">
                    <div className="flex min-w-0 flex-1 flex-col transition-all duration-300">
                      <header className={tableConfig.classes.toolbar}>
                        <h2 className="sr-only">{tableDefinition.name}</h2>

                        {toolbarRenderer ? (
                          toolbarRenderer({ table: tableDefinition, tableApi })
                        ) : (
                          <div className={tableConfig.classes.toolbarContent}>
                            <div className={tableConfig.classes.toolbarSearch}>
                              {beforeSearchContent}
                              <label className={[tableConfig.classes.search, 'group'].join(' ')}>
                                <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-slate-400 transition-colors group-focus-within:text-[var(--zt-primary,#64748b)]">
                                  <CommonIcon icon="search" className="h-4 w-4" />
                                </span>
                                <input
                                  name="search"
                                  value={localSearch}
                                  type="search"
                                  autoComplete="off"
                                  className={tableConfig.classes.searchInput}
                                  placeholder={tableConfig.labels.search}
                                  onChange={(e) => updateSearch(e.target.value)}
                                />
                              </label>
                              {afterSearchContent}
                            </div>

                            <div className={tableConfig.classes.toolbarActions}>
                              {beforeActionsContent}

                              {viewSwitcherRenderer ? (
                                viewSwitcherRenderer({
                                  activeView,
                                  availableViews,
                                  setView: switchView,
                                })
                              ) : hasMultipleViews ? (
                                <KanbanViewSwitcher
                                  activeView={activeView}
                                  availableViews={availableViews}
                                  onUpdateActiveView={switchView}
                                />
                              ) : null}

                              {columnToggleRenderer ? (
                                columnToggleRenderer({ tableApi })
                              ) : activeView === 'table' && showColumnToggle && hideableColumns.length > 0 ? (
                                <ToggleColumnsDropdown
                                  columns={hideableColumns}
                                  allColumns={tableApi.columns ?? tableDefinition.columns}
                                  isColumnVisible={tableApi.isColumnVisible}
                                  reorderable={canReorderColumns}
                                  table={tableDefinition}
                                  tableApi={tableApi}
                                  onToggle={toggleColumnVisibility}
                                  onPersistError={onPersistError}
                                onReorder={handleReorder}
                                />
                              ) : null}

                              {exportsRenderer ? (
                                exportsRenderer({
                                  table: tableDefinition,
                                  selectedKeys: selectedRowKeys,
                                  state: currentExportState(),
                                })
                              ) : (
                                <TableExports
                                  exports={exportActions}
                                  selectedKeys={selectedRowKeys}
                                  state={currentExportState()}
                                />
                              )}

                              {actionsRenderer ? (
                                actionsRenderer({ table: tableDefinition, tableApi })
                              ) : bulkActions.length > 0 ? (
                                <div className={tableConfig.classes.bulkActions} data-test="bulk-actions">
                                  <TableBulkActions
                                    actions={bulkActions}
                                    table={tableDefinition}
                                    selectedKeys={selectedRowKeys}
                                    selectionMode={selectionMode}
                                  />
                                </div>
                              ) : null}

                              {afterActionsContent}

                              {filterButtonRenderer ? (
                                filterButtonRenderer({
                                  table: tableDefinition,
                                  open: isFiltersOpen,
                                  toggle: toggleFilters,
                                  tableApi,
                                })
                              ) : tableHasFilters ? (
                                <TableFilterButton
                                  open={isFiltersOpen}
                                  table={tableDefinition}
                                  onToggle={toggleFilters}
                                />
                              ) : null}
                            </div>
                          </div>
                        )}
                      </header>

                      {(isFiltersOpen && tableFilterLayout === 'header') || filterHeaderRenderer ? (
                        filterHeaderRenderer ? (
                          filterHeaderRenderer({
                            table: tableDefinition,
                            open: isFiltersOpen,
                            close: closeFilters,
                            tableApi,
                          })
                        ) : tableHasFilters && isFiltersOpen && tableFilterLayout === 'header' ? (
                          <TableFilterHeader
                            open={isFiltersOpen}
                            table={tableDefinition}
                            autoVisit={autoVisit}
                            only={only}
                            onClose={closeFilters}
                            onFilterChange={(filters) => onFilterChange?.(filters)}
                          />
                        ) : null
                      ) : null}

                      {activeView === 'kanban' ? (
                        <div className="p-4" data-test="kanban-view-container">
                          {kanbanRenderer ? (
                            kanbanRenderer({
                              kanban: tableDefinition.kanban,
                              table: tableDefinition,
                              tableApi,
                            })
                          ) : tableDefinition.kanban ? (
                            <KanbanBoard
                              kanban={tableDefinition.kanban}
                              table={tableDefinition}
                              autoVisit={autoVisit}
                              only={only}
                              renderColumn={kanbanColumnRenderer}
                              renderHeader={kanbanHeaderRenderer}
                              renderCard={kanbanCardRenderer}
                              renderEmpty={kanbanEmptyRenderer}
                              renderFooter={kanbanFooterRenderer}
                              onCardMove={onCardMove}
                              onCardReorder={onCardReorder}
                              onCardClick={onCardClick}
                              onCardColumnClick={onCardColumnClick}
                              onCardColumnUpdated={onCardColumnUpdated}
                              onColumnReorder={onColumnReorder}
                              onEditError={onEditError ? forwardEditError : undefined}
                              onError={onKanbanError}
                            />
                          ) : null}
                        </div>
                      ) : (
                        <>
                          <div className={tableConfig.classes.scroll} data-test="table-scroll-container">
                        {tableRenderer ? (
                          tableRenderer({
                            columns: visibleColumns,
                            rows,
                            table: tableDefinition,
                            tableApi,
                          })
                        ) : (
                          <table ref={tableElementRef} className={tableConfig.classes.table}>
                            {theadRenderer ? (
                              theadRenderer({
                                columns: visibleColumns,
                                sorting,
                                sticky: stickyHeader,
                                stickyOffsets,
                                stickySides,
                                isColumnSticky,
                                sortColumn,
                                toggleColumnSticky,
                                hideColumn,
                                selectable,
                                allVisibleRowsSelected,
                                hasSelectableRows,
                                toggleAllVisibleRows,
                              })
                            ) : (
                              <TableHeader
                                columns={visibleColumns}
                                allColumns={tableApi.columns ?? tableDefinition.columns}
                                sorting={sorting}
                                sticky={stickyHeader}
                                stickyOffsets={stickyOffsets}
                                stickySides={stickySides}
                                isColumnSticky={isColumnSticky}
                                reorderable={canReorderColumns}
                                table={tableDefinition}
                                tableApi={tableApi}
                                renderHeader={headerRenderer}
                                headerRenderers={resolvedHeaderRenderers}
                                onSort={sortColumn}
                                onStick={toggleColumnSticky}
                                onHide={hideColumn}
                                onPersistError={onPersistError}
                                onReorder={handleReorder}
                                prefix={
                                  selectable ? (
                                    <th className={tableConfig.classes.selectionHeader}>
                                      <CommonCheckbox
                                        checked={allVisibleRowsSelected}
                                        disabled={!hasSelectableRows}
                                        ariaLabel={tableConfig.labels.selectAllRows}
                                        onChange={toggleAllVisibleRows}
                                      />
                                    </th>
                                  ) : undefined
                                }
                              />
                            )}

                            {isLoading && loadingStateRenderer ? (
                              <tbody>
                                {loadingStateRenderer({
                                  table: tableDefinition,
                                  tableApi,
                                  columns: visibleColumns,
                                  colspan: visibleColumnCount,
                                })}
                              </tbody>
                            ) : isLoading ? (
                              <LoadingState colspan={visibleColumnCount} message={tableConfig.labels.loading} />
                            ) : tableError ? (
                              <TableErrorState
                                title={tableError.title}
                                message={tableError.message}
                                icon={tableError.icon}
                                retry={tableError.retry}
                                action={tableError.action ?? null}
                                colspan={visibleColumnCount}
                                onRetry={retryTable}
                              />
                            ) : hasRows ? (
                              tbodyRenderer ? (
                                tbodyRenderer({
                                  columns: visibleColumns,
                                  rows,
                                  table: tableDefinition,
                                  tableApi,
                                  stickyOffsets,
                                  stickySides,
                                  rowNumberStart,
                                  autoVisit,
                                  hasCellClickListener,
                                  handleRowClick,
                                  handleCellClick,
                                  selectable,
                                  rowKey,
                                  selectedRows,
                                  toggleRowSelection,
                                })
                              ) : (
                                <TableBody
                                  columns={visibleColumns}
                                  rows={rows}
                                  table={tableDefinition}
                                  stickyOffsets={stickyOffsets}
                                  stickySides={stickySides}
                                  rowNumberStart={rowNumberStart}
                                  autoVisit={autoVisit}
                                  hasCellClickListener={hasCellClickListener}
                                  onRowClick={handleRowClick}
                                  onCellClick={handleCellClick}
                                  onCellUpdated={onCellUpdated}
                                  onEditError={onEditError ? forwardEditError : undefined}
                                  renderRow={({ row, rowIndex, columns: bodyCols }) =>
                                    rowRenderer ? (
                                      rowRenderer({
                                        row,
                                        rowIndex,
                                        columns: bodyCols,
                                        table: tableDefinition,
                                        tableApi,
                                      })
                                    ) : (
                                      <MemoTableRowCells
                                        row={row}
                                        rowIndex={rowIndex}
                                        visibleColumns={visibleColumns}
                                        selectable={selectable}
                                        isSelected={rowKey(row) !== null && selectedRows.has(rowKey(row)!)}
                                        isSelectionDisabled={row._selectable === false || rowKey(row) === null}
                                        selectionCellClass={tableConfig.classes.selectionCell}
                                        selectRowLabel={tableConfig.labels.selectRow}
                                        rowNumberStart={rowNumberStart}
                                        autoVisit={autoVisit}
                                        hasCellClickListener={hasCellClickListener}
                                        stickyOffsets={stickyOffsets}
                                        stickySides={stickySides}
                                        tableClass={typeof tableDefinition.meta.table === 'string' ? tableDefinition.meta.table : null}
                                        tableName={tableDefinition.name}
                                        resolvedCellRenderers={resolvedCellRenderers as MemoTableRowCellsProps['resolvedCellRenderers']}
                                        onCellClick={handleForwardedCellClick}
                                        onToggleRowSelection={handleForwardedToggleRowSelection}
                                        onCellUpdated={onCellUpdated ? handleForwardedCellUpdated : undefined}
                                        onEditError={onEditError ? forwardEditError : undefined}
                                      />
                                    )
                                  }
                                />
                              )
                            ) : emptyStateRenderer ? (
                              <EmptyState colspan={visibleColumnCount}>
                                {emptyStateRenderer({
                                  table: tableDefinition,
                                  tableApi,
                                  emptyState,
                                  action: emptyState.action ?? null,
                                  columns: visibleColumns,
                                  rows,
                                  colspan: visibleColumnCount,
                                })}
                              </EmptyState>
                            ) : (
                              <EmptyState
                                title={emptyState.title}
                                message={emptyState.message}
                                icon={emptyState.icon}
                                action={emptyState.action ?? null}
                                colspan={visibleColumnCount}
                              />
                            )}
                          </table>
                        )}
                      </div>

                      {pagination.enabled ? (
                        <footer className={tableConfig.classes.paginationContainer}>
                          {paginationRenderer ? (
                            paginationRenderer({ pagination, table: tableDefinition, tableApi })
                          ) : (
                            <TablePaginationComponent
                              selectable={selectable}
                              selectedRows={selectedRows}
                              pagination={pagination}
                              onPerPageChange={updatePerPage}
                              onPageClick={visitPage}
                            />
                          )}
                        </footer>
                      ) : null}
                        </>
                      )}
                    </div>
                  </div>
                </section>
              </div>

              {(isFiltersOpen && tableFilterLayout !== 'header') || filtersRenderer || filterPanelRenderer ? (
                filtersRenderer ? (
                  filtersRenderer({
                    table: tableDefinition,
                    open: isFiltersOpen,
                    close: closeFilters,
                    layout: tableFilterLayout,
                    isLargeScreen,
                    tableApi,
                  })
                ) : filterPanelRenderer ? (
                  filterPanelRenderer({
                    table: tableDefinition,
                    open: isFiltersOpen,
                    close: closeFilters,
                    isLargeScreen,
                    tableApi,
                  })
                ) : isFiltersOpen && tableHasFilters && tableFilterLayout !== 'header' ? (
                  (tableFilterLayout === 'drawer' || tableFilterLayout === 'panel') && isLargeScreen ? (
                    <div className="w-[320px] rounded-lg shrink-0 ml-2">
                      <TableFilterPanel
                        open={isFiltersOpen}
                        table={tableDefinition}
                        autoVisit={autoVisit}
                        only={only}
                        onClose={closeFilters}
                        onFilterChange={(filters) => onFilterChange?.(filters)}
                      />
                    </div>
                  ) : tableFilterLayout === 'drawer' || tableFilterLayout === 'panel' ? (
                    <TableFilterDrawer
                      open={isFiltersOpen}
                      table={tableDefinition}
                      autoVisit={autoVisit}
                      only={only}
                      onClose={closeFilters}
                      onFilterChange={(filters) => onFilterChange?.(filters)}
                    />
                  ) : null
                ) : null
              ) : null}
            </div>
          </CustomFilterComponentsProvider>
        </FilterSlotsProvider>
      </CustomActionProvider>
    </TableContextProvider>
    </QueryVisitContext.Provider>
  );
}

const ForwardedTableContent = forwardRef(TableContent) as <T extends TableRow = TableRow>(
  props: TableProps<T> & { ref?: Ref<TableRef<T>> },
) => ReactElement;

function TableWrapper<T extends TableRow = TableRow>(
  props: TableProps<T>,
  ref: ForwardedRef<TableRef<T>>,
) {
  return (
    <TableConfigurationProvider config={props.config}>
      <ForwardedTableContent {...props} ref={ref} />
    </TableConfigurationProvider>
  );
}

const Table = forwardRef(TableWrapper) as <T extends TableRow = TableRow>(
  props: TableProps<T> & { ref?: Ref<TableRef<T>> },
) => ReactElement;

export default Table;
