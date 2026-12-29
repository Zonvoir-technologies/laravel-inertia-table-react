import { act, fireEvent, render, waitFor } from '@testing-library/react';
import { createRef } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { router } from '@inertiajs/react';
import { KanbanBoard, type KanbanBoardRef } from '../src';
import type { KanbanCardClickPayload, KanbanPayload, TableColumn, TableDefinition } from '../src/types/table';
import { installTableTestHooks, makeTableDefinition } from './tableTestUtils';

installTableTestHooks();

describe('KanbanBoard & Components', () => {
  const resolveInertiaVisit = (): void => {
    vi.mocked(router.visit).mockImplementation((_url, options) => {
      const callbacks = options as { onSuccess?: () => void; onFinish?: () => void };
      callbacks.onSuccess?.();
      callbacks.onFinish?.();
    });
  };

  const createBoardPayload = (): KanbanPayload => ({
    table: 'App\\Tables\\ProjectsTable',
    name: 'projects',
    groupBy: 'status',
    capabilities: {
      move: true,
      reorderCards: true,
      reorderColumns: true,
    },
    state: {
      columns: { todo: 1, in_progress: 1, done: 1 },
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
        key: 'todo',
        value: 'todo',
        label: 'To Do',
        meta: { priority: 'high' },
        metric: 11,
        pagination: { page: 1, perPage: 10, lastPage: 2, hasMore: true },
        cards: [
          {
            id: 101,
            title: 'Design UI',
            description: 'Create wireframes and mockups',
            values: { assignee: 'Alice', storyPoints: 5 },
            group: 'todo',
            order: 1,
            allowed: { destinations: ['in_progress', 'done'], reorder: true },
            actions: [
              { key: 'edit', label: 'Edit', type: 'custom' },
            ],
          },
          {
            id: 102,
            title: 'API Specs',
            description: 'Write OpenAPI docs',
            values: { assignee: 'Bob' },
            group: 'todo',
            order: 2,
            allowed: { destinations: ['in_progress'], reorder: true },
          },
        ],
      },
      {
        key: 'in_progress',
        value: 'in_progress',
        label: 'In Progress',
        meta: {},
        metric: 3,
        pagination: { page: 1, perPage: 10, lastPage: 1, hasMore: false },
        cards: [
          {
            id: 103,
            title: 'Backend Controller',
            description: 'Implement Kanban mutation endpoints',
            values: { assignee: 'Charlie' },
            group: 'in_progress',
            order: 1,
            allowed: { destinations: ['todo', 'done'], reorder: true },
          },
        ],
      },
      {
        key: 'done',
        value: 'done',
        label: 'Completed',
        meta: {},
        metric: 0,
        pagination: { page: 1, perPage: 10, lastPage: 1, hasMore: false },
        cards: [],
      },
    ],
  });

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('renders columns with backend metrics and metadata', () => {
    const payload = createBoardPayload();
    const { container } = render(<KanbanBoard kanban={payload} />);

    expect(container.querySelector('[data-test="kanban-board"]')).not.toBeNull();
    expect(container.querySelector('[data-test="kanban-column-todo"]')).not.toBeNull();
    expect(container.querySelector('[data-test="kanban-column-in_progress"]')).not.toBeNull();
    expect(container.querySelector('[data-test="kanban-column-done"]')).not.toBeNull();

    expect(container.textContent).toContain('To Do');
    expect(container.textContent).toContain('In Progress');
    expect(container.textContent).toContain('Completed');

    const todoColumn = container.querySelector('[data-test="kanban-column-todo"]')!;
    expect(todoColumn.querySelector('[data-test="column-metric"]')?.textContent).toBe('11');
    expect(todoColumn.querySelector('[data-test="col-meta-priority"]')?.textContent).toBe('high');
  });

  it('renders cards with title, description, metadata tags, and actions', () => {
    const payload = createBoardPayload();
    const { container } = render(<KanbanBoard kanban={payload} />);

    const card = container.querySelector('[data-test="kanban-card-101"]')!;
    expect(card).not.toBeNull();
    expect(card.textContent).toContain('Design UI');
    expect(card.textContent).toContain('Create wireframes and mockups');
    expect(card.textContent).toContain('Alice');
    expect(card.textContent).toContain('5');
    expect(card.querySelector('button[aria-label="Row actions"]')).not.toBeNull();
  });

  it('locks only the owning lane while a card action menu is open', () => {
    const { container } = render(<KanbanBoard kanban={createBoardPayload()} />);
    const todoLane = container.querySelector<HTMLElement>('[data-test="kanban-column-todo"] [data-test="kanban-card-list"]')!;
    const trigger = container.querySelector('[data-test="kanban-card-101"] [data-test="card-move-trigger"]')!;

    fireEvent.click(trigger);
    expect(todoLane.style.overflowY).toBe('hidden');

    fireEvent.click(trigger);
    expect(todoLane.style.overflowY).toBe('');
  });

  it('renders the compact avatar card and falls back safely for missing content and broken images', () => {
    const payload = createBoardPayload();
    payload.columns[0].cards[0].avatar = '/avatars/alice.png';
    payload.columns[0].cards[1].title = null;
    payload.columns[0].cards[1].description = null;

    const { container } = render(<KanbanBoard kanban={payload} />);
    const firstCard = container.querySelector('[data-test="kanban-card-101"]')!;
    const secondCard = container.querySelector('[data-test="kanban-card-102"]')!;
    const avatar = firstCard.querySelector('img')!;

    expect(avatar.getAttribute('src')).toBe('/avatars/alice.png');
    expect(avatar.getAttribute('alt')).toBe('Design UI avatar');
    fireEvent.error(avatar);
    expect(firstCard.textContent).toContain('DU');
    expect(secondCard.textContent).toContain('Card 102');
    expect(secondCard.querySelector('img')).toBeNull();
  });

  it('emits an avatar-column interaction without clicking or dragging the card', () => {
    const payload = createBoardPayload();
    payload.avatarColumn = {
      attribute: 'assignee_avatar',
      label: 'Assignee',
      type: 'image',
      sortable: false,
      toggleable: false,
      visible: true,
      alignment: 'left',
      meta: {},
      editor: { enabled: false, type: 'image-url', emit: 'edit-assignee' },
    };
    payload.columns[0].cards[0].avatar = '/avatars/alice.png';
    payload.columns[0].cards[0]._column_editing = {
      assignee_avatar: { enabled: false, type: 'image-url', emit: 'edit-assignee' },
    };
    const table = makeTableDefinition({ name: 'projects', kanban: payload });
    const onCardColumnClick = vi.fn();
    const onCardClick = vi.fn();

    const { container } = render(
      <KanbanBoard
        kanban={payload}
        table={table}
        onCardColumnClick={onCardColumnClick}
        onCardClick={onCardClick}
      />,
    );

    fireEvent.click(container.querySelector('[data-test="editable-assignee_avatar"]')!);

    expect(onCardColumnClick).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'edit-assignee',
        cardId: 101,
        columnId: 'todo',
        attribute: 'assignee_avatar',
      }),
    );
    expect(onCardClick).not.toHaveBeenCalled();
  });

  it('submits avatar assignee changes through Inertia', async () => {
    resolveInertiaVisit();

    const payload = createBoardPayload();
    payload.avatarColumn = {
      attribute: 'assignee_id',
      label: 'Assignee',
      type: 'image',
      sortable: false,
      toggleable: false,
      visible: true,
      alignment: 'left',
      meta: {},
      editor: null,
    };
    payload.columns[0].cards[0].avatar = '/avatars/alice.png';
    payload.columns[0].cards[0].values = { ...payload.columns[0].cards[0].values, assignee_id: 1 };
    payload.columns[0].cards[0]._column_editing = {
      assignee_id: {
        enabled: true,
        authorized: true,
        type: 'select',
        persisted: true,
        endpoint: '/zonvoir-table/columns/update',
        options: { 1: 'Alice', 2: 'Bob' },
      },
    };

    const table = makeTableDefinition({ name: 'projects', kanban: payload });
    const onCardColumnUpdated = vi.fn();
    const { container } = render(
      <KanbanBoard kanban={payload} table={table} onCardColumnUpdated={onCardColumnUpdated} />,
    );

    fireEvent.click(container.querySelector('[data-test="editable-assignee_id"]')!);
    await waitFor(() => expect(document.querySelector('[data-test="editable-option-2"]')).not.toBeNull());
    fireEvent.click(document.querySelector<HTMLButtonElement>('[data-test="editable-option-2"]')!);

    await waitFor(() =>
      expect(router.visit).toHaveBeenCalledWith(
        '/zonvoir-table/columns/update',
        expect.objectContaining({
          method: 'post',
          preserveScroll: true,
          preserveState: 'errors',
          data: expect.objectContaining({ column: 'assignee_id', source: 'kanban', value: '2' }),
        }),
      ),
    );
    expect(container.querySelector('[data-test="kanban-card-101"] img')?.getAttribute('src')).toBe('/avatars/alice.png');
    expect(onCardColumnUpdated).not.toHaveBeenCalled();
  });

  it('submits column-backed card titles and descriptions through Inertia', async () => {
    resolveInertiaVisit();

    const payload = createBoardPayload();
    payload.displayAttributes = { title: 'task_name', description: 'details', avatar: null };
    payload.titleColumn = {
      attribute: 'task_name', label: 'Title', type: 'text', sortable: false,
      toggleable: false, visible: true, alignment: 'left', meta: {}, editor: null,
    };
    payload.descriptionColumn = {
      attribute: 'details', label: 'Description', type: 'text', sortable: false,
      toggleable: false, visible: true, alignment: 'left', meta: {}, editor: null,
    };
    payload.columns[0].cards[0].values = {
      ...payload.columns[0].cards[0].values,
      task_name: 'Design UI',
      details: 'Create wireframes and mockups',
    };
    payload.columns[0].cards[0]._column_editing = {
      task_name: {
        enabled: true, authorized: true, type: 'text', persisted: true,
        endpoint: '/zonvoir-table/columns/update',
      },
      details: {
        enabled: true, authorized: true, type: 'textarea', persisted: true,
        endpoint: '/zonvoir-table/columns/update',
      },
    };

    const table = makeTableDefinition({ name: 'projects', kanban: payload });
    const { container } = render(<KanbanBoard kanban={payload} table={table} />);

    fireEvent.click(container.querySelector('[data-test="kanban-card-101"] [data-test="editable-task_name"]')!);
    await waitFor(() => expect(document.querySelector('[data-test="editable-input"]')).not.toBeNull());
    const titleInput = document.querySelector<HTMLInputElement>('[data-test="editable-input"]')!;
    expect(titleInput.parentElement?.classList.contains('text-sm')).toBe(true);
    expect(titleInput.parentElement?.classList.contains('font-medium')).toBe(true);
    expect(titleInput.parentElement?.classList.contains('leading-5')).toBe(true);
    fireEvent.change(titleInput, { target: { value: 'Updated title' } });
    fireEvent.keyDown(titleInput, { key: 'Enter' });

    await waitFor(() =>
      expect(router.visit).toHaveBeenCalledWith(
        '/zonvoir-table/columns/update',
        expect.objectContaining({
          data: expect.objectContaining({ column: 'task_name', value: 'Updated title' }),
        }),
      ),
    );

    fireEvent.click(container.querySelector('[data-test="kanban-card-101"] [data-test="editable-details"]')!);
    await waitFor(() => expect(document.querySelector('[data-test="editable-textarea"]')).not.toBeNull());
    const descriptionInput = document.querySelector<HTMLTextAreaElement>('[data-test="editable-textarea"]')!;
    fireEvent.change(descriptionInput, { target: { value: 'Updated description' } });
    fireEvent.click(document.querySelector<HTMLButtonElement>('[data-test="editable-save"]')!);
    await waitFor(() => expect(router.visit).toHaveBeenCalledTimes(2));
    expect(router.visit).toHaveBeenLastCalledWith(
      '/zonvoir-table/columns/update',
      expect.objectContaining({
        data: expect.objectContaining({ column: 'details', value: 'Updated description' }),
      }),
    );

    expect(container.querySelector('[data-test="kanban-card-101"]')?.textContent).toContain('Create wireframes and mockups');
    expect(container.querySelector('[data-test="card-meta-task_name"]')).toBeNull();
    expect(container.querySelector('[data-test="card-meta-details"]')).toBeNull();
  });

  it('emits editable card errors without rendering the message inside the card', async () => {
    vi.mocked(router.visit).mockImplementation((_url, options) => {
      const callbacks = options as {
        onError?: (errors: Record<string, string>) => void;
        onFinish?: () => void;
      };
      callbacks.onError?.({ value: 'The Title field must not be greater than 1 character.' });
      callbacks.onFinish?.();
    });

    const payload = createBoardPayload();
    payload.displayAttributes = { title: 'task_name', description: null, avatar: null };
    payload.titleColumn = {
      attribute: 'task_name', label: 'Title', type: 'text', sortable: false,
      toggleable: false, visible: true, alignment: 'left', meta: {}, editor: null,
    };
    payload.columns[0].cards[0].values = { task_name: 'A' };
    payload.columns[0].cards[0]._column_editing = {
      task_name: {
        enabled: true, authorized: true, type: 'text', persisted: true,
        endpoint: '/zonvoir-table/columns/update',
      },
    };

    const table = makeTableDefinition({ name: 'projects', kanban: payload });
    const onEditError = vi.fn();
    const { container } = render(<KanbanBoard kanban={payload} table={table} onEditError={onEditError} />);

    fireEvent.click(container.querySelector('[data-test="kanban-card-101"] [data-test="editable-task_name"]')!);
    const input = document.querySelector<HTMLInputElement>('[data-test="editable-input"]')!;
    fireEvent.change(input, { target: { value: 'AB' } });
    fireEvent.keyDown(input, { key: 'Enter' });

    await waitFor(() =>
      expect(onEditError).toHaveBeenCalledWith('The Title field must not be greater than 1 character.'),
    );
    expect(container.querySelector('[data-test="kanban-card-101"] [role="alert"]')?.textContent).toContain('must not be greater');
    expect(input.getAttribute('aria-invalid')).toBe('true');
  });

  it('refreshes the board through Inertia after an editable group change', async () => {
    resolveInertiaVisit();
    const payload = createBoardPayload();
    payload.cardColumns = [{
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
    payload.columns[0].cards[0].values = { status: 'todo' };
    payload.columns[0].cards[0]._column_editing = {
      status: {
        enabled: true,
        authorized: true,
        type: 'select',
        persisted: true,
        endpoint: '/zonvoir-table/columns/update',
        options: { todo: 'To Do', done: 'Done' },
      },
    };
    const table = makeTableDefinition({ name: 'projects', kanban: payload });
    const onCardColumnUpdated = vi.fn();
    const { container } = render(
      <KanbanBoard kanban={payload} table={table} onCardColumnUpdated={onCardColumnUpdated} />,
    );

    fireEvent.click(container.querySelector('[data-test="kanban-card-101"] [data-test="editable-status"]')!);
    await waitFor(() => expect(document.querySelector('[data-test="editable-option-done"]')).not.toBeNull());
    fireEvent.click(document.querySelector<HTMLButtonElement>('[data-test="editable-option-done"]')!);

    await waitFor(() =>
      expect(router.visit).toHaveBeenCalledWith(
        '/zonvoir-table/columns/update',
        expect.objectContaining({
          data: expect.objectContaining({ column: 'status', source: 'kanban', value: 'done' }),
        }),
      ),
    );
    expect(container.querySelector('[data-test="kanban-column-todo"] [data-test="kanban-card-101"]')).not.toBeNull();
    expect(container.querySelector('[data-test="kanban-column-done"] [data-test="kanban-card-101"]')).toBeNull();
    expect(onCardColumnUpdated).not.toHaveBeenCalled();
  });

  it('refreshes a bound card title through Inertia', async () => {
    resolveInertiaVisit();
    const payload = createBoardPayload();
    payload.displayAttributes = { title: 'first_name', description: null, avatar: null };
    payload.cardColumns = [{
      attribute: 'first_name',
      label: 'Name',
      type: 'text',
      sortable: false,
      toggleable: true,
      visible: true,
      alignment: 'left',
      meta: {},
      editor: null,
    }];
    payload.columns[0].cards[0].values = { first_name: 'Design UI' };
    payload.columns[0].cards[0]._column_editing = {
      first_name: {
        enabled: true,
        authorized: true,
        type: 'text',
        persisted: true,
        endpoint: '/zonvoir-table/columns/update',
      },
    };
    const table = makeTableDefinition({ name: 'projects', kanban: payload });
    const { container } = render(<KanbanBoard kanban={payload} table={table} />);

    fireEvent.click(container.querySelector('[data-test="kanban-card-101"] [data-test="editable-first_name"]')!);
    await waitFor(() => expect(document.querySelector('[data-test="editable-input"]')).not.toBeNull());
    const input = document.querySelector<HTMLInputElement>('[data-test="editable-input"]')!;
    fireEvent.change(input, { target: { value: 'A' } });
    fireEvent.keyDown(input, { key: 'Enter' });

    await waitFor(() =>
      expect(router.visit).toHaveBeenCalledWith(
        '/zonvoir-table/columns/update',
        expect.objectContaining({
          data: expect.objectContaining({ column: 'first_name', value: 'A' }),
        }),
      ),
    );
    expect(container.querySelector('[data-test="kanban-card-101"]')?.getAttribute('aria-label')).toBe('Design UI');
  });

  it('refreshes a card badge value and color through Inertia when edited', async () => {
    resolveInertiaVisit();
    const payload = createBoardPayload();
    payload.groupBy = 'stage';
    payload.cardColumns = [{
      attribute: 'status',
      label: 'Status',
      type: 'badge',
      sortable: false,
      toggleable: true,
      visible: true,
      alignment: 'left',
      meta: {
        colors: { active: 'green', inactive: 'red' },
      },
      editor: null,
    }];
    payload.columns[0].cards[0].values = { status: 'inactive' };
    payload.columns[0].cards[0]._column_editing = {
      status: {
        enabled: true,
        authorized: true,
        type: 'select',
        persisted: true,
        endpoint: '/zonvoir-table/columns/update',
        options: { active: 'Active', inactive: 'Inactive' },
      },
    };
    const table = makeTableDefinition({
      name: 'employees',
      meta: { table: 'App\\Tables\\EmployeesTable' },
      kanban: payload,
    });
    const onCardColumnUpdated = vi.fn();
    const { container } = render(
      <KanbanBoard kanban={payload} table={table} onCardColumnUpdated={onCardColumnUpdated} />,
    );

    expect(container.querySelector('[data-test="card-meta-status"]')?.textContent).toContain('inactive');

    fireEvent.click(container.querySelector('[data-test="kanban-card-101"] [data-test="editable-status"]')!);
    await waitFor(() => expect(document.querySelector('[data-test="editable-option-active"]')).not.toBeNull());
    fireEvent.click(document.querySelector<HTMLButtonElement>('[data-test="editable-option-active"]')!);

    await waitFor(() =>
      expect(router.visit).toHaveBeenCalledWith(
        '/zonvoir-table/columns/update',
        expect.objectContaining({
          data: expect.objectContaining({ column: 'status', value: 'active' }),
        }),
      ),
    );
    expect(container.querySelector('[data-test="card-meta-status"]')?.textContent).toContain('inactive');
    expect(onCardColumnUpdated).not.toHaveBeenCalled();
  });

  it('emits a cancellable card-click before visiting the resolved row URL', async () => {
    const payload = createBoardPayload();
    payload.columns[0].cards[0]._url = {
      url: '/projects/101',
      preserveScroll: true,
      preserveState: false,
    };

    const onCardClick = vi.fn();
    const { container, unmount } = render(<KanbanBoard kanban={payload} onCardClick={onCardClick} />);
    fireEvent.click(container.querySelector('[data-test="kanban-card-101"]')!);

    expect(onCardClick).toHaveBeenCalledWith(
      expect.objectContaining({
        cardId: 101,
        columnId: 'todo',
        url: payload.columns[0].cards[0]._url,
      }),
    );
    await waitFor(() =>
      expect(router.visit).toHaveBeenCalledWith(
        '/projects/101',
        expect.objectContaining({
          preserveScroll: true,
          preserveState: false,
        }),
      ),
    );
    unmount();

    vi.mocked(router.visit).mockClear();
    const { container: customContainer } = render(
      <KanbanBoard
        kanban={payload}
        onCardClick={(clickPayload: KanbanCardClickPayload) => clickPayload.event.preventDefault()}
      />,
    );
    fireEvent.click(customContainer.querySelector('[data-test="kanban-card-101"]')!);
    expect(router.visit).not.toHaveBeenCalled();
  });

  it('waits for a committed history update before navigating to a card URL', async () => {
    const payload = createBoardPayload();
    payload.displayAttributes = { title: 'title', description: null, avatar: null };
    payload.columns[0].cards[0]._url = '/projects/101';
    let finishHistoryUpdate: (() => void) | undefined;
    vi.mocked(router.replace).mockImplementationOnce((options) => {
      finishHistoryUpdate = () => (options as { onFinish?: () => void }).onFinish?.();
    });
    const boardRef = createRef<KanbanBoardRef>();
    const { container } = render(<KanbanBoard ref={boardRef} kanban={payload} />);
    const titleColumn = {
      attribute: 'title', label: 'Title', type: 'text', sortable: false,
      toggleable: true, visible: true, alignment: 'left', meta: {}, editor: null,
    } as TableColumn;

    act(() => {
      boardRef.current!.updateCard(101, titleColumn, 'Renamed');
    });
    fireEvent.click(container.querySelector('[data-test="kanban-card-101"]')!);

    await waitFor(() => expect(router.replace).toHaveBeenCalledTimes(1));
    expect(router.visit).not.toHaveBeenCalled();

    finishHistoryUpdate?.();
    await waitFor(() => expect(router.visit).toHaveBeenCalledWith('/projects/101', expect.anything()));
  });

  it('does not click or navigate after a card drag or from an action control', () => {
    const payload = createBoardPayload();
    payload.columns[0].cards[0]._url = '/projects/101';
    const onCardClick = vi.fn();
    const { container } = render(<KanbanBoard kanban={payload} onCardClick={onCardClick} />);
    const card = container.querySelector('[data-test="kanban-card-101"]')!;

    fireEvent.dragStart(card);
    fireEvent.dragEnd(card);
    fireEvent.click(card);
    expect(router.visit).not.toHaveBeenCalled();

    fireEvent.click(card.querySelector('[data-test="card-move-trigger"]')!);
    expect(onCardClick).not.toHaveBeenCalled();
  });

  it('renders empty state for columns with no cards', () => {
    const payload = createBoardPayload();
    const { container } = render(<KanbanBoard kanban={payload} />);

    const doneColumn = container.querySelector('[data-test="kanban-column-done"]')!;
    expect(doneColumn.querySelector('[data-test="kanban-empty-state"]')).not.toBeNull();
    expect(doneColumn.textContent).toContain('No cards in this column');
  });

  it('renders the configured empty state inside an empty column', () => {
    const payload = createBoardPayload();
    payload.emptyState = {
      title: 'No employees found',
      message: 'Try adjusting your search or filters.',
      icon: 'heroicons:user-group',
      action: {
        key: 'create-employee',
        label: 'Create employee',
        type: 'link',
        url: { url: '/employees/create' },
      },
    };

    const { container } = render(<KanbanBoard kanban={payload} />);
    const doneColumn = container.querySelector('[data-test="kanban-column-done"]')!;
    const emptyState = doneColumn.querySelector('[data-test="kanban-empty-state"]')!;

    expect(emptyState.textContent).toContain('No employees found');
    expect(emptyState.textContent).toContain('Try adjusting your search or filters.');
    expect(emptyState.querySelector('a')?.getAttribute('href')).toBe('/employees/create');
    expect(container.querySelector('[data-test="kanban-board-columns"]')).not.toBeNull();
    expect(container.querySelector('[data-test="kanban-card-101"]')).not.toBeNull();
  });

  it('renders load more button for columns with hasMore true and emits load-more', () => {
    const payload = createBoardPayload();
    payload.paginationMode = 'load-more';
    const onLoadMore = vi.fn();
    const { container } = render(
      <KanbanBoard kanban={payload} autoVisit={false} onLoadMore={onLoadMore} />,
    );

    const todoColumn = container.querySelector('[data-test="kanban-column-todo"]')!;
    const loadMoreBtn = todoColumn.querySelector('[data-test="kanban-load-more"]')!;
    expect(loadMoreBtn).not.toBeNull();
    expect(loadMoreBtn.textContent).toContain('Load more');

    const inProgressColumn = container.querySelector('[data-test="kanban-column-in_progress"]')!;
    expect(inProgressColumn.querySelector('[data-test="kanban-load-more"]')).toBeNull();

    fireEvent.click(loadMoreBtn);
    expect(onLoadMore).toHaveBeenCalledWith({ column: 'todo', page: 2 });
  });

  it('uses infinite scrolling by default and loads the next column page when visible', () => {
    let observerCallback: IntersectionObserverCallback | undefined;
    const observe = vi.fn();

    vi.stubGlobal('IntersectionObserver', class IntersectionObserverMock {
      constructor(callback: IntersectionObserverCallback) {
        observerCallback = callback;
      }

      observe = observe;
      disconnect = vi.fn();
      unobserve = vi.fn();
      takeRecords = vi.fn(() => []);
      root = null;
      rootMargin = '';
      thresholds = [];
    });

    const payload = createBoardPayload();
    const onLoadMore = vi.fn();
    const { container } = render(
      <KanbanBoard kanban={payload} autoVisit={false} onLoadMore={onLoadMore} />,
    );

    const todoColumn = container.querySelector('[data-test="kanban-column-todo"]')!;
    expect(todoColumn.querySelector('[data-test="kanban-infinite-scroll-sentinel"]')).not.toBeNull();
    expect(todoColumn.querySelector('[data-test="kanban-load-more"]')).toBeNull();
    expect(observe).toHaveBeenCalled();

    act(() => {
      observerCallback?.(
        [{ isIntersecting: true } as IntersectionObserverEntry],
        {} as IntersectionObserver,
      );
    });

    expect(onLoadMore).toHaveBeenCalledWith({ column: 'todo', page: 2 });
  });

  it('moves card to valid destination via accessible non-drag dropdown', async () => {
    const payload = createBoardPayload();
    resolveInertiaVisit();
    const onCardMove = vi.fn();

    const { container } = render(<KanbanBoard kanban={payload} onCardMove={onCardMove} />);

    const card = container.querySelector('[data-test="kanban-card-101"]')!;
    fireEvent.click(card.querySelector('[data-test="card-move-trigger"]')!);

    const moveToInProgress = document.body.querySelector<HTMLElement>('[data-test="move-to-in_progress"]')!;
    expect(moveToInProgress).not.toBeNull();
    fireEvent.click(moveToInProgress);

    await waitFor(() => expect(onCardMove).toHaveBeenCalled());

    expect(container.querySelector('[data-test="kanban-column-in_progress"]')?.textContent).toContain('Design UI');
    expect(onCardMove).toHaveBeenCalledWith(
      expect.objectContaining({
        cardId: 101,
        fromColumn: 'todo',
        toColumn: 'in_progress',
      }),
    );
    expect(router.visit).toHaveBeenCalledWith(
      '/zonvoir-table/kanban/move',
      expect.objectContaining({
        method: 'post',
        data: {
          table: 'App\\Tables\\ProjectsTable',
          name: 'projects',
          id: 101,
          destination: 'in_progress',
        },
        preserveState: 'errors',
        preserveScroll: true,
      }),
    );
  });

  it('does not reload metrics automatically when autoVisit is disabled', async () => {
    const payload = createBoardPayload();
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => ({ ok: true, card: { id: 101, title: 'Design UI', group: 'in_progress' } }),
    } as Response);
    const onCardMove = vi.fn();

    const { container } = render(
      <KanbanBoard kanban={payload} autoVisit={false} onCardMove={onCardMove} />,
    );

    fireEvent.click(container.querySelector('[data-test="kanban-card-101"] [data-test="card-move-trigger"]')!);
    fireEvent.click(document.body.querySelector<HTMLElement>('[data-test="move-to-in_progress"]')!);

    await waitFor(() => expect(onCardMove).toHaveBeenCalled());
    expect(router.visit).not.toHaveBeenCalled();
    expect(fetchSpy).toHaveBeenCalled();
  });

  it('reorders cards via accessible keyboard move buttons', async () => {
    const payload = createBoardPayload();
    vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => ({ ok: true }),
    } as Response);
    const onCardReorder = vi.fn();

    const { container } = render(<KanbanBoard kanban={payload} onCardReorder={onCardReorder} />);

    const card102 = container.querySelector('[data-test="kanban-card-102"]')!;
    fireEvent.click(card102.querySelector('[data-test="card-move-trigger"]')!);

    const moveUpBtn = document.body.querySelector<HTMLElement>('[data-test="move-card-up"]')!;
    expect(moveUpBtn).not.toBeNull();
    fireEvent.click(moveUpBtn);

    await waitFor(() => expect(onCardReorder).toHaveBeenCalled());
    expect(onCardReorder).toHaveBeenCalledWith({
      column: 'todo',
      ids: [102, 101],
    });
  });

  it('displays error banner and rolls back when card move fails', async () => {
    const payload = createBoardPayload();
    vi.mocked(router.visit).mockImplementation((_url, options) => {
      const callbacks = options as {
        onError?: (errors: Record<string, string>) => void;
        onFinish?: () => void;
      };
      callbacks.onError?.({ destination: 'Cannot move card to this column' });
      callbacks.onFinish?.();
    });

    const { container } = render(<KanbanBoard kanban={payload} />);

    const card = container.querySelector('[data-test="kanban-card-101"]')!;
    fireEvent.click(card.querySelector('[data-test="card-move-trigger"]')!);

    const moveToInProgress = document.body.querySelector<HTMLElement>('[data-test="move-to-in_progress"]')!;
    expect(moveToInProgress).not.toBeNull();
    fireEvent.click(moveToInProgress);

    await waitFor(() => expect(container.querySelector('[data-test="kanban-error-banner"]')).not.toBeNull());
    expect(container.querySelector('[data-test="kanban-error-banner"]')?.textContent).toContain('Cannot move card to this column');
    expect(container.querySelector('[data-test="kanban-column-todo"]')?.textContent).toContain('Design UI');

    fireEvent.click(container.querySelector('[data-test="kanban-error-banner"] button')!);
    expect(container.querySelector('[data-test="kanban-error-banner"]')).toBeNull();
  });

  it('renders accessibility regions and ARIA attributes', () => {
    const payload = createBoardPayload();
    const { container } = render(<KanbanBoard kanban={payload} />);

    expect(container.querySelector('[role="region"][aria-label="Kanban board"]')).not.toBeNull();

    const todoCol = container.querySelector('[data-test="kanban-column-todo"]')!;
    expect(todoCol.getAttribute('role')).toBe('region');
    expect(todoCol.getAttribute('aria-label')).toBe('To Do column, metric 11');

    const card = container.querySelector('[data-test="kanban-card-101"]')!;
    expect(card.getAttribute('role')).toBe('article');
    expect(card.getAttribute('aria-label')).toBe('Design UI');

    const liveRegion = container.querySelector('[role="status"][aria-live="polite"]');
    expect(liveRegion).not.toBeNull();
  });

  it('supports custom render slots: header, card, empty, footer', () => {
    const payload = createBoardPayload();
    const { container } = render(
      <KanbanBoard
        kanban={payload}
        renderHeader={({ column }) => <div className="custom-header">{column.label} Custom</div>}
        renderCard={({ card }) => <div className="custom-card">{card.title} Custom Card</div>}
        renderEmpty={() => <div className="custom-empty">Custom empty message</div>}
        renderFooter={() => <div className="custom-footer">Custom footer</div>}
      />,
    );

    expect(container.querySelector('.custom-header')?.textContent).toBe('To Do Custom');
    expect(container.querySelector('.custom-card')?.textContent).toBe('Design UI Custom Card');
    expect(container.querySelector('.custom-empty')?.textContent).toBe('Custom empty message');
    expect(container.querySelector('.custom-footer')?.textContent).toBe('Custom footer');
  });

  it('supports drag-and-drop on custom card slot using onDragStart', async () => {
    const payload = createBoardPayload();
    resolveInertiaVisit();

    const { container } = render(
      <KanbanBoard
        kanban={payload}
        renderCard={({ card, draggable, onDragStart }) => (
          <div
            className="custom-drag-card"
            draggable={draggable}
            onDragStart={onDragStart}
          >
            {card.title}
          </div>
        )}
      />,
    );

    const customCard = container.querySelector('.custom-drag-card')!;
    expect(customCard).not.toBeNull();
    expect(customCard.getAttribute('draggable')).toBe('true');

    const inProgressList = container.querySelector('[data-test="kanban-column-in_progress"] [data-test="kanban-card-list"]')!;
    const store: Record<string, string> = {};
    const dataTransfer = {
      setData: vi.fn((format: string, data: string) => {
        store[format] = data;
      }),
      getData: vi.fn((format: string) => store[format] || ''),
      dropEffect: 'move',
      effectAllowed: 'all',
      types: ['text/plain', 'application/x-zonvoir-kanban-card'],
    };

    fireEvent.dragStart(customCard, { dataTransfer });
    expect(dataTransfer.setData).toHaveBeenCalledWith('text/plain', '101');
    expect(dataTransfer.setData).toHaveBeenCalledWith(
      'application/x-zonvoir-kanban-card',
      expect.stringContaining('"sourceColumn":"todo"'),
    );

    fireEvent.dragOver(inProgressList, { dataTransfer });
    await act(async () => {
      fireEvent.drop(inProgressList, { dataTransfer });
    });

    await waitFor(() =>
      expect(router.visit).toHaveBeenCalledWith(
        '/zonvoir-table/kanban/move',
        expect.objectContaining({
          method: 'post',
          data: {
            table: 'App\\Tables\\ProjectsTable',
            name: 'projects',
            id: '101',
            destination: 'in_progress',
          },
        }),
      ),
    );
  });

  it('handles drag-and-drop events on cards and columns', async () => {
    const payload = createBoardPayload();
    resolveInertiaVisit();

    const { container } = render(<KanbanBoard kanban={payload} />);

    const card = container.querySelector('[data-test="kanban-card-101"]')!;
    const inProgressList = container.querySelector('[data-test="kanban-column-in_progress"] [data-test="kanban-card-list"]')!;

    const dataTransfer = {
      setData: vi.fn(),
      getData: vi.fn((format: string) => {
        if (format === 'text/plain') return '101';
        if (format === 'application/x-zonvoir-kanban-card') {
          return JSON.stringify({ id: 101, sourceColumn: 'todo' });
        }
        return '';
      }),
      dropEffect: 'move',
      effectAllowed: 'all',
      types: ['text/plain', 'application/x-zonvoir-kanban-card'],
    };

    fireEvent.dragStart(card, { dataTransfer });
    expect(dataTransfer.setData).toHaveBeenCalledWith('text/plain', '101');

    fireEvent.dragOver(inProgressList, { dataTransfer });
    await act(async () => {
      fireEvent.drop(inProgressList, { dataTransfer });
    });

    await waitFor(() =>
      expect(router.visit).toHaveBeenCalledWith(
        '/zonvoir-table/kanban/move',
        expect.objectContaining({
          method: 'post',
          data: {
            table: 'App\\Tables\\ProjectsTable',
            name: 'projects',
            id: '101',
            destination: 'in_progress',
          },
        }),
      ),
    );
  });

  it('makes the card drop zone fill the remaining column height', () => {
    const { container } = render(<KanbanBoard kanban={createBoardPayload()} />);

    const cardList = container.querySelector(
      '[data-test="kanban-column-in_progress"] [data-test="kanban-card-list"]',
    )!;

    expect(cardList.className.split(/\s+/)).toContain('flex-1');
  });

  it('does not render drag grip icons by default, saving horizontal space', () => {
    const payload = createBoardPayload();
    const { container } = render(<KanbanBoard kanban={payload} />);

    expect(container.querySelector('[data-test="column-drag-handle"]')).toBeNull();

    const card = container.querySelector('[data-test="kanban-card-101"]')!;
    expect(card.querySelector('.cursor-grab.akar-icons\\:drag-vertical')).toBeNull();
  });

  it('renders a single unified 3-dot dropdown when card has both row actions and movement options', () => {
    const payload = createBoardPayload();
    const { container } = render(<KanbanBoard kanban={payload} />);

    const card = container.querySelector('[data-test="kanban-card-101"]')!;
    const actionButtons = card.querySelectorAll('button[aria-label="Row actions"], button[aria-label="Move card"]');
    expect(actionButtons.length).toBe(1);

    const trigger = card.querySelector('[data-test="card-move-trigger"]')!;
    expect(trigger).not.toBeNull();
    fireEvent.click(trigger);

    const menu = document.body;
    expect(menu.textContent).toContain('Edit');
    expect(menu.querySelector('[data-test="move-to-in_progress"]')).not.toBeNull();
    expect(menu.querySelector('[data-test="move-to-done"]')).not.toBeNull();
  });

  it('renders card fields using rich table column components (BadgeColumn, NumberColumn, BooleanColumn)', () => {
    const payload = createBoardPayload();
    payload.groupBy = 'stage';
    payload.columns[0].cards[0].values = {
      status: 'review',
      amount: 4500,
      is_urgent: true,
    };

    const tableDefinition = {
      name: 'projects',
      columns: [
        {
          attribute: 'status',
          label: 'Current Status',
          type: 'badge',
          sortable: true,
          toggleable: true,
          visible: true,
          alignment: 'left',
          meta: {
            colors: { review: 'purple' },
            icons: { review: 'heroicons:eye' },
          },
        },
        {
          attribute: 'amount',
          label: 'Total Budget',
          type: 'numeric',
          sortable: true,
          toggleable: true,
          visible: true,
          alignment: 'right',
          meta: {
            prefix: '$',
            suffix: ' USD',
            thousandsSeparator: ',',
          },
        },
        {
          attribute: 'is_urgent',
          label: 'Urgent',
          type: 'boolean',
          sortable: false,
          toggleable: true,
          visible: true,
          alignment: 'center',
          meta: {
            trueLabel: 'Urgent task',
            falseLabel: 'Standard',
          },
        },
      ],
      rows: [],
      pagination: {} as TableDefinition['pagination'],
      sorting: { column: null, direction: null },
      search: '',
      stickyHeader: false,
      rowSelectionKey: 'id',
      selectable: false,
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
      kanban: payload,
    };

    const { container } = render(
      <KanbanBoard kanban={payload} table={tableDefinition as TableDefinition} />,
    );

    const card = container.querySelector('[data-test="kanban-card-101"]')!;

    const statusField = card.querySelector('[data-test="card-meta-status"]')!;
    expect(statusField).not.toBeNull();
    expect(statusField.textContent).toContain('review');

    const amountField = card.querySelector('[data-test="card-meta-amount"]')!;
    expect(amountField).not.toBeNull();
    expect(amountField.textContent).toContain('Total Budget');
    expect(amountField.textContent).toContain('$4,500 USD');

    const urgentField = card.querySelector('[data-test="card-meta-is_urgent"]')!;
    expect(urgentField).not.toBeNull();
    expect(urgentField.textContent).toContain('Urgent task');
  });
});
