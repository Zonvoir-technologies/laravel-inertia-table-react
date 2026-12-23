import { createRef } from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, act } from '@testing-library/react';
import { router } from '@inertiajs/react';
import { Table, type TableRef } from '../src';
import { installTableTestHooks } from './tableTestUtils';

installTableTestHooks();

describe('Table exposed ref API coverage', () => {
  it('exposes reactive getters and mutator methods on TableRef', async () => {
    const ref = createRef<TableRef>();
    const onFilterChange = vi.fn();

    render(
      <Table
        ref={ref}
        autoVisit={false}
        onFilterChange={onFilterChange}
        table={{
          name: 'Users',
          rowSelectionKey: 'id',
          columns: [
            { attribute: 'name', label: 'Name', sortable: true, stickable: true, toggleable: true },
            { attribute: 'email', label: 'Email', sortable: true, toggleable: true },
          ],
          rows: [
            { id: 1, name: 'Ada', email: 'ada@example.com' },
            { id: 2, name: 'Grace', email: 'grace@example.com' },
          ],
          hasFilters: true,
          filterLayout: 'header',
          filters: [
            { key: 'name', label: 'Name', type: 'text', comparators: [{ key: 'equals', label: 'Equals' }] },
          ],
          pagination: {
            enabled: true,
            currentPage: 1,
            perPage: 15,
            defaultPerPage: 15,
            perPageOptions: [15, 25],
          },
        }}
      />,
    );

    expect(ref.current).not.toBeNull();
    expect(ref.current!.rows).toHaveLength(2);
    expect(ref.current!.visibleColumns).toHaveLength(2);
    expect(ref.current!.hideableColumns).toHaveLength(2);
    expect(ref.current!.hasFilters).toBe(true);
    expect(ref.current!.hasSelectableRows).toBe(true);
    expect(ref.current!.isFiltersOpen).toBe(false);
    expect(ref.current!.activeView).toBe('table');
    expect(ref.current!.availableViews).toEqual(['table']);

    act(() => {
      ref.current!.switchView('kanban');
    });
    expect(ref.current!.activeView).toBe('kanban');

    act(() => {
      ref.current!.switchView('table');
    });
    expect(ref.current!.activeView).toBe('table');

    act(() => {
      ref.current!.toggleFilters();
    });
    expect(ref.current!.isFiltersOpen).toBe(true);

    act(() => {
      ref.current!.closeFilters();
    });
    expect(ref.current!.isFiltersOpen).toBe(false);

    act(() => {
      ref.current!.toggleItem(1);
    });
    expect(ref.current!.selectedItems).toEqual([1]);
    expect(ref.current!.selectedRows).toEqual([1]);
    expect(ref.current!.allItemsAreSelected).toBe(false);

    act(() => {
      ref.current!.toggleItem('*');
    });
    expect(ref.current!.selectedItems).toEqual([1, 2]);
    expect(ref.current!.allItemsAreSelected).toBe(true);

    act(() => {
      ref.current!.clearSelection();
    });
    expect(ref.current!.selectedItems).toEqual([]);

    act(() => {
      ref.current!.toggleColumn('email');
      ref.current!.setSort('name', 'desc');
      ref.current!.setPerPage(25);
      ref.current!.setSearch('ada');
      ref.current!.reorderColumns(['email', 'name']);
    });
    expect(ref.current!.visibleColumns.map((c) => c.attribute)).toEqual(['name']);

    act(() => {
      ref.current!.toggleColumnVisibility('email');
    });
    expect(ref.current!.visibleColumns.map((c) => c.attribute)).toContain('email');

    await act(async () => {
      await ref.current!.makeSticky('name');
      await ref.current!.removeSticky('name');
      await ref.current!.setColumnSticky('name', true);
    });

    act(() => {
      ref.current!.putState({ page: 2, search: 'grace' });
    });
    expect(router.visit).not.toHaveBeenCalled();

    const onCustomAction = vi.fn();
    render(
      <Table
        ref={ref}
        onCustomAction={onCustomAction}
        table={{
          name: 'Users',
          columns: [{ attribute: 'name', label: 'Name' }],
          rows: [{ id: 1, name: 'Ada' }],
        }}
      />,
    );

    act(() => {
      ref.current!.performAction({ key: 'ping', label: 'Ping', type: 'custom' }, [1]);
    });
    expect(onCustomAction).toHaveBeenCalledWith(
      expect.objectContaining({ key: 'ping' }),
      [1],
      expect.any(Function),
      { selectionMode: 'page' },
    );
  });
});
