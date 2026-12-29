import { fireEvent, render, waitFor } from '@testing-library/react';
import { router } from '@inertiajs/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { KanbanViewSwitcher, Table } from '../src';
import { installTableTestHooks } from './tableTestUtils';
import type { TableResource } from '../src/types/table';

installTableTestHooks();

describe('Kanban View Switching & Table Integration', () => {
  const createBaseTableResource = (overrides: Partial<TableResource> = {}): TableResource => ({
    name: 'projects',
    columns: [
      { attribute: 'name', label: 'Name' },
      { attribute: 'status', label: 'Status' },
    ],
    rows: [
      { id: 1, name: 'Project Alpha', status: 'pending' },
      { id: 2, name: 'Project Beta', status: 'done' },
    ],
    views: {
      available: ['table', 'kanban'],
      active: 'table',
      default: 'table',
    },
    kanban: {
      table: 'App\\Tables\\ProjectsTable',
      name: 'projects',
      groupBy: 'status',
      capabilities: {
        move: true,
        reorderCards: true,
        reorderColumns: true,
      },
      state: {
        columns: { pending: 1, done: 1 },
      },
      queryString: {
        view: 'projects[view]',
        columns: 'projects[kanban][columns]',
      },
      endpoints: {
        move: '/zonvoir-table/kanban/move',
        reorder: '/zonvoir-table/kanban/reorder',
      },
      columns: [
        {
          key: 'pending',
          value: 'pending',
          label: 'Pending',
          metric: 1,
          pagination: { page: 1, perPage: 10, lastPage: 1, hasMore: false },
          cards: [{ id: 1, title: 'Project Alpha', group: 'pending' }],
        },
        {
          key: 'done',
          value: 'done',
          label: 'Done',
          metric: 1,
          pagination: { page: 1, perPage: 10, lastPage: 1, hasMore: false },
          cards: [{ id: 2, title: 'Project Beta', group: 'done' }],
        },
      ],
    },
    ...overrides,
  });

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('renders Table-only mode without view switcher', () => {
    const table = createBaseTableResource({
      views: {
        available: ['table'],
        active: 'table',
        default: 'table',
      },
      kanban: undefined,
    });

    const { container } = render(<Table table={table} />);

    expect(container.querySelector('[data-test="kanban-view-switcher"]')).toBeNull();
    expect(container.querySelector('[data-test="table-scroll-container"]')).not.toBeNull();
    expect(container.querySelector('[data-test="kanban-view-container"]')).toBeNull();
    expect(container.textContent).toContain('Columns');
  });

  it('renders Kanban-only mode without view switcher', () => {
    const table = createBaseTableResource({
      views: {
        available: ['kanban'],
        active: 'kanban',
        default: 'kanban',
      },
    });

    const { container } = render(<Table table={table} />);

    expect(container.querySelector('[data-test="kanban-view-switcher"]')).toBeNull();
    expect(container.querySelector('[data-test="kanban-view-container"]')).not.toBeNull();
    expect(container.querySelector('[data-test="kanban-board"]')).not.toBeNull();
    expect(container.querySelector('[data-test="table-scroll-container"]')).toBeNull();
    expect(container.textContent).not.toContain('Columns');
    expect(container.querySelector('input[type="search"]')).not.toBeNull();
  });

  it('renders the backend kanban empty state inside empty columns', () => {
    const table = createBaseTableResource({
      views: {
        available: ['kanban'],
        active: 'kanban',
        default: 'kanban',
      },
    });
    table.kanban!.emptyState = {
      title: 'No employees found',
      message: 'Try adjusting your search or filters.',
      icon: 'heroicons:user-group',
    };
    table.kanban!.columns[1] = {
      ...table.kanban!.columns[1],
      metric: 0,
      cards: [],
    };

    const { container } = render(<Table table={table} />);

    const emptyColumn = container.querySelector('[data-test="kanban-column-done"]')!;
    expect(emptyColumn.querySelector('[data-test="kanban-empty-state"]')?.textContent).toContain('No employees found');
    expect(container.querySelector('[data-test="kanban-board-columns"]')).not.toBeNull();
  });

  it('uses solid table-aligned surfaces for Kanban in configured dark mode', () => {
    const table = createBaseTableResource({
      views: {
        available: ['kanban'],
        active: 'kanban',
        default: 'kanban',
      },
    });

    const { container } = render(<Table table={table} config={{ darkMode: true }} />);

    const rootClasses = container.querySelector('[data-test="zonvoir-table"]')!.className.split(/\s+/);
    const columnClasses = container.querySelector('[data-test="kanban-column-pending"]')!.className.split(/\s+/);
    const cardClasses = container.querySelector('[data-test="kanban-card-1"]')!.className.split(/\s+/);

    expect(rootClasses).toContain('bg-slate-950');
    expect(rootClasses).not.toContain('bg-white');
    expect(columnClasses).toContain('dark:bg-slate-900');
    expect(columnClasses).not.toContain('dark:bg-slate-900/60');
    expect(cardClasses).toContain('dark:bg-slate-950');
  });

  it('refreshes an edited card through the Table Kanban integration', async () => {
    vi.mocked(router.visit).mockImplementation((_url, options) => {
      const callbacks = options as { onSuccess?: () => void; onFinish?: () => void };
      callbacks.onSuccess?.();
      callbacks.onFinish?.();
    });

    const table = createBaseTableResource({
      views: { available: ['kanban'], active: 'kanban', default: 'kanban' },
    });
    table.kanban!.cardColumns = [{
      attribute: 'status',
      label: 'Status',
      type: 'badge',
      sortable: false,
      toggleable: true,
      visible: true,
      alignment: 'left',
      meta: {},
      editor: null,
    }];
    table.kanban!.columns[0].cards[0].values = { status: 'pending' };
    table.kanban!.columns[0].cards[0]._column_editing = {
      status: {
        enabled: true,
        authorized: true,
        type: 'select',
        persisted: true,
        endpoint: '/zonvoir-table/columns/update',
        options: { pending: 'Pending', done: 'Done' },
      },
    };

    const { container } = render(<Table table={table} />);

    fireEvent.click(container.querySelector('[data-test="kanban-card-1"] [data-test="editable-status"]')!);
    await waitFor(() => expect(document.querySelector('[data-test="editable-option-done"]')).not.toBeNull());
    fireEvent.click(document.querySelector<HTMLButtonElement>('[data-test="editable-option-done"]')!);

    await waitFor(() =>
      expect(router.visit).toHaveBeenCalledWith(
        '/zonvoir-table/columns/update',
        expect.objectContaining({
          method: 'post',
          preserveScroll: true,
          preserveState: 'errors',
          data: expect.objectContaining({ column: 'status', source: 'kanban', value: 'done' }),
        }),
      ),
    );
    expect(container.querySelector('[data-test="kanban-column-pending"] [data-test="kanban-card-1"]')).not.toBeNull();
  });

  it('renders View Switcher when both Table and Kanban modes are available', () => {
    const table = createBaseTableResource();
    const { container } = render(<Table table={table} />);

    const switcher = container.querySelector('[data-test="kanban-view-switcher"]')!;
    expect(switcher).not.toBeNull();
    expect(switcher.querySelector('[data-test="view-switcher-table"]')).not.toBeNull();
    expect(switcher.querySelector('[data-test="view-switcher-kanban"]')).not.toBeNull();
  });

  it('switches from Table to Kanban view on toggle click with URL persistence', () => {
    const table = createBaseTableResource();
    const onViewChange = vi.fn();

    const { container } = render(<Table table={table} onViewChange={onViewChange} />);

    expect(container.querySelector('[data-test="table-scroll-container"]')).not.toBeNull();
    expect(container.querySelector('[data-test="kanban-view-container"]')).toBeNull();

    fireEvent.click(container.querySelector('[data-test="view-switcher-kanban"]')!);

    expect(onViewChange).toHaveBeenCalledWith('kanban');
    expect(router.visit).toHaveBeenCalledWith(
      expect.stringContaining('projects%5Bview%5D=kanban'),
      expect.objectContaining({
        preserveState: true,
        preserveScroll: true,
      }),
    );
  });

  it('isolates named tables in URL parameters', () => {
    const unnamedTable = createBaseTableResource({
      name: '',
      kanban: {
        ...createBaseTableResource().kanban!,
        queryString: { view: 'view', columns: 'kanban[columns]' },
      },
    });

    const { container } = render(<Table table={unnamedTable} />);

    fireEvent.click(container.querySelector('[data-test="view-switcher-kanban"]')!);
    expect(router.visit).toHaveBeenCalledWith(
      expect.stringContaining('view=kanban'),
      expect.anything(),
    );
  });

  it('preserves existing search and filter query parameters when switching views', () => {
    Object.defineProperty(window, 'location', {
      value: new URL('http://localhost/app?search=urgent&filter=active'),
      writable: true,
      configurable: true,
    });

    const table = createBaseTableResource();
    const { container } = render(<Table table={table} />);

    fireEvent.click(container.querySelector('[data-test="view-switcher-kanban"]')!);

    const visitedUrl = vi.mocked(router.visit).mock.calls[0][0] as string;
    expect(visitedUrl).toContain('search=urgent');
    expect(visitedUrl).toContain('filter=active');
    expect(visitedUrl).toContain('projects%5Bview%5D=kanban');
  });

  it('preserves active view when search is typed in Kanban view', () => {
    vi.useFakeTimers();

    Object.defineProperty(window, 'location', {
      value: new URL('http://localhost/app?projects[view]=kanban'),
      writable: true,
      configurable: true,
    });

    const table = createBaseTableResource({
      views: { available: ['table', 'kanban'], active: 'kanban', default: 'table' },
    });

    const { container } = render(<Table table={table} searchDebounce={100} />);

    const searchInput = container.querySelector<HTMLInputElement>('input[type="search"]')!;
    fireEvent.change(searchInput, { target: { value: 'bugfix' } });
    vi.advanceTimersByTime(150);

    const visitedUrl = vi.mocked(router.visit).mock.calls[0][0] as string;
    expect(visitedUrl).toContain('projects%5Bview%5D=kanban');
    expect(visitedUrl).toContain('projects%5Bsearch%5D=bugfix');
  });

  it('supports keyboard navigation between views in KanbanViewSwitcher', () => {
    const onUpdateActiveView = vi.fn();

    const { container, rerender } = render(
      <KanbanViewSwitcher
        activeView="table"
        availableViews={['table', 'kanban']}
        onUpdateActiveView={onUpdateActiveView}
      />,
    );

    const tableBtn = container.querySelector('[data-test="view-switcher-table"]')!;
    expect(tableBtn.getAttribute('aria-selected')).toBe('true');
    expect(tableBtn.getAttribute('tabindex')).toBe('0');

    const kanbanBtn = container.querySelector('[data-test="view-switcher-kanban"]')!;
    expect(kanbanBtn.getAttribute('aria-selected')).toBe('false');
    expect(kanbanBtn.getAttribute('tabindex')).toBe('-1');

    fireEvent.keyDown(tableBtn, { key: 'ArrowRight' });
    expect(onUpdateActiveView).toHaveBeenNthCalledWith(1, 'kanban');

    rerender(
      <KanbanViewSwitcher
        activeView="kanban"
        availableViews={['table', 'kanban']}
        onUpdateActiveView={onUpdateActiveView}
      />,
    );
    fireEvent.keyDown(container.querySelector('[data-test="view-switcher-kanban"]')!, { key: 'ArrowLeft' });
    expect(onUpdateActiveView).toHaveBeenNthCalledWith(2, 'table');
  });

  it('renders custom view-switcher slot when provided', () => {
    const table = createBaseTableResource();
    const { container } = render(
      <Table
        table={table}
        slots={{
          'view-switcher': () => <div className="custom-switcher">Custom Switcher</div>,
        }}
      />,
    );

    expect(container.querySelector('.custom-switcher')).not.toBeNull();
    expect(container.querySelector('.custom-switcher')?.textContent).toBe('Custom Switcher');
  });
});
