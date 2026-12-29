import { router } from '@inertiajs/react';
import { fireEvent, render, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import EditableValue from '../src/components/EditableValue';
import type { TableColumn, TableRow } from '../src/types/table';
import { installTableTestHooks } from './tableTestUtils';

installTableTestHooks();

const column = (editor: TableColumn['editor']): TableColumn => ({
  attribute: 'status',
  label: 'Status',
  type: 'badge',
  sortable: false,
  toggleable: true,
  visible: true,
  alignment: 'left',
  meta: {},
  editor,
});

describe('EditableValue', () => {
  it('emits custom interactions without opening the built-in editor', () => {
    const row: TableRow = { id: 10, status: 'draft' };
    const onInteraction = vi.fn();

    const { container } = render(
      <EditableValue
        column={column({ enabled: false, type: 'select', emit: 'edit-status' })}
        row={row}
        onInteraction={onInteraction}
      >
        Draft
      </EditableValue>,
    );

    fireEvent.click(container.querySelector('[data-test="editable-status"]')!);

    expect(onInteraction).toHaveBeenCalledTimes(1);
    expect(document.querySelector('[data-test="editable-select-popover"]')).toBeNull();
  });

  it('submits Kanban edits through Inertia and relies on refreshed page props', async () => {
    vi.mocked(router.visit).mockImplementation((_url, options) => {
      const callbacks = options as { onSuccess?: () => void; onFinish?: () => void };
      callbacks.onSuccess?.();
      callbacks.onFinish?.();
    });

    const onUpdated = vi.fn();
    const row: TableRow = {
      id: 10,
      _primary_key: 10,
      status: 'draft',
      _column_editing: {
        status: {
          enabled: true,
          authorized: true,
          type: 'select',
          persisted: true,
          endpoint: '/zonvoir-table/columns/update',
          options: { draft: 'Draft', done: 'Done' },
        },
      },
    };

    const { container } = render(
      <EditableValue
        column={column(null)}
        row={row}
        tableClass="App\Tables\TasksTable"
        tableName="tasks"
        source="kanban"
        onUpdated={onUpdated}
      >
        Draft
      </EditableValue>,
    );

    fireEvent.click(container.querySelector('[data-test="editable-status"]')!);

    await waitFor(() => expect(document.querySelector('[data-test="editable-option-done"]')).not.toBeNull());
    const doneOption = document.querySelector<HTMLButtonElement>('[data-test="editable-option-done"]')!;
    expect(document.querySelector('[data-test="editable-select-popover"] input[type="checkbox"]')).toBeNull();
    expect(document.querySelector('[data-test="editable-option-draft"]')?.getAttribute('role')).toBe('menuitemradio');
    expect(document.querySelector('[data-test="editable-option-draft"]')?.getAttribute('aria-checked')).toBe('true');
    expect(document.querySelector('[data-test="editable-option-done"]')?.getAttribute('aria-checked')).toBe('false');
    fireEvent.click(doneOption);

    await waitFor(() =>
      expect(router.visit).toHaveBeenCalledWith(
        '/zonvoir-table/columns/update',
        expect.objectContaining({
          method: 'post',
          preserveScroll: true,
          preserveState: 'errors',
          data: expect.objectContaining({
            column: 'status',
            source: 'kanban',
            value: 'done',
          }),
        }),
      ),
    );
    await waitFor(() => expect(document.querySelector('[data-test="editable-select-popover"]')).toBeNull());
    expect(row.status).toBe('draft');
    expect(onUpdated).not.toHaveBeenCalled();
  });

  it('uses JSON and emits a local update when autoVisit is disabled', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => ({ ok: true }),
    } as Response);
    const onUpdated = vi.fn();

    const { container } = render(
      <EditableValue
        column={column(null)}
        row={{
          id: 10,
          status: 'draft',
          _column_editing: {
            status: {
              enabled: true,
              authorized: true,
              type: 'select',
              persisted: true,
              endpoint: '/zonvoir-table/columns/update',
              options: { draft: 'Draft', done: 'Done' },
            },
          },
        }}
        tableClass="App\Tables\TasksTable"
        autoVisit={false}
        onUpdated={onUpdated}
      >
        Draft
      </EditableValue>,
    );

    fireEvent.click(container.querySelector('[data-test="editable-status"]')!);
    await waitFor(() => expect(document.querySelector('[data-test="editable-option-done"]')).not.toBeNull());
    fireEvent.click(document.querySelector<HTMLButtonElement>('[data-test="editable-option-done"]')!);

    await waitFor(() =>
      expect(fetchSpy).toHaveBeenCalledWith(
        '/zonvoir-table/columns/update',
        expect.objectContaining({ method: 'POST', credentials: 'same-origin' }),
      ),
    );
    expect(router.visit).not.toHaveBeenCalled();
    await waitFor(() => expect(onUpdated).toHaveBeenCalledWith({ value: 'done', previousValue: 'draft' }));
  });

  it('emits validation errors returned by an Inertia Kanban update', async () => {
    vi.mocked(router.visit).mockImplementation((_url, options) => {
      const callbacks = options as {
        onError?: (errors: Record<string, string>) => void;
        onFinish?: () => void;
      };
      callbacks.onError?.({ value: 'The selected Status is invalid.' });
      callbacks.onFinish?.();
    });
    const onError = vi.fn();
    const onUpdated = vi.fn();

    const { container } = render(
      <EditableValue
        column={column(null)}
        row={{
          id: 10,
          status: 'draft',
          _column_editing: {
            status: {
              enabled: true,
              authorized: true,
              type: 'select',
              persisted: true,
              endpoint: '/zonvoir-table/columns/update',
              options: { draft: 'Draft', done: 'Done' },
            },
          },
        }}
        tableClass="App\Tables\TasksTable"
        source="kanban"
        onError={onError}
        onUpdated={onUpdated}
      >
        Draft
      </EditableValue>,
    );

    fireEvent.click(container.querySelector('[data-test="editable-status"]')!);
    await waitFor(() => expect(document.querySelector('[data-test="editable-option-done"]')).not.toBeNull());
    fireEvent.click(document.querySelector<HTMLButtonElement>('[data-test="editable-option-done"]')!);

    await waitFor(() => expect(onError).toHaveBeenCalledWith('The selected Status is invalid.'));
    expect(document.querySelector('[data-test="editable-select-popover"]')).not.toBeNull();
    expect(onUpdated).not.toHaveBeenCalled();
  });

  it('closes a single-select without requesting an update when its current value is chosen', async () => {
    const onUpdated = vi.fn();

    const { container } = render(
      <EditableValue
        column={{
          ...column(null),
          meta: { colors: { draft: 'amber', done: 'green' } },
        }}
        row={{
          id: 10,
          status: 'draft',
          _column_editing: {
            status: {
              enabled: true,
              authorized: true,
              type: 'select',
              persisted: true,
              endpoint: '/zonvoir-table/columns/update',
              options: { draft: 'Draft label', done: 'Done label' },
            },
          },
        }}
        tableClass="App\Tables\TasksTable"
        source="kanban"
        onUpdated={onUpdated}
      >
        Draft
      </EditableValue>,
    );

    fireEvent.click(container.querySelector('[data-test="editable-status"]')!);
    await waitFor(() => expect(document.querySelector('[data-test="editable-option-draft"]')).not.toBeNull());
    expect(document.querySelector('[data-test="editable-option-draft"]')?.textContent).toContain('Draft label');
    fireEvent.click(document.querySelector<HTMLButtonElement>('[data-test="editable-option-draft"]')!);

    await waitFor(() => expect(document.querySelector('[data-test="editable-select-popover"]')).toBeNull());
    expect(router.visit).not.toHaveBeenCalled();
    expect(onUpdated).not.toHaveBeenCalled();
  });

  it('submits table-cell edits through Inertia and emits validation errors', async () => {
    vi.mocked(router.visit).mockImplementation((_url, options) => {
      const callbacks = options as {
        onError?: (errors: Record<string, string>) => void;
        onFinish?: () => void;
      };
      callbacks.onError?.({ value: 'The Name field must not be greater than 1 character.' });
      callbacks.onFinish?.();
    });
    const onError = vi.fn();
    const nameColumn: TableColumn = {
      ...column(null),
      attribute: 'first_name',
      label: 'Name',
      type: 'text',
    };
    const row: TableRow = {
      id: 10,
      first_name: 'A',
      _column_editing: {
        first_name: {
          enabled: true,
          authorized: true,
          type: 'text',
          persisted: true,
          endpoint: '/zonvoir-table/columns/update',
        },
      },
    };

    const { container } = render(
      <EditableValue
        column={nameColumn}
        row={row}
        tableClass="App\Tables\UsersTable"
        onError={onError}
      >
        A
      </EditableValue>,
    );

    fireEvent.click(container.querySelector('[data-test="editable-first_name"]')!);
    await waitFor(() => expect(document.querySelector('[data-test="editable-input"]')).not.toBeNull());
    const input = document.querySelector<HTMLInputElement>('[data-test="editable-input"]')!;
    expect(input.classList.contains('border-b')).toBe(false);
    expect(input.classList.contains('w-auto')).toBe(true);
    expect(input.classList.contains('[line-height:inherit]')).toBe(true);
    expect(input.getAttribute('size')).toBe('1');
    expect(input.selectionStart).toBe(1);
    expect(input.selectionEnd).toBe(1);

    fireEvent.change(input, { target: { value: 'AB' } });
    fireEvent.keyDown(input, { key: 'Enter' });

    await waitFor(() => expect(onError).toHaveBeenCalledWith('The Name field must not be greater than 1 character.'));
    expect(router.visit).toHaveBeenCalledWith(
      '/zonvoir-table/columns/update',
      expect.objectContaining({
        method: 'post',
        preserveScroll: true,
        preserveState: 'errors',
        data: expect.objectContaining({
          column: 'first_name',
          source: 'table',
          value: 'AB',
        }),
      }),
    );
    expect(input.getAttribute('aria-invalid')).toBe('true');
    const errorEl = document.querySelector('[data-test="editable-error"]');
    expect(errorEl).not.toBeNull();
    expect(errorEl?.getAttribute('role')).toBe('alert');
    expect(errorEl?.textContent).toContain('The Name field must not be greater than 1 character.');
    expect(input.getAttribute('aria-describedby')).toBe(errorEl?.id);
    expect(document.querySelector('[data-test="editable-input-popover"]')).toBeNull();
    expect(document.querySelector('[data-test="editable-save"]')).toBeNull();
    expect(row.first_name).toBe('A');
  });

  it('cancels text editing with Escape and preserves the original value', async () => {
    const onUpdated = vi.fn();
    const row: TableRow = {
      id: 10,
      name: 'Original',
      _column_editing: {
        name: {
          enabled: true,
          authorized: true,
          type: 'text',
          persisted: true,
          endpoint: '/zonvoir-table/columns/update',
        },
      },
    };

    const { container } = render(
      <EditableValue
        column={{ ...column(null), attribute: 'name', label: 'Name', type: 'text' }}
        row={row}
        tableClass="App\Tables\TasksTable"
        onUpdated={onUpdated}
      >
        Original
      </EditableValue>,
    );

    fireEvent.click(container.querySelector('[data-test="editable-name"]')!);
    await waitFor(() => expect(document.querySelector('[data-test="editable-input"]')).not.toBeNull());
    const input = document.querySelector<HTMLInputElement>('[data-test="editable-input"]')!;
    fireEvent.change(input, { target: { value: 'Changed draft' } });
    fireEvent.keyDown(input, { key: 'Escape' });

    await waitFor(() => expect(document.querySelector('[data-test="editable-input"]')).toBeNull());
    expect(router.visit).not.toHaveBeenCalled();
    expect(row.name).toBe('Original');
    expect(onUpdated).not.toHaveBeenCalled();
  });

  it('emits a generic error when an Inertia update finishes without succeeding', async () => {
    vi.mocked(router.visit).mockImplementation((_url, options) => {
      const callbacks = options as { onFinish?: () => void };
      callbacks.onFinish?.();
    });
    const onError = vi.fn();

    const { container } = render(
      <EditableValue
        column={{ ...column(null), attribute: 'name', label: 'Name', type: 'text' }}
        row={{
          id: 10,
          name: 'A',
          _column_editing: {
            name: {
              enabled: true,
              authorized: true,
              type: 'text',
              persisted: true,
              endpoint: '/zonvoir-table/columns/update',
            },
          },
        }}
        tableClass="App\Tables\TasksTable"
        onError={onError}
      >
        A
      </EditableValue>,
    );

    fireEvent.click(container.querySelector('[data-test="editable-name"]')!);
    const input = document.querySelector<HTMLInputElement>('[data-test="editable-input"]')!;
    fireEvent.change(input, { target: { value: 'AB' } });
    fireEvent.keyDown(input, { key: 'Enter' });

    await waitFor(() => expect(onError).toHaveBeenCalledWith('Unable to update this value.'));
    const errorEl = document.querySelector('[data-test="editable-error"]');
    expect(errorEl).not.toBeNull();
    expect(errorEl?.textContent).toContain('Unable to update this value.');
  });

  it('keeps unauthorized fields read-only', () => {
    const { container } = render(
      <EditableValue
        column={column({ enabled: true, authorized: false, type: 'select' })}
        row={{ id: 10, status: 'draft' }}
      >
        Draft
      </EditableValue>,
    );

    expect(container.querySelector('[data-test="editable-status"]')).toBeNull();
    expect(container.textContent).toContain('Draft');
  });

  it.each([
    ['date', '2026-11-19T00:00:00.000000Z', '2026-11-19'],
    ['datetime-local', '2026-11-19T14:35:42.000000Z', '2026-11-19T14:35'],
  ] as const)('normalizes Laravel date values for the %s editor', (type, value, expected) => {
    const dateColumn: TableColumn = {
      ...column(null),
      attribute: 'hired_at',
      label: 'Joining Date',
      type: type === 'date' ? 'date' : 'date-time',
    };

    const { container } = render(
      <EditableValue
        column={dateColumn}
        row={{
          id: 10,
          hired_at: value,
          _column_editing: {
            hired_at: {
              enabled: true,
              authorized: true,
              persisted: true,
              endpoint: '/zonvoir-table/columns/update',
              type,
            },
          },
        }}
        tableClass="App\Tables\EmployeesTable"
      >
        {value}
      </EditableValue>,
    );

    fireEvent.click(container.querySelector('[data-test="editable-hired_at"]')!);

    expect(container.querySelectorAll('[data-test="editable-hired_at"]')).toHaveLength(1);
    const nativeInput = container.querySelector<HTMLInputElement>('input[type="date"], input[type="datetime-local"]');
    expect(nativeInput?.value).toBe(expected);
  });

  it('calculates a compact dropdown width for badge options and respects custom width', async () => {
    const { container: compactContainer, unmount } = render(
      <EditableValue
        column={column(null)}
        row={{
          id: 1,
          status: 'active',
          _column_editing: {
            status: {
              enabled: true,
              persisted: true,
              endpoint: '/update',
              type: 'select',
              options: { active: 'Active', inactive: 'Inactive' },
            },
          },
        }}
      >
        Active
      </EditableValue>,
    );

    fireEvent.click(compactContainer.querySelector('[data-test="editable-status"]')!);
    await waitFor(() => {
      const compactMenu = document.querySelector<HTMLElement>('[role="menu"]');
      expect(compactMenu?.style.width).toBe('130px');
    });
    unmount();

    const { container: customContainer } = render(
      <EditableValue
        column={column(null)}
        row={{
          id: 1,
          status: 'active',
          _column_editing: {
            status: {
              enabled: true,
              persisted: true,
              endpoint: '/update',
              type: 'select',
              width: 175,
              options: { active: 'Active', inactive: 'Inactive' },
            },
          },
        }}
      >
        Active
      </EditableValue>,
    );

    fireEvent.click(customContainer.querySelector('[data-test="editable-status"]')!);
    await waitFor(() => {
      const customMenu = document.querySelector<HTMLElement>('[role="menu"]');
      expect(customMenu?.style.width).toBe('175px');
    });
  });

  it('shows boolean validation failures beside the trigger', async () => {
    vi.mocked(router.visit).mockImplementation((_url, options) => {
      options?.onError?.({ value: 'Access denied' });
    });
    const { container, findByRole } = render(
      <EditableValue column={column({ type: 'boolean', enabled: true, persisted: true, endpoint: '/change' })}
        tableClass="Tasks" row={{ id: 1, status: false }}>
        No
      </EditableValue>,
    );
    fireEvent.click(container.querySelector('button')!);
    expect(await findByRole('alert')).toHaveTextContent('Access denied');
  });
});
