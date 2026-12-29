import { describe, it, expect, vi } from 'vitest';
import { render, fireEvent, act } from '@testing-library/react';
import { router } from '@inertiajs/react';
import { Table } from '../src';
import TableBulkActions from '../src/components/TableBulkActions';
import { installTableTestHooks, makeTableDefinition } from './tableTestUtils';

installTableTestHooks();

const table = makeTableDefinition({ meta: { table: 'UsersTable' }, rowSelectionKey: 'id' });
const menuItem = (index: number): HTMLElement =>
  document.body.querySelectorAll<HTMLElement>('[role="menuitem"]')[index];

describe('TableBulkActions', () => {
  it('forwards bulk actions through the table with the current selection', () => {
    const onCustomAction = vi.fn();
    const { container } = render(
      <Table
        onCustomAction={onCustomAction}
        table={{
          columns: [{ attribute: 'name', label: 'Name' }],
          rows: [{ id: 1, name: 'Ada' }],
          actions: [{ key: 'preview', label: 'Preview', type: 'custom', bulk: true }],
          hasBulkActions: true,
        }}
      />,
    );

    fireEvent.click(container.querySelector('tbody input[aria-label="Select row"]')!);
    fireEvent.click(container.querySelector('.zt-table-bulk-actions button')!);
    fireEvent.click(menuItem(0));

    expect(onCustomAction).toHaveBeenCalledWith(
      expect.objectContaining({ key: 'preview' }),
      [1],
      expect.any(Function),
      { selectionMode: 'page' },
    );

    act(() => {
      onCustomAction.mock.calls[0][2]();
    });
    expect(router.visit).not.toHaveBeenCalled();
  });

  it('passes selected keys to custom handlers and finishes only on callback', () => {
    const onCustomAction = vi.fn();
    const onExecuted = vi.fn();

    const { container } = render(
      <TableBulkActions
        table={table}
        selectedKeys={[1, 2]}
        selectionMode="all"
        actions={[{ key: 'preview', label: 'Preview', type: 'custom' }]}
        onCustomAction={onCustomAction}
        onExecuted={onExecuted}
      />,
    );

    fireEvent.click(container.querySelector('button')!);
    fireEvent.click(menuItem(0));

    expect(onCustomAction).toHaveBeenCalledWith(
      expect.objectContaining({ key: 'preview' }),
      [1, 2],
      expect.any(Function),
      { selectionMode: 'all' },
    );
    expect(onExecuted).not.toHaveBeenCalled();
    expect(router.visit).not.toHaveBeenCalled();

    act(() => {
      onCustomAction.mock.calls[0][2]();
    });
    expect(onExecuted).toHaveBeenCalledTimes(1);
  });

  it('executes custom, external and endpoint bulk actions', () => {
    const opened = vi.spyOn(window, 'open').mockImplementation(() => null);
    const onExecuted = vi.fn();

    const { container } = render(
      <TableBulkActions
        table={table}
        selectedKeys={[1]}
        selectionMode="all"
        actions={[
          { key: 'custom', label: 'Custom', type: 'custom' },
          { key: 'link', label: 'Link', type: 'link', url: { url: 'https://example.test', target: '_blank' } },
          { key: 'post', label: 'Post', type: 'action', endpoint: '/bulk' },
        ]}
        onExecuted={onExecuted}
      />,
    );

    const triggerBtn = container.querySelector('button')!;

    fireEvent.click(triggerBtn);
    fireEvent.click(menuItem(0));
    expect(onExecuted).toHaveBeenCalledTimes(1);

    fireEvent.click(triggerBtn);
    fireEvent.click(menuItem(1));
    expect(opened).toHaveBeenCalledWith('https://example.test', '_blank', 'noopener,noreferrer');

    fireEvent.click(triggerBtn);
    fireEvent.click(menuItem(2));
    expect(router.visit).toHaveBeenCalledWith(
      '/bulk',
      expect.objectContaining({
        data: expect.objectContaining({ keys: [1], selectionMode: 'all' }),
      }),
    );
  });

  it('uses the row selection key and completes endpoint actions', () => {
    const onExecuted = vi.fn();

    const { container } = render(
      <TableBulkActions
        table={table}
        row={{ id: 7 }}
        selectedKeys={[1, 2]}
        actions={[
          { key: 'archive', label: 'Archive', type: 'action', endpoint: '/bulk/archive', data: { reason: 'stale' } },
        ]}
        onExecuted={onExecuted}
      />,
    );

    fireEvent.click(container.querySelector('button')!);
    fireEvent.click(menuItem(0));

    expect(router.visit).toHaveBeenCalledWith(
      '/bulk/archive',
      expect.objectContaining({
        data: expect.objectContaining({ keys: [7], data: { reason: 'stale' } }),
      }),
    );

    act(() => {
      const options = vi.mocked(router.visit).mock.calls[0][1] as { onSuccess: () => void; onFinish: () => void };
      options.onSuccess();
      options.onFinish();
    });
    expect(onExecuted).toHaveBeenCalledWith(
      expect.objectContaining({ action: expect.objectContaining({ key: 'archive' }) }),
    );
  });

  it('visits same-tab URLs and keeps disabled or hidden actions unavailable', () => {
    const { container } = render(
      <TableBulkActions
        table={table}
        selectedKeys={[1]}
        actions={[
          {
            key: 'same-tab',
            label: 'Same tab',
            type: 'link',
            url: { url: '/users', method: 'put', preserveState: false },
          },
          { key: 'disabled', label: 'Disabled', type: 'custom', disabled: true },
        ]}
      />,
    );

    const triggerBtn = container.querySelector('button')!;
    fireEvent.click(triggerBtn);
    fireEvent.click(menuItem(0));
    expect(router.visit).toHaveBeenCalledWith(
      '/users',
      expect.objectContaining({ method: 'put', preserveState: false }),
    );

    fireEvent.click(triggerBtn);
    expect((menuItem(1) as HTMLButtonElement).disabled).toBe(true);

    const { container: hiddenContainer } = render(
      <TableBulkActions
        table={table}
        actions={[{ key: 'hidden', label: 'Hidden', type: 'custom', hidden: true }]}
      />,
    );
    expect(hiddenContainer.querySelector('button')).toBeNull();
  });
});
