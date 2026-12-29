import { createContext, useContext, useMemo, useSyncExternalStore, type ComponentType, type ReactNode } from 'react';
import { twMerge } from 'tailwind-merge';

export type TableIconProps = {
  className?: string;
  'aria-hidden'?: boolean | 'true' | 'false';
  'data-icon'?: string;
};

export type TableIcon = string | ComponentType<TableIconProps>;

type AdditionalLabels = {
  isNullAria: string;
  filterValues: string;
  moveBusy: string;
  unknownCard: string;
  invalidDestination: string;
  unknownColumn: string;
  cardReorderDisabled: string;
  reorderBusy: string;
  columnSaveDisabled: string;
  columnOrderFailed: string;
  columnsReordered: string;
  cardMovedTo: string;
  cardDestination: string;
  cardMoved: string;
  cardMoving: string;
  selectValues: string;
  booleanNotNull: string;
  booleanNull: string;
  loadingMore: string;
  reorderDone: string;
  reorderStart: string;
  invalidEdit: string;
  selectValue: string;
  filterValue: string;
  filterPrompt: string;
  editCancelled: string;
  editFailed: string;
  editImage: string;
  editOrigin: string;
  editMissing: string;
  editValue: string;
  dateRangePlaceholder: string;
  moveCancelled: string;
  loadLimit: string;
  toDate: string;
  fromDate: string;
  emptyOptions: string;
  save: string;
  saving: string;
  moveCardDown: string;
  moveCardUp: string;
  clearDate: string;
  time: string;
  minutes: string;
  hours: string;
  selectYear: string;
  selectMonth: string;
  nextMonth: string;
  previousMonth: string;
  no: string;
  yes: string;
};

export type TableLabels = Partial<AdditionalLabels> & {
  actions: string;
  ascending: string;
  clear: string;
  columns: string;
  hide: string;
  loading: string;
  noColumnsFound: string;
  noResults: string;
  page: (currentPage: number, lastPage: number | null) => string;
  rowsPerPage: string;
  rowActions: string;
  search: string;
  selectAllRows: string;
  selectRow: string;
  selectedRows: (count: number) => string;
  stick: string;
  toggleColumns: string;
  toggleColumnSearch: string;
  tryAgain: string;
  unstick: string;
  working: string;
  descending: string;
  confirmTitle: string;
  confirmMessage: string;
  confirmButton: string;
  cancelButton: string;
  errorTitle: string;
  errorMessage: string;
  export: string;
  exports: string;
  exportStarted: string;
  exportProcessing: string;
  exportFailed: string;
  firstPage: string;
  previousPage: string;
  nextPage: string;
  lastPage: string;
  filterComparator: string;
  nullValue: string;
  activeFiltersAria: string;
  filter: string;
  filters: string;
  hideFilters: string;
  ok: string;

  // Filter & comparator labels
  applyFilters: string;
  resetAll: string;
  noFiltersAvailable: string;
  clearFilter: string;
  clearAllFilters: string;
  addCondition: string;
  removeFilter: string;
  activeFiltersLabel: string;
  closeFiltersDrawer: string;
  closeFiltersPanel: string;
  filterBy: (label: string) => string;

  // Comparators
  equals: string;
  notEquals: string;
  contains: string;
  notContains: string;
  startsWith: string;
  endsWith: string;
  greaterThan: string;
  greaterThanOrEqual: string;
  lessThan: string;
  lessThanOrEqual: string;
  between: string;
  notBetween: string;
  isNull: string;
  isNotNull: string;
  isTrue: string;
  isFalse: string;
  in: string;
  notIn: string;

  // Date presets
  today: string;
  yesterday: string;
  thisWeek: string;
  lastWeek: string;
  thisMonth: string;
  lastMonth: string;
  thisYear: string;
  custom: string;

  // Reordering labels
  dragToReorder: string;
  resetOrder: string;

  // Kanban labels
  viewTable: string;
  viewKanban: string;
  viewSwitcher: string;
  loadMore: string;
  noCards: string;
  dragCard: string;
  moveCard: string;
  moveCardTo: (column: string) => string;
  reorderCard: string;
  reorderColumn: string;
  loadingCards: string;
  cardMoveSuccess: string;
  cardMoveFailed: string;
  cardReorderSuccess: string;
  cardReorderFailed: string;
  columnReorderBusy: string;
  [key: string]: string | ((...args: never[]) => string);
};

export type TableIcons = {
  actions: TableIcon;
  columns: TableIcon;
  error: TableIcon;
  export: TableIcon;
  filter: TableIcon;
  firstPage: TableIcon;
  hide: TableIcon;
  lastPage: TableIcon;
  loading: TableIcon | null;
  nextPage: TableIcon;
  previousPage: TableIcon;
  retry: TableIcon;
  search: TableIcon;
  sort: TableIcon;
  sortAscending: TableIcon;
  sortDescending: TableIcon;
  stick: TableIcon;
  unstick: TableIcon;

  // Filter icons
  filterChevron: TableIcon | null;
  filterClose: TableIcon | null;
  filterRemove: TableIcon | null;
  filterAdd: TableIcon | null;
  calendar: TableIcon | null;
  clock: TableIcon | null;
  check: TableIcon | null;

  // Reordering icons
  dragHandle: TableIcon | null;

  // Kanban icons
  viewTable: TableIcon | null;
  viewKanban: TableIcon | null;
  cardDragHandle: TableIcon | null;
  columnDragHandle: TableIcon | null;
  cardActionMenu: TableIcon | null;
  loadMore: TableIcon | null;
  [key: string]: TableIcon | null;
};

export type TableClasses = {
  root: string;
  rootDark: string;
  toolbar: string;
  toolbarContent: string;
  toolbarSearch: string;
  toolbarActions: string;
  search: string;
  searchInput: string;
  scroll: string;
  table: string;
  thead: string;
  headerRow: string;
  headerCell: string;
  headerButton: string;
  headerMenu: string;
  headerMenuItem: string;
  tbody: string;
  row: string;
  bodyCell: string;
  stickyCell: string;
  cellLink: string;
  selectionHeader: string;
  selectionCell: string;
  bulkActions: string;
  actions: string;
  actionMenuItem: string;
  exportMenuItem: string;
  paginationContainer: string;
  pagination: string;
  paginationButton: string;
  emptyCell: string;
  emptyContent: string;
  emptyIcon: string;
  loadingCell: string;
  loadingContent: string;
  errorCell: string;
  errorContent: string;
  dropdownHeader: string;
  dropdownSearchWrapper: string;
  dropdownSearchInput: string;
  dropdownItem: string;
  dropdownEmpty: string;

  // Filter classes
  filterButton: string;
  filterDrawer: string;
  filterDrawerHeader: string;
  filterDrawerBody: string;
  filterDrawerFooter: string;
  filterPanel: string;
  filterPanelHeader: string;
  filterPanelBody: string;
  filterPanelFooter: string;
  filterHeader: string;
  filterHeaderPill: string;
  filterPopover: string;
  activeFilters: string;
  activeFilterTag: string;

  // Reordering classes
  dragHandle: string;
  reorderResetButton: string;
  reorderableHeaderCell: string;
  reorderDraggingHeaderCell: string;
  reorderDropTargetLeft: string;
  reorderDropTargetRight: string;
  reorderDropdownItem: string;
  reorderDropTargetTop: string;
  reorderDropTargetBottom: string;

  // Kanban classes
  kanbanBoard: string;
  kanbanColumn: string;
  kanbanColumnDragging: string;
  kanbanColumnHeader: string;
  kanbanColumnTitle: string;
  kanbanColumnCount: string;
  kanbanCardList: string;
  kanbanCardListDropTarget: string;
  kanbanCard: string;
  kanbanCardDragging: string;
  kanbanCardDropTop: string;
  kanbanCardDropBottom: string;
  kanbanEmptyState: string;
  kanbanLoadMoreButton: string;
  viewSwitcher: string;
  viewSwitcherButton: string;
  viewSwitcherButtonActive: string;
  viewSwitcherButtonInactive: string;
  [key: string]: string;
};

export type TableColorMode = 'light' | 'dark' | 'system';

export type TableDarkMode = {
  enabled: boolean;
  mode?: TableColorMode;
  class?: string;
  attribute?: string;
};

export type ResolvedTableDarkMode = Omit<TableDarkMode, 'mode'> & { mode: TableColorMode };

export type TableConfiguration = {
  icons?: Partial<TableIcons>;
  classes?: Partial<TableClasses>;
  labels?: Partial<TableLabels>;
  darkMode?: Partial<TableDarkMode> | TableColorMode | boolean;
};

export type ResolvedTableConfiguration = {
  icons: TableIcons;
  classes: TableClasses;
  labels: TableLabels & AdditionalLabels;
  darkMode: ResolvedTableDarkMode;
};

export const defaultTableConfiguration: ResolvedTableConfiguration = {
  icons: {
    actions: 'heroicons:ellipsis-vertical',
    columns: 'heroicons:eye',
    error: 'heroicons:exclamation-triangle',
    export: 'heroicons:arrow-down-tray',
    filter: 'heroicons:funnel',
    firstPage: 'fontisto:angle-dobule-left',
    hide: 'heroicons:eye-slash',
    lastPage: 'fontisto:angle-dobule-right',
    loading: null,
    nextPage: 'fontisto:angle-right',
    previousPage: 'fontisto:angle-left',
    retry: 'heroicons:arrow-path',
    search: 'heroicons:magnifying-glass',
    sort: 'heroicons:chevron-up-down',
    sortAscending: 'heroicons:arrow-up',
    sortDescending: 'heroicons:arrow-down',
    stick: 'heroicons:lock-closed',
    unstick: 'heroicons:lock-open',

    // Filter icons
    filterChevron: 'heroicons:chevron-down',
    filterClose: 'heroicons:x-mark',
    filterRemove: 'heroicons:x-mark',
    filterAdd: 'heroicons:plus',
    calendar: 'heroicons:calendar',
    clock: 'heroicons:clock',
    check: 'heroicons:check',

    // Reordering icons
    dragHandle: 'akar-icons:drag-vertical',

    // Kanban icons
    viewTable: 'heroicons:table-cells',
    viewKanban: 'heroicons:view-columns',
    cardDragHandle: null,
    columnDragHandle: null,
    cardActionMenu: 'heroicons:ellipsis-vertical',
    loadMore: 'heroicons:arrow-down',
  },
  classes: {
    root: 'zt-table flex max-w-full items-stretch border border-slate-200 bg-white shadow-sm rounder-md',
    rootDark: '',
    toolbar: 'zt-table-toolbar relative border-b border-slate-100 px-4 py-4',
    toolbarContent: 'zt-table-toolbar-content flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between',
    toolbarSearch: 'flex min-w-0 flex-1 flex-wrap items-center gap-3',
    toolbarActions: 'flex flex-wrap items-center gap-2 sm:w-auto',
    search: 'zt-table-search relative block w-full sm:max-w-sm',
    searchInput: 'zt-table-search-input h-9 w-full rounded-md border border-slate-200 bg-white pl-10 pr-3 text-sm text-slate-950 placeholder:text-slate-500 focus:outline-none focus:border-[var(--zt-primary,#64748b)] focus:ring-2 focus:ring-[var(--zt-primary,#64748b)]/20 transition-colors',
    scroll: 'zt-table-scroll w-full overflow-x-auto overscroll-x-contain',
    table: 'zt-table-element w-full min-w-full table-auto border-separate border-spacing-0',
    thead: 'zt-table-head',
    headerRow: 'zt-table-header-row',
    headerCell: 'zt-table-header-cell text-sm px-4 py-3 relative z-30 bg-slate-100 font-semibold',
    headerButton: 'zt-table-header-button flex w-full cursor-pointer items-center gap-2 border-0 bg-transparent p-0 font-semibold text-inherit',
    headerMenu: 'absolute left-0 top-8 z-[100] w-40 overflow-hidden rounded-md border border-slate-200 bg-white py-1 text-sm font-normal text-slate-700 shadow-lg',
    headerMenuItem: 'w-full flex items-center justify-start gap-2 px-2 text-left',
    tbody: 'zt-table-body',
    row: 'zt-table-row transition-colors group',
    bodyCell: 'zt-table-cell zt-table-body-cell whitespace-nowrap border-b border-slate-100 bg-white px-4 py-3 text-sm text-slate-950 group-hover:bg-slate-50',
    stickyCell: 'sticky shadow-[1px_0_0_0_rgb(226_232_240)]',
    cellLink: 'zt-table-cell-link text-inherit underline-offset-2 hover:underline',
    selectionHeader: 'zt-table-select-header w-12 box-content border-slate-100 bg-slate-100 px-4 py-3 text-left',
    selectionCell: 'zt-table-select-cell w-12 border-b border-slate-100 px-4 py-3 group-hover:bg-slate-50',
    bulkActions: 'zt-table-bulk-actions',
    actions: 'zt-table-actions flex items-center justify-end gap-1.5',
    actionMenuItem: 'flex w-full items-center gap-2 px-3 py-2 text-left text-xs text-slate-700 hover:bg-slate-50',
    exportMenuItem: 'w-full flex items-center justify-start gap-2 px-2 text-left',
    paginationContainer: 'zt-table-pagination-container border-t border-slate-100 px-4 py-3',
    pagination: 'flex items-center justify-between gap-3 text-sm text-slate-700',
    paginationButton: 'cursor-pointer inline-flex h-[1.875rem] min-w-[1.875rem] items-center justify-center rounded-lg border border-slate-200 px-2 text-sm hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40',
    emptyCell: 'border-b border-slate-100 px-4 py-8 text-center text-sm text-slate-500',
    emptyContent: 'mx-auto flex max-w-md flex-col items-center gap-3',
    emptyIcon: 'h-8 w-8 text-slate-400',
    loadingCell: 'border-b border-slate-100 px-6 py-12 text-center text-sm text-slate-500',
    loadingContent: 'inline-flex items-center gap-3',
    errorCell: 'border-b border-slate-100 px-6 py-12 text-center text-sm text-slate-500',
    errorContent: 'mx-auto flex max-w-md flex-col items-center gap-3',
    dropdownHeader: 'border-b border-slate-100 px-3 py-2 text-sm font-semibold text-slate-950',
    dropdownSearchWrapper: 'border-b border-slate-100 p-2',
    dropdownSearchInput: 'h-8 w-full rounded border border-slate-100 px-2 text-sm text-slate-950 placeholder:text-slate-500 focus:outline-none focus:border-[var(--zt-primary,#64748b)] focus:ring-2 focus:ring-[var(--zt-primary,#64748b)]/20 transition-colors',
    dropdownItem: 'flex w-full cursor-pointer items-center gap-3 px-3 py-2 text-left text-sm text-slate-950 hover:bg-slate-50 focus:bg-slate-50 focus:outline-none',
    dropdownEmpty: 'px-3 py-4 text-sm text-slate-500',

    // Filter classes
    filterButton: 'zonvoir-table-filter-btn',
    filterDrawer: '',
    filterDrawerHeader: '',
    filterDrawerBody: '',
    filterDrawerFooter: '',
    filterPanel: '',
    filterPanelHeader: '',
    filterPanelBody: '',
    filterPanelFooter: '',
    filterHeader: '',
    filterHeaderPill: '',
    filterPopover: '',
    activeFilters: '',
    activeFilterTag: '',

    // Reordering classes
    dragHandle: 'mr-1.5 flex items-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 pointer-events-none',
    reorderResetButton: 'w-full rounded px-2 py-1 text-center text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200 transition-colors',
    reorderableHeaderCell: 'relative transition-all duration-150 cursor-grab active:cursor-grabbing select-none',
    reorderDraggingHeaderCell: 'opacity-40 bg-slate-100 dark:bg-slate-800',
    reorderDropTargetLeft: 'border-l-4 border-slate-500',
    reorderDropTargetRight: 'border-r-4 border-slate-500',
    reorderDropdownItem: 'relative cursor-grab active:cursor-grabbing select-none transition-colors duration-150',
    reorderDropTargetTop: 'border-t-2 border-slate-500',
    reorderDropTargetBottom: 'border-b-2 border-slate-500',

    // Kanban classes
    kanbanBoard: 'zt-kanban-board flex w-full gap-4 overflow-x-auto pb-4 pt-1 items-stretch overscroll-x-contain',
    kanbanColumn: 'zt-kanban-column flex min-w-80 flex-1 flex-col rounded-lg border border-slate-200 bg-slate-100 transition-colors',
    kanbanColumnDragging: 'opacity-50 ring-2 ring-[var(--zt-primary,#475569)]',
    kanbanColumnHeader: 'zt-kanban-column-header flex items-center justify-between px-3 py-2.5 font-semibold text-sm text-slate-800 border-b border-slate-200/60',
    kanbanColumnTitle: 'flex items-center gap-2 truncate',
    kanbanColumnCount: 'inline-flex items-center justify-center px-2 py-0.5 text-xs font-medium rounded-full bg-slate-200 text-slate-700',
    kanbanCardList: 'zt-kanban-card-list flex min-h-[120px] flex-1 flex-col gap-2 p-2 max-h-[calc(100vh-280px)] overflow-y-auto overscroll-y-contain [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden',
    kanbanCardListDropTarget: 'bg-slate-200/60 rounded-md ring-2 ring-dashed ring-slate-400',
    kanbanCard: 'zt-kanban-card group relative flex flex-col rounded-lg border border-slate-200 bg-white px-3 py-2.5 shadow-sm transition-colors duration-150 hover:border-slate-300 hover:shadow',
    kanbanCardDragging: 'opacity-40 scale-95 shadow-lg',
    kanbanCardDropTop: 'border-t-2 border-[var(--zt-primary,#475569)]',
    kanbanCardDropBottom: 'border-b-2 border-[var(--zt-primary,#475569)]',
    kanbanEmptyState: 'zt-kanban-empty-state flex flex-col items-center justify-center p-6 text-center text-xs text-slate-400',
    kanbanLoadMoreButton: 'w-full py-2 text-xs font-medium text-slate-600 hover:text-slate-900 bg-white/60 hover:bg-white rounded-md border border-slate-200 transition-colors cursor-pointer',
    viewSwitcher: 'zt-view-switcher inline-flex h-9 items-center rounded-lg p-0.5 bg-slate-100 border border-slate-200',
    viewSwitcherButton: 'inline-flex h-full items-center gap-1.5 px-3 text-[13px] font-medium rounded-md transition-colors cursor-pointer',
    viewSwitcherButtonActive: 'bg-white text-slate-900 shadow-xs',
    viewSwitcherButtonInactive: 'text-slate-600 hover:text-slate-900',
  },
  labels: {
    isNullAria: 'is null',
    filterValues: 'Filter values',
    moveBusy: 'Card mutation already in flight',
    unknownCard: 'Card not found',
    invalidDestination: 'Invalid destination column',
    unknownColumn: 'Column not found',
    cardReorderDisabled: 'Card reordering is disabled',
    reorderBusy: 'Reordering already in progress',
    columnSaveDisabled: 'Column reordering is disabled',
    columnReorderBusy: 'Column reordering already in progress',
    columnOrderFailed: 'Failed to save column order',
    columnsReordered: 'Reordered columns',
    cardMovedTo: 'moved to',
    cardDestination: 'to',
    cardMoved: 'Card',
    cardMoving: 'Moving card',
    selectValues: 'Select values...',
    booleanNotNull: 'Is not null',
    booleanNull: 'Is null',
    loadingMore: 'Loading more cards for',
    reorderDone: 'Cards reordered in',
    reorderStart: 'Reordering cards in',
    invalidEdit: 'Unable to update this value',
    selectValue: 'Select a value',
    filterValue: 'Filter value',
    filterPrompt: 'Filter',
    editCancelled: 'Value update was cancelled.',
    editFailed: 'Unable to update this value.',
    editImage: 'Image URLs must use a supported and safe URL scheme.',
    editOrigin: 'The update endpoint must use the same origin.',
    editMissing: 'This editable field is missing its update configuration.',
    editValue: 'Edit',
    dateRangePlaceholder: 'Select date range...',
    moveCancelled: 'Card movement was cancelled',
    loadLimit: 'Reordering is limited to 500 loaded cards per column.',
    toDate: 'To date...',
    fromDate: 'From date...',
    emptyOptions: 'No options found.',
    save: 'Save',
    saving: 'Saving...',
    moveCardDown: 'Move down',
    moveCardUp: 'Move up',
    clearDate: 'Clear date',
    time: 'Time',
    minutes: 'Minutes',
    hours: 'Hours',
    selectYear: 'Select year',
    selectMonth: 'Select month',
    nextMonth: 'Next month',
    previousMonth: 'Previous month',
    no: 'No',
    yes: 'Yes',
    actions: 'Actions',
    ascending: 'Ascending',
    clear: 'Clear',
    columns: 'Columns',
    descending: 'Descending',
    confirmTitle: 'Are you absolutely sure?',
    confirmMessage: 'This action cannot be undone.',
    confirmButton: 'Continue',
    cancelButton: 'Cancel',
    errorMessage: 'Unable to load the table data. Please try again.',
    errorTitle: 'Unable to load table',
    export: 'Export',
    exports: 'Exports',
    exportStarted: 'Export started',
    exportProcessing: 'Your export is being processed.',
    exportFailed: 'Export failed',
    firstPage: 'First page',
    previousPage: 'Previous page',
    nextPage: 'Next page',
    lastPage: 'Last page',
    filterComparator: 'Filter comparator',
    nullValue: 'Null value',
    activeFiltersAria: 'Active filters',
    filter: 'Filter',
    filters: 'Filters',
    hideFilters: 'Hide filters',
    hide: 'Hide',
    ok: 'OK',
    loading: 'Loading rows...',
    noColumnsFound: 'No columns found.',
    noResults: 'No results found.',
    page: (currentPage: number, lastPage: number | null): string =>
      lastPage ? `Page ${currentPage} of ${lastPage}` : `Page ${currentPage}`,
    rowsPerPage: 'Rows per page',
    rowActions: 'Row actions',
    search: 'Search...',
    selectAllRows: 'Select all rows',
    selectRow: 'Select row',
    selectedRows: (count: number): string => count === 1 ? '1 row selected' : `${count} rows selected`,
    stick: 'Stick',
    toggleColumns: 'Toggle Columns',
    toggleColumnSearch: 'Search...',
    tryAgain: 'Try again',
    unstick: 'Unstick',
    working: 'Working...',

    // Filter & comparator labels
    applyFilters: 'Apply Filters',
    resetAll: 'Reset All',
    noFiltersAvailable: 'No filters available for this table.',
    clearFilter: 'Clear filter',
    clearAllFilters: 'Clear all filters',
    addCondition: 'Add condition',
    removeFilter: 'Remove filter',
    activeFiltersLabel: 'Active filters:',
    closeFiltersDrawer: 'Close filters drawer',
    closeFiltersPanel: 'Close filters panel',
    filterBy: (label: string): string => `Filter by ${label}`,

    // Comparators
    equals: 'Equals',
    notEquals: 'Does not equal',
    contains: 'Contains',
    notContains: 'Does not contain',
    startsWith: 'Starts with',
    endsWith: 'Ends with',
    greaterThan: 'Greater than',
    greaterThanOrEqual: 'Greater than or equal to',
    lessThan: 'Less than',
    lessThanOrEqual: 'Less than or equal to',
    between: 'Between',
    notBetween: 'Not between',
    isNull: 'Is empty',
    isNotNull: 'Is not empty',
    isTrue: 'Yes',
    isFalse: 'No',
    in: 'In',
    notIn: 'Not in',

    // Date presets
    today: 'Today',
    yesterday: 'Yesterday',
    thisWeek: 'This week',
    lastWeek: 'Last week',
    thisMonth: 'This month',
    lastMonth: 'Last month',
    thisYear: 'This year',
    custom: 'Custom',

    // Reordering labels
    dragToReorder: 'Drag to reorder',
    resetOrder: 'Reset to default order',

    // Kanban labels
    viewTable: 'Table',
    viewKanban: 'Kanban',
    viewSwitcher: 'View switcher',
    loadMore: 'Load more',
    noCards: 'No cards in this column',
    dragCard: 'Drag card',
    moveCard: 'Move card',
    moveCardTo: (column: string): string => `Move to ${column}`,
    reorderCard: 'Reorder card',
    reorderColumn: 'Reorder column',
    loadingCards: 'Loading cards...',
    cardMoveSuccess: 'Card moved successfully',
    cardMoveFailed: 'Failed to move card',
    cardReorderSuccess: 'Cards reordered',
    cardReorderFailed: 'Failed to reorder cards',
  },
  darkMode: {
    enabled: false,
    mode: 'light',
    class: undefined,
    attribute: undefined,
  },
};

const defaultDarkTableClasses: Partial<TableClasses> = {
  rootDark: 'dark border-slate-800 bg-slate-950 text-slate-100 shadow-none',
  toolbar: 'dark:border-slate-800 dark:bg-slate-900',
  searchInput: 'dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-400 dark:focus:border-[var(--zt-primary,#94a3b8)] dark:focus:ring-2 dark:focus:ring-[var(--zt-primary,#94a3b8)]/20',
  headerCell: 'dark:bg-slate-900 dark:text-slate-100',
  headerMenu: 'dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100',
  headerMenuItem: 'dark:text-slate-100 dark:hover:bg-slate-800',
  bodyCell: 'dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100 dark:group-hover:bg-slate-900',
  stickyCell: 'dark:shadow-[1px_0_0_0_rgb(30_41_59)]',
  selectionHeader: 'dark:border-slate-800 dark:bg-slate-900',
  selectionCell: 'dark:border-slate-800 dark:bg-slate-950 dark:group-hover:bg-slate-900',
  actionMenuItem: 'dark:text-slate-100 dark:hover:bg-slate-800',
  exportMenuItem: 'dark:text-slate-100 dark:hover:bg-slate-800',
  paginationContainer: 'dark:border-slate-800 dark:bg-slate-950',
  pagination: 'dark:text-slate-200',
  paginationButton: 'dark:border-slate-700 dark:hover:bg-slate-800',
  emptyCell: 'dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400',
  loadingCell: 'dark:border-slate-800 dark:text-slate-400',
  errorCell: 'dark:border-slate-800 dark:text-slate-400',
  dropdownHeader: 'dark:border-slate-800 dark:text-slate-100',
  dropdownSearchWrapper: 'dark:border-slate-800',
  dropdownSearchInput: 'dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-400 dark:focus:outline-none dark:focus:border-[var(--zt-primary,#94a3b8)] dark:focus:ring-2 dark:focus:ring-[var(--zt-primary,#94a3b8)]/20',
  dropdownItem: 'dark:text-slate-100 dark:hover:bg-slate-800 dark:focus:bg-slate-800',
  dropdownEmpty: 'dark:text-slate-400',

  // Filter dark mode classes
  filterDrawer: 'dark:bg-slate-900 dark:border-slate-800 dark:text-slate-100',
  filterDrawerHeader: 'dark:border-slate-800 dark:text-slate-100',
  filterDrawerBody: 'dark:divide-slate-800',
  filterDrawerFooter: 'dark:border-slate-800 dark:bg-slate-950/40 dark:text-slate-400',
  filterPanel: 'dark:bg-slate-900 dark:border-slate-800 dark:text-slate-100',
  filterPanelHeader: 'dark:border-slate-800 dark:text-slate-100',
  filterPanelBody: 'dark:divide-slate-800',
  filterPanelFooter: 'dark:border-slate-800 dark:text-slate-400',
  filterHeader: 'dark:border-slate-800 dark:bg-slate-900',
  filterPopover: 'dark:bg-slate-900 dark:border-slate-800 dark:text-slate-100',
  activeFilterTag: 'dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200',

  // Reordering dark mode classes
  reorderResetButton: 'dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200',
  dragHandle: 'dark:hover:text-slate-300',
  reorderDraggingHeaderCell: 'dark:bg-slate-800',

  // Kanban dark mode classes
  kanbanColumn: 'dark:bg-slate-900 dark:border-slate-800',
  kanbanColumnHeader: 'dark:text-slate-100 dark:border-slate-800',
  kanbanColumnCount: 'dark:bg-slate-800 dark:text-slate-200',
  kanbanCardListDropTarget: 'dark:bg-slate-800 dark:ring-slate-600',
  kanbanCard: 'dark:bg-slate-950 dark:border-slate-800 dark:hover:border-slate-700 dark:hover:bg-slate-900',
  kanbanEmptyState: 'dark:text-slate-400',
  kanbanLoadMoreButton: 'dark:text-slate-400 dark:hover:text-slate-200 dark:bg-slate-950 dark:hover:bg-slate-800 dark:border-slate-800',
  viewSwitcher: 'dark:bg-slate-800 dark:border-slate-700',
  viewSwitcherButtonActive: 'dark:bg-slate-700 dark:text-white',
  viewSwitcherButtonInactive: 'dark:text-slate-400 dark:hover:text-slate-200',
};

const uniqueClassTokens = (className: string): string => [...new Set(className.trim().split(/\s+/).filter(Boolean))].join(' ');

const mergeClassValue = (...classNames: Array<string | undefined>): string =>
  uniqueClassTokens(twMerge(classNames.filter(Boolean).join(' ')));

const mergeClasses = (baseClasses: TableClasses, overrideClasses: Partial<TableClasses> = {}): TableClasses => {
  const classes: TableClasses = Object.fromEntries(
    Object.entries(baseClasses).map(([key, value]: [string, string]): [string, string] => [key, uniqueClassTokens(value)])
  ) as TableClasses;

  Object.entries(overrideClasses).forEach(([key, value]: [string, string | undefined]): void => {
    if (!value) {
      return;
    }

    classes[key] = mergeClassValue(classes[key], value);
  });

  return classes;
};

const mergeDarkMode = (baseDarkMode: ResolvedTableDarkMode, darkMode: TableConfiguration['darkMode']): ResolvedTableDarkMode => {
  if (typeof darkMode === 'boolean') {
    return { ...baseDarkMode, enabled: darkMode, mode: darkMode ? 'dark' : 'light' };
  }

  if (typeof darkMode === 'string') {
    return { ...baseDarkMode, enabled: darkMode !== 'light', mode: darkMode };
  }

  const merged: ResolvedTableDarkMode = Object.assign({}, baseDarkMode, darkMode ?? {});
  if (darkMode && Object.prototype.hasOwnProperty.call(darkMode, 'mode')) {
    merged.mode = darkMode.mode ?? baseDarkMode.mode;
    merged.enabled = merged.mode !== 'light';
  } else if (darkMode && Object.prototype.hasOwnProperty.call(darkMode, 'enabled')) {
    merged.mode = merged.enabled ? 'dark' : 'light';
  }

  return merged;
};

const mergeIcons = (...iconSets: Array<Partial<TableIcons> | undefined>): TableIcons => {
  const icons = Object.assign({}, ...iconSets) as Record<string, TableIcon | null>;

  return Object.fromEntries(
    Object.entries(icons).map(([key, icon]: [string, TableIcon | null]): [string, TableIcon | null] => [
      key,
      icon ?? null,
    ])
  ) as TableIcons;
};

const mergeConfiguration = (...configs: Array<TableConfiguration | undefined>): ResolvedTableConfiguration => {
  const darkMode = configs.reduce<ResolvedTableDarkMode>(
    (current, config) => mergeDarkMode(current, config?.darkMode),
    { ...defaultTableConfiguration.darkMode },
  );

  // Merge order: base defaults -> dark defaults (when enabled) -> global config -> provider/table config.
  const baseClasses = darkMode.mode !== 'light'
    ? mergeClasses(defaultTableConfiguration.classes, defaultDarkTableClasses)
    : { ...defaultTableConfiguration.classes };

  return configs.reduce(
    (configuration: ResolvedTableConfiguration, config: TableConfiguration | undefined): ResolvedTableConfiguration => ({
      icons: mergeIcons(configuration.icons, config?.icons),
      classes: mergeClasses(configuration.classes, config?.classes),
      labels: Object.assign({}, configuration.labels, config?.labels ?? {}),
      darkMode,
    }),
    {
      icons: mergeIcons(defaultTableConfiguration.icons),
      classes: baseClasses,
      labels: { ...defaultTableConfiguration.labels },
      darkMode,
    }
  );
};

let tableConfiguration: ResolvedTableConfiguration = mergeConfiguration();

export const TableConfigurationContext = createContext<ResolvedTableConfiguration | null>(null);

export const configureTable = (configuration: TableConfiguration = {}): ResolvedTableConfiguration => {
  tableConfiguration = mergeConfiguration(tableConfiguration, configuration);

  return tableConfiguration;
};

export const resetTableConfiguration = (): ResolvedTableConfiguration => {
  tableConfiguration = mergeConfiguration();

  return tableConfiguration;
};

export const resolveTableConfiguration = (configuration?: TableConfiguration): ResolvedTableConfiguration =>
  mergeConfiguration(tableConfiguration, configuration);

export function TableConfigurationProvider({
  config,
  children,
}: {
  config?: TableConfiguration;
  children: ReactNode;
}) {
  const parent = useContext(TableConfigurationContext);
  const resolved = useMemo(() => {
    if (parent) {
      return config === undefined ? parent : mergeConfiguration(parent, config);
    }
    return resolveTableConfiguration(config);
  }, [config, parent]);

  return (
    <TableConfigurationContext.Provider value={resolved}>
      {children}
    </TableConfigurationContext.Provider>
  );
}

export const useTableConfiguration = (): ResolvedTableConfiguration => {
  const ctx = useContext(TableConfigurationContext);
  return ctx ?? resolveTableConfiguration();
};

export const tableClass = (
  key: keyof TableClasses,
  extra?: string | Array<string | undefined | false> | false,
  config?: ResolvedTableConfiguration,
): string => {
  const resolved = config ?? resolveTableConfiguration();
  const extras = Array.isArray(extra) ? extra : [extra];

  return twMerge([resolved.classes[key], ...extras].filter(Boolean).join(' '));
};

export const iconFor = (key: string, config?: ResolvedTableConfiguration): TableIcon | null => {
  const resolved = config ?? resolveTableConfiguration();

  return resolved.icons[key] ?? key;
};

export const tableLabel = (
  key: keyof TableLabels | string,
  ...args: Array<string | number | boolean>
): string => {
  const labels = resolveTableConfiguration()?.labels ?? defaultTableConfiguration.labels;

  const label = labels?.[key] ?? (defaultTableConfiguration.labels as Record<string, string | ((...a: Array<string | number | boolean>) => string)>)[key];
  if (typeof label === 'function') {
    return (label as (...a: Array<string | number | boolean>) => string)(...args);
  }
  return typeof label === 'string' ? label : String(key);
};

const darkMediaListeners = new Set<() => void>();
let darkMediaQuery: MediaQueryList | null = null;
let darkMediaMatches: boolean | null = null;

const getDarkMediaQuery = (): MediaQueryList | null => {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return null;
  }
  return window.matchMedia('(prefers-color-scheme: dark)');
};

const handleDarkMediaChange = (event: MediaQueryListEvent): void => {
  darkMediaMatches = event.matches;
  darkMediaListeners.forEach((listener) => listener());
};

const subscribeSystemDark = (listener: () => void): (() => void) => {
  const isFirst = darkMediaListeners.size === 0;
  darkMediaListeners.add(listener);

  if (isFirst) {
    const mq = getDarkMediaQuery();
    darkMediaQuery = mq;
    darkMediaMatches = mq ? mq.matches : false;
    if (mq) {
      if (typeof mq.addEventListener === 'function') {
        mq.addEventListener('change', handleDarkMediaChange);
      } else if (typeof mq.addListener === 'function') {
        mq.addListener(handleDarkMediaChange);
      }
    }
  }

  return () => {
    darkMediaListeners.delete(listener);
    if (darkMediaListeners.size === 0) {
      const mq = darkMediaQuery;
      if (mq) {
        if (typeof mq.removeEventListener === 'function') {
          mq.removeEventListener('change', handleDarkMediaChange);
        } else if (typeof mq.removeListener === 'function') {
          mq.removeListener(handleDarkMediaChange);
        }
      }
      darkMediaQuery = null;
      darkMediaMatches = null;
    }
  };
};

const getSystemDarkSnapshot = (): boolean => {
  if (darkMediaMatches !== null) {
    return darkMediaMatches;
  }
  const mq = getDarkMediaQuery();
  return mq ? mq.matches : false;
};

const getSystemDarkServerSnapshot = (): boolean => false;

const useSystemPrefersDark = (): boolean =>
  useSyncExternalStore(subscribeSystemDark, getSystemDarkSnapshot, getSystemDarkServerSnapshot);

export const useTableDarkMode = (configOverride?: { darkMode?: TableDarkMode | TableColorMode | boolean }) => {
  const tableConfig = useTableConfiguration();
  const systemPrefersDark = useSystemPrefersDark();
  const raw = configOverride ?? tableConfig;
  const dm = raw?.darkMode;

  const isDark = typeof dm === 'boolean'
    ? dm
    : typeof dm === 'string'
      ? dm === 'dark' || (dm === 'system' && systemPrefersDark)
      : dm && typeof dm === 'object'
        ? dm.mode === 'system'
          ? systemPrefersDark
          : dm.mode === 'dark'
            ? true
            : dm.mode === 'light'
              ? false
              : Boolean('enabled' in dm && typeof dm.enabled === 'boolean' && dm.enabled)
        : false;

  const mode: TableColorMode = typeof dm === 'boolean'
    ? (dm ? 'dark' : 'light')
    : typeof dm === 'string'
      ? dm
      : (dm?.mode ?? (dm?.enabled ? 'dark' : 'light'));

  const darkClass = typeof dm === 'object' && dm !== null && 'class' in dm && typeof dm.class === 'string'
    ? dm.class
    : 'dark';

  return { isDark, darkClass, mode };
};
