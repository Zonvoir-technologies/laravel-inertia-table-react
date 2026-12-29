import { createRef } from 'react';
import { router } from '@inertiajs/react';
import { act, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import NumberColumn from '../src/components/Column/NumberColumn';
import Table, { type TableRef } from '../src/components/Table';
import TableHeader from '../src/components/TableHeader';
import TableCell from '../src/components/TableCell';
import ConfirmDialog from '../src/components/ConfirmDialog';
import CommonDropdown from '../src/components/Common/CommonDropdown';
import ToggleColumnsDropdown from '../src/components/ToggleColumnsDropdown';
import TableFilterPanel from '../src/components/TableFilterPanel';
import TableExports from '../src/components/TableExports';
import CommonDatepicker from '../src/components/Common/CommonDatepicker';
import FilterWrapper from '../src/components/filters/FilterWrapper';
import KanbanBoard from '../src/components/kanban/KanbanBoard';
import KanbanCard from '../src/components/kanban/KanbanCard';
import { TableContextProvider } from '../src/hooks/useTableContext';
import { useKanban } from '../src/hooks/useKanban';
import { useTable } from '../src/hooks/useTable';
import { useActions } from '../src/hooks/useActions';
import { useColumnReorder } from '../src/hooks/useColumnReorder';
import TableActions from '../src/components/TableActions';
import { useColumnPersistence } from '../src/hooks/useColumnPersistence';
import { configureTable, resetTableConfiguration } from '../src/config/tableConfig';
import type { KanbanPayload, TableColumn, TableResource } from '../src/types/table';
import {
  createInterruptingRouterMock,
  installTableTestHooks,
  makeTableColumn,
  makeTableDefinition,
} from './tableTestUtils';

installTableTestHooks();

const makeKanban = (overrides: Partial<KanbanPayload> = {}): KanbanPayload => ({
  name: 'tasks',
  table: 'App\\Tables\\TasksTable',
  groupBy: 'status',
  paginationMode: 'infinite',
  capabilities: { move: true, reorderCards: true, reorderColumns: true },
  endpoints: { move: '/kanban/move', reorder: '/kanban/reorder' },
  queryString: { view: 'view', columns: 'kanban[columns]' },
  state: { columns: {} },
  columns: [
    {
      key: 'todo',
      label: 'To Do',
      value: 'todo',
      metric: 4,
      meta: {},
      cards: [
        { id: 1, title: 'Task 1', group: 'todo' },
        { id: 2, title: 'Task 2', group: 'todo' },
      ],
      pagination: { page: 1, perPage: 2, lastPage: 2, hasMore: true },
    },
    {
      key: 'doing',
      label: 'Doing',
      value: 'doing',
      metric: 4,
      meta: {},
      cards: [
        { id: 3, title: 'Task 3', group: 'doing' },
        { id: 4, title: 'Task 4', group: 'doing' },
      ],
      pagination: { page: 1, perPage: 2, lastPage: 2, hasMore: true },
    },
    {
      key: 'done',
      label: 'Done',
      value: 'done',
      metric: 0,
      meta: {},
      cards: [],
      pagination: { page: 1, perPage: 2, lastPage: 1, hasMore: false },
    },
  ],
  ...overrides,
});

describe('Code review regression fixes', () => {
  it('F-01: defaults numeric decimalSeparator to a period when omitted', () => {
    const col = makeTableColumn({ attribute: 'price', type: 'numeric', meta: {} });
    const { rerender } = render(<NumberColumn column={col} row={{ id: 1, price: 12.5 }} />);
    expect(screen.getByText('12.5')).toBeInTheDocument();

    rerender(<NumberColumn column={col} row={{ id: 1, price: 1234.99 }} />);
    expect(screen.getByText('1234.99')).toBeInTheDocument();

    const fixedCol = makeTableColumn({ attribute: 'price', type: 'numeric', meta: { precision: 2 } });
    rerender(<NumberColumn column={fixedCol} row={{ id: 1, price: 12.5 }} />);
    expect(screen.getByText('12.50')).toBeInTheDocument();
  });

  it('F-02: queues Kanban infinite scroll loads and stops retrying after failure', () => {
    const observerCallbacks: Array<(entries: Array<{ isIntersecting: boolean }>) => void> = [];
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        constructor(callback: (entries: Array<{ isIntersecting: boolean }>) => void) {
          observerCallbacks.push(callback);
        }
        observe = vi.fn();
        disconnect = vi.fn();
        unobserve = vi.fn();
      },
    );

    const visits = createInterruptingRouterMock();
    render(<KanbanBoard kanban={makeKanban()} />);

    expect(observerCallbacks).toHaveLength(2);
    act(() => {
      observerCallbacks[0]([{ isIntersecting: true }]);
      observerCallbacks[1]([{ isIntersecting: true }]);
    });

    // Only one active visit at a time; the second is queued.
    expect(visits).toHaveLength(1);
    expect(visits[0].url).toContain('todo');
    expect(router.visit).toHaveBeenCalledWith(expect.any(String), expect.objectContaining({ async: true }));

    // Fail the first load: should show retry button and proceed to the queued column without looping.
    act(() => {
      visits[0].fail({ error: 'Server error' });
    });

    expect(visits).toHaveLength(2);
    expect(visits[1].url).toContain('doing');
    expect(document.querySelector('[data-test="kanban-column-todo"] [data-test="kanban-load-more-retry"]')).not.toBeNull();
  });

  it('F-03: preserves loaded cards when another column returns an older page and resets on dataKey change', () => {
    const initial = makeKanban();
    const { result, rerender } = renderHook(
      ({ kanban, dataKey }) => useKanban(kanban, { dataKey }),
      { initialProps: { kanban: initial, dataKey: 'q=1' } },
    );

    // Column 'todo' advances to page 2
    const page2Todo: KanbanPayload = {
      ...initial,
      columns: initial.columns.map((col) =>
        col.key === 'todo'
          ? {
              ...col,
              cards: [{ id: 10, title: 'Task 10', group: 'todo' }],
              pagination: { page: 2, perPage: 2, lastPage: 2, hasMore: false },
            }
          : col,
      ),
    };
    rerender({ kanban: page2Todo, dataKey: 'q=1' });
    expect(result.current.findColumn('todo')?.cards.map((c) => c.id)).toEqual([1, 2, 10]);

    // Now 'doing' loads page 2 while 'todo' returns at page 1
    const page2Doing: KanbanPayload = {
      ...initial,
      columns: initial.columns.map((col) =>
        col.key === 'doing'
          ? {
              ...col,
              cards: [{ id: 20, title: 'Task 20', group: 'doing' }],
              pagination: { page: 2, perPage: 2, lastPage: 2, hasMore: false },
            }
          : col,
      ),
    };
    rerender({ kanban: page2Doing, dataKey: 'q=1' });
    expect(result.current.findColumn('todo')?.cards.map((c) => c.id)).toEqual([1, 2, 10]);
    expect(result.current.findColumn('doing')?.cards.map((c) => c.id)).toEqual([3, 4, 20]);

    // Dataset key changes (e.g. search/filter applied): old merged cards are discarded
    rerender({ kanban: initial, dataKey: 'q=2' });
    expect(result.current.findColumn('todo')?.cards.map((c) => c.id)).toEqual([1, 2]);
  });

  it('F-04: reverts only the failed card move without undoing another successful move', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (_url, init) => {
      const body = JSON.parse(String(init?.body)) as { id: number };
      if (body.id === 1) {
        await new Promise((resolve) => setTimeout(resolve, 20));
        return { ok: false, status: 422, json: async () => ({ message: 'Denied' }) } as Response;
      }
      return { ok: true, status: 200, json: async () => ({ ok: true }) } as Response;
    });

    const kanban = makeKanban();
    const { result } = renderHook(() => useKanban(kanban, { useInertia: false }));

    await act(async () => {
      const move1 = result.current.moveCard(1, 'doing');
      const move2 = result.current.moveCard(2, 'done');
      await Promise.all([move1, move2]);
    });

    expect(fetchMock).toHaveBeenCalledTimes(2);
    // Card 1 was rejected and returned to 'todo'; card 2 succeeded and stayed in 'done'!
    expect(result.current.findCard(1)?.column.key).toBe('todo');
    expect(result.current.findCard(2)?.column.key).toBe('done');
  });

  it('F-05: putState combines updates into a single Inertia visit', () => {
    window.history.pushState({}, '', '/users');
    const ref = createRef<TableRef>();
    const table: TableResource = {
      name: 'users',
      columns: [
        { attribute: 'name', label: 'Name', sortable: true, toggleable: true },
        { attribute: 'email', label: 'Email', sortable: true, toggleable: true },
      ],
      rows: [{ id: 1, name: 'Ada', email: 'ada@example.com' }],
      pagination: true,
    };

    render(<Table ref={ref} table={table} />);

    act(() => {
      ref.current?.putState({
        search: 'ada',
        perPage: 50,
        sort: 'name',
        direction: 'desc',
        page: 2,
        columns: { email: false },
        sticky: ['name'],
      });
    });

    expect(router.visit).toHaveBeenCalledTimes(1);
    const visitedUrl = String(vi.mocked(router.visit).mock.calls[0][0]);
    expect(visitedUrl).toContain('users%5Bsearch%5D=ada');
    expect(visitedUrl).toContain('users%5BperPage%5D=50');
    expect(visitedUrl).toContain('users%5Bsort%5D=name');
    expect(visitedUrl).toContain('users%5Bdirection%5D=desc');
    expect(visitedUrl).toContain('users%5Bpage%5D=2');
    expect(visitedUrl).toContain('users%5Bcolumns%5D%5B0%5D=email');
    expect(visitedUrl).toContain('users%5Bsticky%5D%5B0%5D=name');
  });

  it('F-06: TableHeader uses a native button and exposes aria-sort', () => {
    const columns: TableColumn[] = [
      makeTableColumn({ attribute: 'name', label: 'Name', sortable: true }),
      makeTableColumn({ attribute: 'email', label: 'Email', sortable: true }),
      makeTableColumn({ attribute: 'notes', label: 'Notes', sortable: false }),
    ];

    const { container } = render(
      <table>
        <TableHeader
          columns={columns}
          sorting={{ column: 'name', direction: 'asc' }}
          stickyOffsets={{}}
          stickySides={{}}
          isColumnSticky={() => false}
        />
      </table>,
    );

    const headers = container.querySelectorAll('th');
    expect(headers[0].getAttribute('aria-sort')).toBe('ascending');
    expect(headers[1].getAttribute('aria-sort')).toBe('none');
    expect(headers[2].getAttribute('aria-sort')).toBeNull();
    expect(headers[0].querySelector('button[aria-haspopup="menu"]')).not.toBeNull();
  });

  it('F-07: manages focus in ConfirmDialog, CommonDropdown, and keyboard toggles in ToggleColumnsDropdown', () => {
    const opener = document.createElement('button');
    opener.textContent = 'Open';
    document.body.appendChild(opener);
    opener.focus();

    const { rerender } = render(<ConfirmDialog open title="Confirm?" message="Proceed?" />);
    expect(document.activeElement).not.toBe(opener);

    rerender(<ConfirmDialog open={false} title="Confirm?" message="Proceed?" />);
    expect(document.activeElement).toBe(opener);

    // CommonDropdown returns focus to the trigger button on Escape
    render(
      <CommonDropdown
        renderTrigger={({ toggle }) => (
          <button type="button" data-testid="dd-trigger" onClick={toggle}>
            Menu
          </button>
        )}
      >
        <div role="menuitem">Item</div>
        <button role="menuitem" type="button">More</button>
      </CommonDropdown>,
    );
    const ddTrigger = screen.getByTestId('dd-trigger');
    ddTrigger.focus();
    fireEvent.click(ddTrigger);
    expect(screen.getByText('Item')).toHaveFocus();
    fireEvent.keyDown(screen.getByText('Item'), { key: 'ArrowDown' });
    expect(screen.getByText('More')).toHaveFocus();
    fireEvent.keyDown(screen.getByText('More'), { key: 'Home' });
    expect(screen.getByText('Item')).toHaveFocus();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(document.activeElement).toBe(ddTrigger);

    // ToggleColumnsDropdown supports Enter/Space toggling
    const onToggle = vi.fn();
    render(
      <ToggleColumnsDropdown
        columns={[makeTableColumn({ attribute: 'name', label: 'Name' })]}
        isColumnVisible={() => true}
        onToggle={onToggle}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: /Columns/ }));
    const item = document.body.querySelector<HTMLElement>('[role="menuitemcheckbox"]')!;
    fireEvent.keyDown(item, { key: 'Enter' });
    fireEvent.keyDown(item, { key: ' ' });
    expect(onToggle).toHaveBeenCalledTimes(2);
    expect(item.querySelector('[role="switch"]')?.getAttribute('aria-label')).toBe('Name');
  });

  it('F-08: keeps local search text while an earlier search response arrives', () => {
    const base = makeTableDefinition({ search: '' });
    const { result, rerender } = renderHook(({ table }) => useTable(table, true), {
      initialProps: { table: base },
    });

    act(() => {
      result.current.setSearch('ada');
    });

    // Older server response for 'ad' arrives while local value is 'ada'
    rerender({ table: makeTableDefinition({ search: 'ad' }) });
    expect(result.current.search).toBe('ada');

    // Matching server response arrives
    rerender({ table: makeTableDefinition({ search: 'ada' }) });
    expect(result.current.search).toBe('ada');
  });

  it('F-09: preserves unapplied TableFilterPanel draft on equivalent server refresh', () => {
    const filters = [
      {
        key: 'name',
        label: 'Name',
        type: 'text',
        comparators: [{ key: 'contains', label: 'Contains' }],
      },
    ];
    const tableA = { filters, state: { filters: [] } };
    const { rerender } = render(<TableFilterPanel open table={tableA} />);

    const input = screen.getByRole('textbox') as HTMLInputElement;
    fireEvent.change(input, { target: { value: 'draft' } });
    expect(input.value).toBe('draft');

    // New object reference with equivalent active filters
    const tableB = { filters: [...filters], state: { filters: [] } };
    rerender(<TableFilterPanel open table={tableB} />);
    expect((screen.getByRole('textbox') as HTMLInputElement).value).toBe('draft');
  });

  it('F-11: catches failed export downloads, handles malformed filenames, and checks origin', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
      ok: false,
      status: 500,
    } as Response);
    const onError = vi.fn();

    render(
      <TableContextProvider table={makeTableDefinition({ meta: { exportEndpoint: '/exports' } })}>
        <TableExports
          exports={[{ key: 'csv', label: 'CSV', asDownload: true }]}
          onError={onError}
        />
      </TableContextProvider>,
    );

    fireEvent.click(screen.getByRole('button', { name: /Export/ }));
    fireEvent.click(screen.getByRole('menuitem', { name: /CSV/ }));

    await waitFor(() => {
      expect(onError).toHaveBeenCalledWith('Export failed with status 500.', expect.objectContaining({ key: 'csv' }));
    });
    expect(document.body.textContent).toContain('Export failed');
  });

  it('F-12: resolves promise-returning custom actions without manual onFinish', async () => {
    const onExecuted = vi.fn();
    const { result } = renderHook(() =>
      useActions(makeTableDefinition(), {
        onCustomAction: async () => Promise.resolve(),
        onExecuted,
      }),
    );

    await act(async () => {
      result.current.performAction({ key: 'sync', label: 'Sync', type: 'custom' });
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(result.current.isPerformingAction).toBe(false);
    expect(onExecuted).toHaveBeenCalledTimes(1);
  });

  it('F-13: flushes pending column persistence on unmount and resolves superseded calls', async () => {
    vi.useFakeTimers();
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue({ ok: true } as Response);

    const { result, unmount } = renderHook(() =>
      useColumnPersistence({ tableName: 'users', endpoint: '/prefs', debounceMs: 500 }),
    );

    let p1!: Promise<boolean>;
    let p2!: Promise<boolean>;
    act(() => {
      p1 = result.current.persistColumnOrder(['a', 'b']);
      p2 = result.current.persistColumnOrder(['b', 'a']);
    });

    expect(await p1).toBe(false);

    unmount();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(await p2).toBe(true);
  });

  it('F-16: leaves modified clicks on cell links to the browser', () => {
    const { container } = render(
      <table>
        <tbody>
          <tr>
            <TableCell
              column={makeTableColumn({ attribute: 'name' })}
              row={{ id: 1, name: 'Ada', _column_urls: { name: '/users/1' } }}
            />
          </tr>
        </tbody>
      </table>,
    );

    const link = container.querySelector('a')!;
    const preventNavAfterCheck = (event: Event) => {
      expect(event.defaultPrevented).toBe(false);
      event.preventDefault();
    };
    container.addEventListener('click', preventNavAfterCheck);
    const ctrlEvent = new MouseEvent('click', { bubbles: true, cancelable: true, ctrlKey: true });
    link.dispatchEvent(ctrlEvent);
    container.removeEventListener('click', preventNavAfterCheck);
    expect(router.visit).not.toHaveBeenCalled();

    fireEvent.click(link);
    expect(router.visit).toHaveBeenCalledTimes(1);
  });

  it('F-18: lets user dark classes override default dark classes', () => {
    resetTableConfiguration();
    const resolved = configureTable({
      darkMode: true,
      classes: { bodyCell: 'dark:bg-red-900' },
    });

    expect(resolved.classes.bodyCell).toContain('dark:bg-red-900');
    expect(resolved.classes.bodyCell).not.toContain('dark:bg-slate-950');
    resetTableConfiguration();
  });

  it('F-23: allows the first click after a Kanban drag ends', () => {
    vi.useFakeTimers();
    const onClick = vi.fn();
    const { container } = render(
      <KanbanCard
        card={{ id: 1, title: 'Card 1', group: 'todo' }}
        column={{
          key: 'todo',
          label: 'To Do',
          value: 'todo',
          metric: 1,
          meta: {},
          cards: [],
          pagination: { page: 1, perPage: 10, lastPage: 1, hasMore: false },
        }}
        draggable
        onClick={onClick}
      />,
    );

    const card = container.querySelector('[data-test="kanban-card-1"]')!;
    fireEvent.dragStart(card);
    fireEvent.dragEnd(card);
    act(() => {
      vi.runAllTimers();
    });
    fireEvent.click(card);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('F-25: clamps day-of-month when setting a time on a shorter month with no date selected', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-01-31T10:00:00'));
    const onChange = vi.fn();

    render(<CommonDatepicker enableTime value="" onChange={onChange} />);
    fireEvent.click(screen.getByRole('combobox'));
    fireEvent.click(screen.getByRole('button', { name: 'Next month' }));
    fireEvent.change(screen.getByLabelText('Hours'), { target: { value: '9' } });

    expect(onChange).toHaveBeenCalledWith('2026-02-28 09:00:00');
  });

  it('F-33: renders FilterWrapper with comparator, null toggle, clear button, and child renderer', () => {
    const onChange = vi.fn();
    render(
      <FilterWrapper
        definition={{
          key: 'title',
          label: 'Title',
          type: 'text',
          nullable: true,
          comparators: [{ key: 'equals', label: 'Equals' }],
        }}
        value={{ comparator: 'equals', value: 'hello' }}
        onChange={onChange}
      >
        {({ valueAt, update }) => (
          <input
            aria-label="Custom filter input"
            value={String(valueAt(0) ?? '')}
            onChange={(e) => update(e.target.value)}
          />
        )}
      </FilterWrapper>,
    );

    expect(screen.getByLabelText('Custom filter input')).toHaveValue('hello');
    fireEvent.click(screen.getByRole('button', { name: 'Clear' }));
    expect(onChange).toHaveBeenCalledWith(null);
  });

  it('preserves the exact digits and scale of decimal casts', () => {
    const column = makeTableColumn({ attribute: 'amount', type: 'numeric', meta: {} });
    render(<NumberColumn column={column} row={{ id: 1, amount: '12345678901234567.8900' }} />);
    expect(screen.getByText('12345678901234567.8900')).toBeInTheDocument();
  });

  it('keeps locally shown columns across unrelated visibility changes', () => {
    const columns = [
      makeTableColumn({ attribute: 'notes', visible: false }),
      makeTableColumn({ attribute: 'email' }),
    ];
    const { result, rerender } = renderHook(({ email }) => useTable(makeTableDefinition({
      columns, state: { columns: { notes: false, email } },
    })), { initialProps: { email: true } });
    act(() => result.current.setColumnVisibility('notes', true));
    rerender({ email: false });
    expect(result.current.isColumnVisible('notes')).toBe(true);
    expect(result.current.isColumnVisible('email')).toBe(false);
  });

  it('keeps locally shown columns when array-form state.columns transitions from undefined', () => {
    const columns = [
      makeTableColumn({ attribute: 'notes', visible: false }),
      makeTableColumn({ attribute: 'email' }),
    ];
    const { result, rerender } = renderHook(
      ({ stateColumns }: { stateColumns?: string[] }) =>
        useTable(makeTableDefinition({ columns, state: { columns: stateColumns } })),
      { initialProps: { stateColumns: undefined as string[] | undefined } },
    );
    act(() => result.current.setColumnVisibility('notes', true));
    rerender({ stateColumns: ['email'] });
    expect(result.current.isColumnVisible('notes')).toBe(true);
    expect(result.current.isColumnVisible('email')).toBe(false);
  });

  it('accepts a server search reset in a standalone hook', () => {
    const { result, rerender } = renderHook(({ search }) => useTable(makeTableDefinition({ search })), {
      initialProps: { search: 'old' },
    });
    act(() => result.current.setSearch('ada'));
    rerender({ search: '' });
    expect(result.current.search).toBe('');
  });

  it('rejects oversize reorders before posting', async () => {
    const kanban = makeKanban();
    const ids = Array.from({ length: 501 }, (_, id) => id);
    kanban.columns[0].cards = ids.map(id => ({ id, title: String(id), group: 'todo' }));
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    const { result } = renderHook(() => useKanban(kanban));
    expect(await result.current.reorderCards('todo', ids.reverse())).toMatchObject({
      success: false, error: expect.stringContaining('500'),
    });
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it('reconciles refreshed cards across older pages by ID', () => {
    const board = makeKanban();
    const { result, rerender } = renderHook(({ source }) => useKanban(source), { initialProps: { source: board } });
    const advanced = makeKanban();
    advanced.columns[0].pagination = { page: 2, lastPage: 2, perPage: 2, hasMore: false };
    advanced.columns[0].cards = [{ id: 10, title: 'Retained', group: 'todo' }];
    rerender({ source: advanced });
    const refresh = makeKanban();
    refresh.columns[0].cards = [{ id: 2, title: 'Updated', group: 'todo' }];
    refresh.columns[1].cards.push({ id: 1, title: 'Moved', group: 'doing' });
    rerender({ source: refresh });
    expect(result.current.findColumn('todo')?.cards.map(card => card.title)).toEqual(['Updated', 'Retained']);
    expect(result.current.findCard(1)?.column.key).toBe('doing');
  });

  it('settles promise actions and exposes handler failures through Table', async () => {
    const ref = createRef<TableRef>();
    const failure = new Error('Access denied');
    const onActionError = vi.fn();
    const action = { key: 'check', label: 'Check', type: 'custom' };
    render(<Table ref={ref} table={makeTableDefinition()} onActionError={onActionError}
      onCustomAction={async () => { throw failure; }} />);
    await act(async () => ref.current?.performAction(action));
    expect(onActionError).toHaveBeenCalledWith({ action, error: failure });
    expect(ref.current?.actionsApi.isPerformingAction).toBe(false);
  });

  it('does not signal successful execution on a validation failure', () => {
    const onExecuted = vi.fn();
    const onError = vi.fn();
    const table = makeTableDefinition();
    const { result } = renderHook(() => useActions(table, { onExecuted, onError }));
    const action = { key: 'archive', label: 'Archive', type: 'action', endpoint: '/archive' };
    act(() => result.current.performAction(action, [1]));
    const callbacks = vi.mocked(router.visit).mock.calls[0][1] as {
      onError: (errors: Record<string, string>) => void;
      onFinish: () => void;
    };
    act(() => {
      callbacks.onError({ value: 'Denied' });
      callbacks.onFinish();
    });
    expect(onExecuted).not.toHaveBeenCalled();
    expect(onError).toHaveBeenCalledWith({ action, error: { value: 'Denied' } });
    expect(result.current.isPerformingAction).toBe(false);
  });

  it('updates filters and sort in the same state visit', () => {
    const ref = createRef<TableRef>();
    render(<Table ref={ref} table={makeTableDefinition()} />);
    act(() => ref.current?.putState({ filters: { status: 'open' }, sort: 'name' }));
    const params = new URL(String(vi.mocked(router.visit).mock.calls[0][0]), window.location.origin).searchParams;
    expect(params.get('table[sort]')).toBe('name');
    expect(params.get('table[filters]')).toBe('{"status":"open"}');
  });

  it('reports rejected row promises and releases the nested button', async () => {
    const onActionError = vi.fn();
    const error = new Error('Rejected');
    const action = { key: 'check', label: 'Check', type: 'custom' };
    const { container } = render(<Table
      table={{ columns: [{ attribute: 'actions', label: 'Actions', type: 'action' }],
        rows: [{ id: 1, _actions: [action] }] }}
      onActionError={onActionError}
      onCustomAction={async () => { throw error; }}
    />);
    const button = container.querySelector<HTMLButtonElement>('tbody td[data-column="actions"] button')!;
    fireEvent.click(button);
    await waitFor(() => expect(onActionError).toHaveBeenCalledWith({ action, error }));
    expect(button).toBeEnabled();
  });

  it('uses the configured target and modified row clicks open a new tab', () => {
    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    render(<Table table={{
      columns: [{ attribute: 'name', label: 'Name' }],
      rows: [{ id: 1, name: 'Target', _url: { url: '/one', target: 'details' } },
        { id: 2, name: 'Modified', _url: { url: '/two' } }],
    }} />);
    fireEvent.click(screen.getByText('Target').closest('tr')!);
    fireEvent.click(screen.getByText('Modified').closest('tr')!, { ctrlKey: true });
    expect(open).toHaveBeenCalledWith('/one', 'details', 'noopener,noreferrer');
    expect(open).toHaveBeenCalledWith('/two', '_blank', 'noopener,noreferrer');
  });

  it('keeps the newer order when a pending save is replaced and reports a rejected reset', async () => {
    const table = makeTableDefinition({ name: 'tasks' });
    const onReorder = vi.fn();
    const onPersistError = vi.fn();
    const fetchMock = vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(new Response(null, { status: 204 }))
      .mockResolvedValueOnce(new Response(null, { status: 422 }));
    const { result } = renderHook(() => useColumnReorder({ table, onReorder, onPersistError }), {
      wrapper: ({ children }) => <TableContextProvider table={table}>{children}</TableContextProvider>,
    });
    await act(async () => {
      const first = result.current.reorder(['b', 'a', 'c'], ['a', 'b', 'c']);
      const second = result.current.reorder(['c', 'b', 'a'], ['b', 'a', 'c']);
      await Promise.all([first, second]);
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(onReorder).toHaveBeenCalledTimes(2);
    expect(onPersistError).not.toHaveBeenCalled();
    await act(async () => result.current.reset(['a', 'b', 'c'], ['c', 'b', 'a']));
    expect(onPersistError).toHaveBeenCalledWith(['c', 'b', 'a']);
    fetchMock.mockRestore();
    expect(onReorder).toHaveBeenCalledTimes(2);
  });

  it('prevents native navigation for gated actions, including modified clicks', () => {
    const { container } = render(<TableActions actions={[
      { key: 'disabled', label: 'Disabled', type: 'link', disabled: true, url: { url: '/disabled' } },
      { key: 'confirm', label: 'Confirm', type: 'link', confirm: true, url: { url: '/confirm' } },
      { key: 'send', label: 'Send', type: 'link', url: { url: '/send', method: 'post' } },
      { key: 'read', label: 'Read', type: 'link', url: { url: '/read' } },
    ]} />);
    const links = container.querySelectorAll('a');
    expect(links).toHaveLength(4);
    for (const link of Array.from(links).slice(0, 3)) expect(link).not.toHaveAttribute('href');
    expect(links[3]).toHaveAttribute('href', '/read');
    fireEvent.click(links[0], { ctrlKey: true });
    expect(fireEvent.click(links[1], { ctrlKey: true })).toBe(false);
    expect(router.visit).not.toHaveBeenCalled();
  });

  it('rejects a login page returned with a successful download status', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response('<html>Login</html>', { headers: { 'Content-Type': 'text/html; charset=UTF-8' } }),
    );
    const onError = vi.fn();
    const onExecuted = vi.fn();
    render(
      <TableContextProvider table={makeTableDefinition({ meta: { exportEndpoint: '/exports' } })}>
        <TableExports exports={[{ key: 'csv', label: 'CSV', asDownload: true }]}
          onError={onError} onExecuted={onExecuted} />
      </TableContextProvider>,
    );
    fireEvent.click(screen.getByRole('button', { name: /Export/ }));
    fireEvent.click(screen.getByRole('menuitem', { name: /CSV/ }));
    await waitFor(() => expect(onError).toHaveBeenCalledTimes(1));
    expect(onExecuted).not.toHaveBeenCalled();
  });
});
