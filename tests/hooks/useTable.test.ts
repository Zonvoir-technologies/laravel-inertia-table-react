import { act, renderHook } from '@testing-library/react';
import { useTable, type TableDefinition } from '../../src';

const tableDefinition = (overrides: Partial<TableDefinition> = {}): TableDefinition => ({
  name: 'Users',
  columns: [
    {
      attribute: 'name',
      label: 'Name',
      sortable: true,
      toggleable: true,
      visible: true,
      alignment: 'left',
      meta: {},
    },
    {
      attribute: 'email',
      label: 'Email',
      sortable: false,
      toggleable: true,
      visible: false,
      alignment: 'left',
      meta: { defaultToSticky: true },
    },
  ],
  rows: [{ id: 1, name: 'Ada', email: 'ada@example.com' }],
  pagination: {
    enabled: true,
    type: 'full',
    perPage: 15,
    defaultPerPage: 15,
    perPageOptions: [15, 25],
    currentPage: 1,
    from: 1,
    to: 1,
    total: 1,
    lastPage: 1,
    links: [],
    nextPageUrl: null,
    previousPageUrl: null,
    nextCursor: null,
    previousCursor: null,
    firstPageUrl: null,
    lastPageUrl: null,
  },
  sorting: { column: 'name', direction: 'asc' },
  search: 'ada',
  stickyHeader: false,
  rowSelectionKey: 'id',
  selectable: true,
  persistRowSelectionAcrossPages: false,
  meta: {},
  state: {},
  actions: [],
  exports: [],
  hasActions: false,
  hasBulkActions: false,
  hasExports: false,
  hasExportsThatLimitsToSelectedRows: false,
  emptyState: false,
  ...overrides,
});

describe('useTable', () => {
  it('normalizes and exposes table state', () => {
    const { result } = renderHook(() => useTable(tableDefinition()));

    expect(result.current.rows).toEqual([{ id: 1, name: 'Ada', email: 'ada@example.com' }]);
    expect(result.current.visibleColumns.map((column) => column.attribute)).toEqual(['name']);
    expect(result.current.hideableColumns.map((column) => column.attribute)).toEqual(['name', 'email']);
    expect(result.current.pagination.perPage).toBe(15);
    expect(result.current.sorting).toEqual({ column: 'name', direction: 'asc' });
    expect(result.current.search).toBe('ada');
  });

  it('toggles loading, column visibility, and sticky columns', () => {
    const { result } = renderHook(() => useTable(tableDefinition()));

    act(() => result.current.setLoading(true));
    expect(result.current.loading).toBe(true);

    act(() => result.current.toggleColumnVisibility('email'));
    expect(result.current.isColumnVisible('email')).toBe(true);
    expect(result.current.visibleColumns.map((column) => column.attribute)).toEqual(['name', 'email']);

    act(() => result.current.setColumnVisibility('name', false));
    expect(result.current.visibleColumns.map((column) => column.attribute)).toEqual(['email']);

    expect(result.current.isColumnSticky('email')).toBe(true);
    act(() => result.current.toggleColumnSticky('email'));
    expect(result.current.isColumnSticky('email')).toBe(false);
  });

  it('syncs when the source table changes without mutating the input', () => {
    const initial = tableDefinition();
    const { result, rerender } = renderHook(({ table }) => useTable(table), {
      initialProps: { table: initial },
    });

    const updated = tableDefinition({
      rows: [{ id: 2, name: 'Grace' }],
      search: 'grace',
      sorting: { column: null, direction: null },
    });
    rerender({ table: updated });

    expect(result.current.rows).toEqual([{ id: 2, name: 'Grace' }]);
    expect(result.current.search).toBe('grace');
    expect(result.current.sorting).toEqual({ column: null, direction: null });
    expect(initial.columns[0].visible).toBe(true);
  });

  it('applies backend column visibility and sticky state from table state', () => {
    const { result } = renderHook(() =>
      useTable(
        tableDefinition({
          state: {
            columns: { name: false, email: true },
            sticky: ['name'],
          },
        }),
      ),
    );

    expect(result.current.visibleColumns.map((column) => column.attribute)).toEqual(['email']);
    expect(result.current.isColumnSticky('name')).toBe(true);
    expect(result.current.isColumnSticky('email')).toBe(false);
  });

  it('leaves unknown, non-toggleable, and non-stickable columns unchanged', () => {
    const { result } = renderHook(() =>
      useTable(
        tableDefinition({
          columns: [
            {
              attribute: 'locked',
              label: 'Locked',
              sortable: false,
              toggleable: false,
              visible: true,
              stickable: false,
              alignment: 'left',
              meta: {},
            },
          ],
        }),
      ),
    );

    expect(result.current.columns.map((column) => column.attribute)).toEqual(['locked']);
    act(() => {
      result.current.setColumnVisibility('locked', false);
      result.current.toggleColumnVisibility('missing');
    });
    expect(result.current.isColumnVisible('locked')).toBe(true);

    act(() => {
      result.current.setColumnSticky('locked', true);
      result.current.setColumnSticky('missing', true);
      result.current.toggleColumnSticky('missing');
    });
    expect(result.current.isColumnSticky('locked')).toBe(false);
  });
});
