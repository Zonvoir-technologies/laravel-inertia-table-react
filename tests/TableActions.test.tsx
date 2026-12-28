import { describe, it, expect, vi } from 'vitest';
import { render, fireEvent, act } from '@testing-library/react';
import { router } from '@inertiajs/react';
import { Table } from '../src';
import TableBulkActions from '../src/components/TableBulkActions';
import TableActions from '../src/components/TableActions';
import { installTableTestHooks, makeTableDefinition } from './tableTestUtils';

installTableTestHooks();

describe('Table Actions', () => {
  it('lets a nested TableActions child listener control completion without a parent listener', () => {
    const onCustomAction = vi.fn();
    const onExecuted = vi.fn();
    const table = makeTableDefinition({ rows: [{ id: 1 }], rowSelectionKey: 'id' });

    const { container } = render(
      <Table
        table={table}
        slots={{
          actions: () => (
            <TableActions
              table={table}
              selectedKeys={[1]}
              actions={[{ key: 'preview', label: 'Preview', type: 'custom' }]}
              onCustomAction={onCustomAction}
              onExecuted={onExecuted}
            />
          ),
        }}
      />,
    );

    const btn = container.querySelector('.zt-table-toolbar-actions, button')!;
    const previewBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Preview'),
    )!;
    void btn;
    fireEvent.click(previewBtn);

    expect(onCustomAction).toHaveBeenCalledWith(
      expect.objectContaining({ key: 'preview' }),
      [1],
      expect.any(Function),
      { selectionMode: 'page' },
    );
    expect(onExecuted).not.toHaveBeenCalled();

    act(() => {
      onCustomAction.mock.calls[0][2]();
    });
    expect(onExecuted).toHaveBeenCalledTimes(1);
    expect(router.visit).not.toHaveBeenCalled();
  });

  it('lets a nested TableBulkActions child listener control completion without a parent listener', () => {
    const onCustomAction = vi.fn();
    const onExecuted = vi.fn();
    const table = makeTableDefinition({ rows: [{ id: 1 }], rowSelectionKey: 'id' });

    const { container } = render(
      <Table
        table={table}
        slots={{
          actions: () => (
            <TableBulkActions
              table={table}
              selectedKeys={[1]}
              actions={[{ key: 'preview', label: 'Preview', type: 'custom' }]}
              onCustomAction={onCustomAction}
              onExecuted={onExecuted}
            />
          ),
        }}
      />,
    );

    const bulkBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Actions'),
    )!;
    fireEvent.click(bulkBtn);
    fireEvent.click(document.body.querySelector<HTMLElement>('[role="menuitem"]')!);

    expect(onCustomAction).toHaveBeenCalledWith(
      expect.objectContaining({ key: 'preview' }),
      [1],
      expect.any(Function),
      { selectionMode: 'page' },
    );
    expect(onExecuted).not.toHaveBeenCalled();

    act(() => {
      onCustomAction.mock.calls[0][2]();
    });
    expect(onExecuted).toHaveBeenCalledTimes(1);
    expect(router.visit).not.toHaveBeenCalled();
  });

  it('forwards custom row actions with keys and keeps loading until finished', () => {
    const onCustomAction = vi.fn();
    const action = {
      key: 'preview',
      label: 'Preview',
      type: 'custom' as const,
      meta: { using: 'previewer' },
    };

    const { container } = render(
      <Table
        selectable={false}
        onCustomAction={onCustomAction}
        table={{
          rowSelectionKey: 'uuid',
          columns: [{ attribute: 'actions', label: 'Actions', type: 'action' }],
          rows: [{ uuid: 'user-a', _actions: [action] }],
        }}
      />,
    );

    const button = container.querySelector('tbody td[data-column="actions"] button') as HTMLButtonElement;
    fireEvent.click(button);

    expect(onCustomAction).toHaveBeenCalledWith(
      expect.objectContaining(action),
      ['user-a'],
      expect.any(Function),
      { selectionMode: 'page' },
    );
    expect(button.disabled).toBe(true);
    expect(router.visit).not.toHaveBeenCalled();

    act(() => {
      const finish = onCustomAction.mock.calls[0][2];
      finish();
      finish();
    });

    expect(button.disabled).toBe(false);
  });

  it('renders icon-only row action buttons while preserving action labels for accessibility', () => {
    const { container } = render(
      <Table
        selectable={false}
        table={{
          name: 'Users',
          columns: [{ attribute: 'actions', label: 'Actions', type: 'action' }],
          rows: [
            {
              id: 1,
              _actions: [
                {
                  key: 'delete',
                  label: 'Delete',
                  type: 'custom',
                  icon: 'heroicons:trash',
                  showLabel: false,
                },
              ],
            },
          ],
        }}
      />,
    );

    const button = container.querySelector('tbody td[data-column="actions"] button[aria-label="Delete"]')!;
    expect(button).not.toBeNull();
    expect(button.textContent).toBe('');
    expect(button.className).toContain('w-8');
  });

  it('uses action labels inside row action dropdowns even when buttons are configured icon-only', () => {
    const { container } = render(
      <Table
        selectable={false}
        table={{
          name: 'Users',
          columns: [{ attribute: 'actions', label: 'Actions', type: 'action', meta: { dropdown: true } }],
          rows: [
            {
              id: 1,
              _actions: [
                {
                  key: 'delete',
                  label: 'Delete',
                  type: 'custom',
                  icon: 'heroicons:trash',
                  showLabel: false,
                },
              ],
            },
          ],
        }}
      />,
    );

    fireEvent.click(container.querySelector('tbody td[data-column="actions"] button[aria-label="Row actions"]')!);
    expect(document.body.querySelector('[role="menuitem"]')?.textContent).toBe('Delete');
  });

  it('submits row actions with confirmation only after the user confirms', () => {
    const { container } = render(
      <Table
        selectable={false}
        table={{
          name: 'Users',
          rowSelectionKey: 'uuid',
          columns: [{ attribute: 'actions', label: 'Actions', type: 'action' }],
          rows: [
            {
              id: 1,
              uuid: 'uuid-a',
              _actions: [
                {
                  key: 'delete',
                  label: 'Delete',
                  type: 'action',
                  endpoint: '/table/actions',
                  confirm: {
                    title: 'Delete Ada?',
                    message: 'This removes the user.',
                    confirmButton: 'Delete user',
                    cancelButton: 'Keep user',
                  },
                  data: { reason: 'duplicate' },
                },
              ],
            },
          ],
          meta: { table: 'UsersTable' },
        }}
      />,
    );

    fireEvent.click(container.querySelector('tbody td[data-column="actions"] button[aria-label="Delete"]')!);
    expect(document.body.querySelector('[role="alertdialog"]')?.textContent).toContain('Delete Ada?');
    expect(router.visit).not.toHaveBeenCalled();

    const dialogButtons = Array.from(document.body.querySelectorAll<HTMLButtonElement>('[role="alertdialog"] button'));
    fireEvent.click(dialogButtons.find((b) => b.textContent?.includes('Keep user'))!);
    expect(router.visit).not.toHaveBeenCalled();

    fireEvent.click(container.querySelector('tbody td[data-column="actions"] button[aria-label="Delete"]')!);
    const confirmButtons = Array.from(document.body.querySelectorAll<HTMLButtonElement>('[role="alertdialog"] button'));
    fireEvent.click(confirmButtons.find((b) => b.textContent?.includes('Delete user'))!);

    expect(router.visit).toHaveBeenCalledWith(
      '/table/actions',
      expect.objectContaining({
        method: 'post',
        data: {
          table: 'UsersTable',
          action: 'delete',
          keys: ['uuid-a'],
          selectionMode: 'page',
          data: { reason: 'duplicate' },
        },
        preserveScroll: true,
        preserveState: false,
      }),
    );
  });

  it('does not execute disabled row actions', () => {
    const { container } = render(
      <Table
        selectable={false}
        table={{
          name: 'Users',
          columns: [{ attribute: 'actions', label: 'Actions', type: 'action' }],
          rows: [
            {
              id: 1,
              _actions: [
                { key: 'delete', label: 'Delete', type: 'action', endpoint: '/table/actions', disabled: true },
              ],
            },
          ],
          meta: { table: 'UsersTable' },
        }}
      />,
    );

    const button = container.querySelector('tbody td[data-column="actions"] button[aria-label="Delete"]') as HTMLButtonElement;
    expect(button.disabled).toBe(true);
    expect(button.getAttribute('aria-disabled')).toBe('true');

    fireEvent.click(button);
    expect(router.visit).not.toHaveBeenCalled();
  });

  it('submits bulk actions with the selected page keys and selection mode', () => {
    const { container } = render(
      <Table
        table={{
          name: 'Users',
          columns: [{ attribute: 'name', label: 'Name' }],
          rows: [{ id: 1, name: 'Ada' }, { id: 2, name: 'Grace' }],
          pagination: {
            enabled: true,
            currentPage: 1,
            perPage: 15,
            defaultPerPage: 15,
            perPageOptions: [15],
            total: 42,
          },
          meta: { table: 'UsersTable' },
          actions: [{ key: 'archive', label: 'Archive', type: 'action', endpoint: '/bulk/archive', bulk: true }],
          hasBulkActions: true,
        }}
      />,
    );

    fireEvent.click(container.querySelector('thead input[aria-label="Select all rows"]')!);
    const bulkButtons = container.querySelectorAll('.zt-table-bulk-actions button');
    fireEvent.click(bulkButtons[bulkButtons.length - 1]);
    fireEvent.click(document.body.querySelector<HTMLElement>('[role="menuitem"]')!);

    expect(router.visit).toHaveBeenCalledWith(
      '/bulk/archive',
      expect.objectContaining({
        method: 'post',
        data: expect.objectContaining({
          table: 'UsersTable',
          action: 'archive',
          keys: [1, 2],
          selectionMode: 'page',
          data: {},
        }),
      }),
    );
  });

  it('closes dropdown menus on Escape and outside pointer interaction', () => {
    const { container } = render(
      <Table
        table={{
          name: 'Users',
          columns: [{ attribute: 'name', label: 'Name' }],
          rows: [{ id: 1, name: 'Ada' }],
        }}
      />,
    );

    const menuTrigger = container.querySelector('button[aria-haspopup="menu"]')!;
    fireEvent.click(menuTrigger);
    expect(document.body.querySelector('[role="menu"]')).not.toBeNull();

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(document.body.querySelector('[role="menu"]')).toBeNull();

    fireEvent.click(menuTrigger);
    expect(document.body.querySelector('[role="menu"]')).not.toBeNull();

    fireEvent.pointerDown(document.body);
    expect(document.body.querySelector('[role="menu"]')).toBeNull();
  });
});

describe('TableActions direct unit paths', () => {
  it('visits same-window action links and emits actions with no endpoint', () => {
    const onExecuted = vi.fn();
    const { container } = render(
      <TableActions
        actions={[
          {
            key: 'show',
            label: '',
            tooltip: 'Show user',
            type: 'link',
            url: { url: '/users/1', method: 'patch', preserveScroll: false, preserveState: true },
          },
          { key: 'local', label: 'Local', type: 'action' },
        ]}
        onExecuted={onExecuted}
      />,
    );

    const triggers = container.querySelectorAll('a, button');
    fireEvent.click(triggers[0]);
    expect(router.visit).toHaveBeenCalledWith(
      '/users/1',
      expect.objectContaining({ method: 'patch', preserveScroll: false, preserveState: true }),
    );

    fireEvent.click(triggers[1]);
    expect(onExecuted).toHaveBeenCalledWith(expect.objectContaining({ action: expect.objectContaining({ key: 'local' }) }));
  });

  it('uses a dropdown action menu and omits hidden actions', () => {
    const { container } = render(
      <TableActions
        dropdown={true}
        actions={[
          { key: 'hidden', label: 'Hidden', type: 'custom', hidden: true },
          { key: 'custom', label: 'Custom', type: 'custom', icon: 'user' },
        ]}
      />,
    );

    fireEvent.click(container.querySelector('button[aria-label="Row actions"]')!);
    expect(document.body.querySelector('[role="menuitem"]')?.textContent).toContain('Custom');
    expect(document.body.textContent).not.toContain('Hidden');
  });

  it('dispatches custom, external, and endpoint actions for a row and disables invalid endpoint actions', () => {
    const open = vi.spyOn(window, 'open').mockImplementation(() => null);
    const onExecuted = vi.fn();

    const { container, rerender } = render(
      <TableActions
        actions={[
          { key: 'custom', label: 'Custom', type: 'custom' },
          { key: 'external', label: 'External', type: 'link', url: { url: 'https://example.test', target: '_blank' } },
          { key: 'archive', label: 'Archive', type: 'action', endpoint: '/users/archive', data: { source: 'table' } },
        ]}
        table={makeTableDefinition({ name: 'Users', rowSelectionKey: 'uuid', meta: { table: 'UsersTable' } })}
        row={{ uuid: 'user-a' }}
        onExecuted={onExecuted}
      />,
    );

    const triggers = container.querySelectorAll('a, button');
    fireEvent.click(triggers[0]);
    expect(onExecuted).toHaveBeenNthCalledWith(1, expect.objectContaining({ action: expect.objectContaining({ key: 'custom' }) }));

    fireEvent.click(triggers[1]);
    expect(open).toHaveBeenCalledWith('https://example.test', '_blank', 'noopener,noreferrer');
    expect(onExecuted).toHaveBeenNthCalledWith(2, expect.objectContaining({ action: expect.objectContaining({ key: 'external' }) }));

    fireEvent.click(triggers[2]);
    expect(router.visit).toHaveBeenCalledWith(
      '/users/archive',
      expect.objectContaining({
        method: 'post',
        data: expect.objectContaining({ keys: ['user-a'], data: { source: 'table' } }),
      }),
    );

    act(() => {
      const options = vi.mocked(router.visit).mock.calls[0][1] as { onSuccess: () => void; onFinish: () => void };
      options.onSuccess();
      options.onFinish();
    });
    expect(onExecuted).toHaveBeenNthCalledWith(3, expect.objectContaining({ action: expect.objectContaining({ key: 'archive' }) }));

    rerender(
      <TableActions
        actions={[
          { key: 'hidden', label: 'Hidden', type: 'custom', hidden: true },
          { key: 'archive', label: 'Archive', type: 'action', endpoint: '/users/archive' },
        ]}
      />,
    );

    expect(container.textContent).not.toContain('Hidden');
    expect((container.querySelector('button') as HTMLButtonElement).disabled).toBe(true);
  });
});
