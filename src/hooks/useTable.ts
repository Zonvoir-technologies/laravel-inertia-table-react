import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { normalizeTable } from '../helpers/normalizeTable';
import { isTableDefinition } from '../helpers/tableHelpers';
import type {
  TableColumn,
  TableDefinition,
  TablePagination,
  TableResource,
  TableRow,
  TableSorting
} from '../types/table';

export type TableState<T extends TableRow = TableRow> = {
  rows: T[];
  columns: TableDefinition<T>['columns'];
  loading: boolean;
  columnVisibility: Record<string, boolean>;
  pagination: TablePagination;
  sorting: TableSorting;
  search: string;
};

export type TableApi<T extends TableRow = TableRow> = {
  state: Readonly<TableState<T>>;
  rows: T[];
  columns: TableDefinition<T>['columns'];
  visibleColumns: TableDefinition<T>['columns'];
  hideableColumns: TableDefinition<T>['columns'];
  loading: boolean;
  pagination: TablePagination;
  sorting: TableSorting;
  search: string;
  setLoading: (isLoading: boolean) => void;
  setSearch: (value: string) => void;
  setSort: (column: string | null, direction?: 'asc' | 'desc' | null) => void;
  setPerPage: (value: number) => void;
  isColumnVisible: (attribute: string) => boolean;
  setColumnVisibility: (attribute: string, visible: boolean) => void;
  toggleColumnVisibility: (attribute: string) => void;
  isColumnSticky: (attribute: string) => boolean;
  setColumnSticky: (attribute: string, sticky: boolean) => void;
  toggleColumnSticky: (attribute: string) => void;
  reorderColumns: (order: string[]) => void;
  /** Clears any pending local search lock once the matching visit finishes. */
  clearPendingSearch: (value?: string) => void;
};

type DeepEqualValue = object | string | number | boolean | bigint | symbol | null | undefined;
type DeepEqualRecord = Record<string, DeepEqualValue>;

function deepEqual(a: DeepEqualValue, b: DeepEqualValue): boolean {
  if (Object.is(a, b)) return true;
  if (a === null || b === null || typeof a !== 'object' || typeof b !== 'object') return false;
  if (a instanceof Date && b instanceof Date) return a.getTime() === b.getTime();
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  if (Array.isArray(a) && Array.isArray(b)) {
    if (a.length !== b.length) return false;
    for (let i = 0; i < a.length; i++) {
      if (!deepEqual(a[i] as DeepEqualValue, b[i] as DeepEqualValue)) return false;
    }
    return true;
  }
  const keysA = Object.keys(a as DeepEqualRecord);
  const keysB = Object.keys(b as DeepEqualRecord);
  if (keysA.length !== keysB.length) return false;
  for (const key of keysA) {
    if (!Object.prototype.hasOwnProperty.call(b, key)) return false;
    if (!deepEqual((a as DeepEqualRecord)[key], (b as DeepEqualRecord)[key])) return false;
  }
  return true;
}

function buildStateFromTable<T extends TableRow>(
  nextTable: TableResource<T> | TableDefinition<T>,
  columnVisibilityOverrides: Record<string, boolean>,
  isLoading: boolean,
): TableState<T> {
  const tableDefinition: TableDefinition<T> = isTableDefinition(nextTable)
    ? nextTable
    : normalizeTable(nextTable);

  const nextColumns: TableDefinition<T>['columns'] = tableDefinition.columns.map((column: TableColumn): TableColumn => ({
    ...column,
    meta: { ...column.meta }
  }));
  const stateColumns = tableDefinition.state.columns;
  const tableVisibility: Record<string, boolean> =
    Array.isArray(stateColumns)
      ? Object.fromEntries(stateColumns.map(key => [key, false]))
      : stateColumns ?? {};

  const stickyColumns: string[] | null = Array.isArray(tableDefinition.state.sticky)
    ? tableDefinition.state.sticky
    : null;

  const columns = nextColumns.map((column: TableColumn): TableColumn => ({
    ...column,
    sticky: stickyColumns
      ? stickyColumns.includes(column.attribute)
      : Boolean(column.sticky ?? column.meta.defaultToSticky),
    stickable: column.stickable ?? true,
    visible:
      typeof columnVisibilityOverrides[column.attribute] === 'boolean'
        ? columnVisibilityOverrides[column.attribute]
        : typeof tableVisibility[column.attribute] === 'boolean'
          ? tableVisibility[column.attribute]
          : column.visible
  }));

  const columnVisibility = Object.fromEntries(
    columns.map((column: TableColumn): [string, boolean] => [column.attribute, column.visible])
  );

  return {
    rows: [...tableDefinition.rows],
    columns,
    loading: isLoading,
    columnVisibility,
    pagination: {
      ...tableDefinition.pagination,
      perPageOptions: [...tableDefinition.pagination.perPageOptions],
      links: [...tableDefinition.pagination.links]
    },
    sorting: { ...tableDefinition.sorting },
    search: tableDefinition.search
  };
}

/**
 * Headless React state manager for a normalized table payload.
 *
 * Copies the server payload into local state and exposes stable mutators.
 * URL synchronization is handled by `<Table />` rather than this hook.
 * Table opts into pending search protection. Standalone hooks follow server resets by default.
 */
export function useTable<T extends TableRow = TableRow>(
  table: TableDefinition<T>,
  protectSearch?: boolean
): TableApi<T>;
export function useTable<T extends TableRow = TableRow>(
  table: TableResource<T>
): TableApi<T>;
export function useTable<T extends TableRow = TableRow>(
  table: TableResource<T> | TableDefinition<T>,
  protectSearch = false
): TableApi<T> {
  const columnVisibilityOverridesRef = useRef<Record<string, boolean>>({});
  const loadingRef = useRef<boolean>(false);
  const pendingSearchRef = useRef<string | null>(null);
  const prevTableRef = useRef<TableResource<T> | TableDefinition<T>>(table);
  const prevStateColumnsRef = useRef<TableDefinition<T>['state']['columns']>(
    isTableDefinition(table) ? table.state.columns : undefined,
  );

  const [state, setState] = useState<TableState<T>>(() =>
    buildStateFromTable(table, {}, false)
  );

  const stateRef = useRef<TableState<T>>(state);

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  useEffect(() => {
    if (!deepEqual(prevTableRef.current, table)) {
      prevTableRef.current = table;
      const incomingStateColumns = isTableDefinition(table) ? table.state.columns : undefined;
      if (!deepEqual(prevStateColumnsRef.current as DeepEqualValue, incomingStateColumns as DeepEqualValue)) {
        const visibility = (columns: typeof incomingStateColumns, key: string) =>
          Array.isArray(columns) ? (columns.includes(key) ? false : undefined) : columns?.[key];
        for (const key of Object.keys(columnVisibilityOverridesRef.current)) {
          if (visibility(prevStateColumnsRef.current, key) !== visibility(incomingStateColumns, key)) {
            delete columnVisibilityOverridesRef.current[key];
          }
        }
        prevStateColumnsRef.current = incomingStateColumns;
      }
      const nextState = buildStateFromTable(table, columnVisibilityOverridesRef.current, loadingRef.current);
      if (pendingSearchRef.current !== null) {
        if (nextState.search === pendingSearchRef.current) {
          pendingSearchRef.current = null;
        } else {
          nextState.search = pendingSearchRef.current;
        }
      }
      stateRef.current = nextState;
      setState(nextState);
    }
  }, [table]);

  const clearPendingSearch = useCallback((value?: string): void => {
    if (value === undefined || pendingSearchRef.current === value) {
      pendingSearchRef.current = null;
    }
  }, []);

  const setLoading = useCallback((isLoading: boolean): void => {
    loadingRef.current = isLoading;
    setState((prev) => {
      if (prev.loading === isLoading) return prev;
      const next = { ...prev, loading: isLoading };
      stateRef.current = next;
      return next;
    });
  }, []);

  const setSearch = useCallback((value: string): void => {
    pendingSearchRef.current = protectSearch ? value : null;
    setState((prev) => {
      const next = { ...prev, search: value };
      stateRef.current = next;
      return next;
    });
  }, [protectSearch]);

  const setSort = useCallback((column: string | null, direction: 'asc' | 'desc' | null = null): void => {
    setState((prev) => {
      const next = {
        ...prev,
        sorting: { column, direction }
      };
      stateRef.current = next;
      return next;
    });
  }, []);

  const setPerPage = useCallback((value: number): void => {
    setState((prev) => {
      const next = {
        ...prev,
        pagination: {
          ...prev.pagination,
          perPage: value
        }
      };
      stateRef.current = next;
      return next;
    });
  }, []);

  const isColumnVisible = useCallback((attribute: string): boolean => {
    return state.columnVisibility[attribute] ?? true;
  }, [state.columnVisibility]);

  const setColumnVisibility = useCallback((attribute: string, visible: boolean): void => {
    setState((prev) => {
      const column = prev.columns.find((currentColumn: TableColumn): boolean => currentColumn.attribute === attribute);
      if (!column || !column.toggleable) {
        return prev;
      }
      columnVisibilityOverridesRef.current[attribute] = visible;
      const next = {
        ...prev,
        columnVisibility: {
          ...prev.columnVisibility,
          [attribute]: visible
        }
      };
      stateRef.current = next;
      return next;
    });
  }, []);

  const toggleColumnVisibility = useCallback((attribute: string): void => {
    setState((prev) => {
      const column = prev.columns.find((currentColumn: TableColumn): boolean => currentColumn.attribute === attribute);
      if (!column || !column.toggleable) {
        return prev;
      }
      const nextVisible = !(prev.columnVisibility[attribute] ?? true);
      columnVisibilityOverridesRef.current[attribute] = nextVisible;
      const next = {
        ...prev,
        columnVisibility: {
          ...prev.columnVisibility,
          [attribute]: nextVisible
        }
      };
      stateRef.current = next;
      return next;
    });
  }, []);

  const isColumnSticky = useCallback((attribute: string): boolean => {
    const column = state.columns.find((currentColumn: TableColumn): boolean => currentColumn.attribute === attribute);
    return Boolean(column?.sticky ?? column?.meta.defaultToSticky);
  }, [state.columns]);

  const setColumnSticky = useCallback((attribute: string, sticky: boolean): void => {
    setState((prev) => {
      const column = prev.columns.find((currentColumn: TableColumn): boolean => currentColumn.attribute === attribute);
      if (!column || !(column.stickable ?? true)) {
        return prev;
      }
      const next = {
        ...prev,
        columns: prev.columns.map((currentColumn: TableColumn): TableColumn =>
          currentColumn.attribute === attribute
            ? {
                ...currentColumn,
                sticky,
                stickable: true
              }
            : currentColumn
        )
      };
      stateRef.current = next;
      return next;
    });
  }, []);

  const toggleColumnSticky = useCallback((attribute: string): void => {
    setState((prev) => {
      const column = prev.columns.find((currentColumn: TableColumn): boolean => currentColumn.attribute === attribute);
      if (!column || !(column.stickable ?? true)) {
        return prev;
      }
      const nextSticky = !(column.sticky ?? column.meta.defaultToSticky);
      const next = {
        ...prev,
        columns: prev.columns.map((currentColumn: TableColumn): TableColumn =>
          currentColumn.attribute === attribute
            ? {
                ...currentColumn,
                sticky: nextSticky,
                stickable: true
              }
            : currentColumn
        )
      };
      stateRef.current = next;
      return next;
    });
  }, []);

  const reorderColumns = useCallback((order: string[]): void => {
    setState((prev) => {
      const columnMap = new Map(prev.columns.map((c: TableColumn): [string, TableColumn] => [c.attribute, c]));
      const reordered: TableColumn[] = [];

      for (const attr of order) {
        const col = columnMap.get(attr);
        if (col) {
          reordered.push(col);
          columnMap.delete(attr);
        }
      }

      for (const col of columnMap.values()) {
        reordered.push(col);
      }

      const next = {
        ...prev,
        columns: reordered
      };
      stateRef.current = next;
      return next;
    });
  }, []);

  const visibleColumns = useMemo(
    (): TableDefinition<T>['columns'] =>
      state.columns.filter((column: TableColumn): boolean => state.columnVisibility[column.attribute] ?? column.visible),
    [state.columns, state.columnVisibility]
  );

  const hideableColumns = useMemo(
    (): TableDefinition<T>['columns'] => state.columns.filter((column: TableColumn): boolean => column.toggleable),
    [state.columns]
  );

  return useMemo<TableApi<T>>(() => ({
    state,
    rows: state.rows,
    columns: state.columns,
    visibleColumns,
    hideableColumns,
    loading: state.loading,
    pagination: state.pagination,
    sorting: state.sorting,
    search: state.search,
    setLoading,
    setSearch,
    setSort,
    setPerPage,
    isColumnVisible,
    setColumnVisibility,
    toggleColumnVisibility,
    isColumnSticky,
    setColumnSticky,
    toggleColumnSticky,
    reorderColumns,
    clearPendingSearch,
  }), [
    clearPendingSearch,
    hideableColumns,
    isColumnSticky,
    isColumnVisible,
    reorderColumns,
    setColumnSticky,
    setColumnVisibility,
    setLoading,
    setPerPage,
    setSearch,
    setSort,
    state,
    toggleColumnSticky,
    toggleColumnVisibility,
    visibleColumns,
  ]);
}
