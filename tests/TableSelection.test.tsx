import { describe, it, expect } from 'vitest';
import { render, fireEvent } from '@testing-library/react';
import { router } from '@inertiajs/react';
import { Table } from '../src';
import { installTableTestHooks } from './tableTestUtils';

installTableTestHooks();

describe('Table Selection', () => {
  it('uses id as the default row selection key for bulk action payloads', () => {
    const { container } = render(
      <Table
        table={{
          name: 'Users',
          columns: [{ attribute: 'name', label: 'Name' }],
          rows: [{ id: 1, name: 'Ada' }],
          meta: { table: 'UsersTable' },
          actions: [{ key: 'archive', label: 'Archive', type: 'action', endpoint: '/actions', bulk: true }],
          hasBulkActions: true,
          pagination: true,
        }}
      />,
    );

    fireEvent.click(container.querySelector('tbody input[aria-label="Select row"]')!);
    const actionButtons = container.querySelectorAll('.zt-table-bulk-actions button');
    fireEvent.click(actionButtons[actionButtons.length - 1]);
    fireEvent.click(document.body.querySelector<HTMLElement>('[role="menuitem"]')!);

    expect(router.visit).toHaveBeenCalledWith(
      '/actions',
      expect.objectContaining({
        data: expect.objectContaining({ keys: [1], selectionMode: 'page' }),
      }),
    );
  });

  it('uses a custom row selection key without falling back to id', () => {
    const { container } = render(
      <Table
        table={{
          name: 'Users',
          rowSelectionKey: 'uuid',
          columns: [{ attribute: 'name', label: 'Name' }],
          rows: [
            { id: 1, uuid: 'uuid-a', name: 'Ada' },
            { id: 2, uuid: null, name: 'No UUID' },
          ],
          meta: { table: 'UsersTable' },
          actions: [{ key: 'archive', label: 'Archive', type: 'action', endpoint: '/actions', bulk: true }],
          hasBulkActions: true,
          pagination: true,
        }}
      />,
    );

    const checkboxes = container.querySelectorAll<HTMLInputElement>('tbody input[aria-label="Select row"]');
    expect(checkboxes[1].disabled).toBe(true);

    fireEvent.click(checkboxes[0]);
    const actionButtons = container.querySelectorAll('.zt-table-bulk-actions button');
    fireEvent.click(actionButtons[actionButtons.length - 1]);
    fireEvent.click(document.body.querySelector<HTMLElement>('[role="menuitem"]')!);

    expect(router.visit).toHaveBeenCalledWith(
      '/actions',
      expect.objectContaining({
        data: expect.objectContaining({ keys: ['uuid-a'] }),
      }),
    );
  });

  it('supports numeric and string custom selection keys', () => {
    const { container } = render(
      <Table
        table={{
          name: 'Orders',
          rowSelectionKey: 'reference',
          columns: [{ attribute: 'name', label: 'Name' }],
          rows: [
            { reference: 1001, name: 'Numeric' },
            { reference: 'ref-1002', name: 'String' },
          ],
          pagination: true,
        }}
      />,
    );

    const checkboxes = container.querySelectorAll<HTMLInputElement>('tbody input[aria-label="Select row"]');
    fireEvent.click(checkboxes[0]);
    fireEvent.click(checkboxes[1]);

    expect(container.querySelector('[data-test="selected-row-count"]')?.textContent).toBe('2 rows selected');
  });

  it('persists selected keys across page changes and sorting when enabled', () => {
    const { container, rerender } = render(
      <Table
        autoVisit={false}
        table={{
          name: 'Users',
          rowSelectionKey: 'uuid',
          persistRowSelectionAcrossPages: true,
          columns: [{ attribute: 'name', label: 'Name', sortable: true }],
          rows: [{ uuid: 'uuid-a', name: 'Ada' }],
          meta: { table: 'UsersTable' },
          actions: [{ key: 'archive', label: 'Archive', type: 'action', endpoint: '/actions', bulk: true }],
          hasBulkActions: true,
          pagination: true,
          state: { perPage: 15, page: 1 },
        }}
      />,
    );

    fireEvent.click(container.querySelector('tbody input[aria-label="Select row"]')!);
    expect(container.querySelector('[data-test="selected-row-count"]')?.textContent).toBe('1 row selected');

    rerender(
      <Table
        autoVisit={false}
        table={{
          name: 'Users',
          rowSelectionKey: 'uuid',
          persistRowSelectionAcrossPages: true,
          columns: [{ attribute: 'name', label: 'Name', sortable: true }],
          rows: [{ uuid: 'uuid-b', name: 'Grace' }],
          meta: { table: 'UsersTable' },
          actions: [{ key: 'archive', label: 'Archive', type: 'action', endpoint: '/actions', bulk: true }],
          hasBulkActions: true,
          pagination: true,
          state: { perPage: 15, page: 2, sort: 'name' },
        }}
      />,
    );

    fireEvent.click(container.querySelector('tbody input[aria-label="Select row"]')!);
    expect(container.querySelector('[data-test="selected-row-count"]')?.textContent).toBe('2 rows selected');

    rerender(
      <Table
        autoVisit={false}
        table={{
          name: 'Users',
          rowSelectionKey: 'uuid',
          persistRowSelectionAcrossPages: true,
          columns: [{ attribute: 'name', label: 'Name', sortable: true }],
          rows: [{ uuid: 'uuid-a', name: 'Ada' }],
          meta: { table: 'UsersTable' },
          actions: [{ key: 'archive', label: 'Archive', type: 'action', endpoint: '/actions', bulk: true }],
          hasBulkActions: true,
          pagination: true,
          state: { perPage: 15, page: 1 },
        }}
      />,
    );

    expect(
      container.querySelector<HTMLInputElement>('tbody input[aria-label="Select row"]')?.checked,
    ).toBe(true);
  });

  it('clears selected keys when search changes even when persistence across pages is enabled', () => {
    const { container, rerender } = render(
      <Table
        autoVisit={false}
        table={{
          name: 'Users',
          rowSelectionKey: 'uuid',
          persistRowSelectionAcrossPages: true,
          columns: [{ attribute: 'name', label: 'Name', sortable: true }],
          rows: [{ uuid: 'uuid-a', name: 'Ada' }],
          meta: { table: 'UsersTable' },
          actions: [{ key: 'archive', label: 'Archive', type: 'action', endpoint: '/actions', bulk: true }],
          hasBulkActions: true,
          pagination: true,
          state: { perPage: 15 },
        }}
      />,
    );

    fireEvent.click(container.querySelector('tbody input[aria-label="Select row"]')!);
    expect(container.querySelector('[data-test="selected-row-count"]')?.textContent).toBe('1 row selected');

    rerender(
      <Table
        autoVisit={false}
        table={{
          name: 'Users',
          rowSelectionKey: 'uuid',
          persistRowSelectionAcrossPages: true,
          columns: [{ attribute: 'name', label: 'Name', sortable: true }],
          rows: [{ uuid: 'uuid-b', name: 'Grace' }],
          meta: { table: 'UsersTable' },
          actions: [{ key: 'archive', label: 'Archive', type: 'action', endpoint: '/actions', bulk: true }],
          hasBulkActions: true,
          pagination: true,
          state: { perPage: 15, sort: 'name', search: 'grace' },
        }}
      />,
    );

    expect(container.querySelector('[data-test="selected-row-count"]')).toBeNull();

    fireEvent.click(container.querySelector('tbody input[aria-label="Select row"]')!);
    expect(container.querySelector('[data-test="selected-row-count"]')?.textContent).toBe('1 row selected');

    rerender(
      <Table
        autoVisit={false}
        table={{
          name: 'Users',
          rowSelectionKey: 'uuid',
          persistRowSelectionAcrossPages: true,
          columns: [{ attribute: 'name', label: 'Name', sortable: true }],
          rows: [{ uuid: 'uuid-a', name: 'Ada' }],
          meta: { table: 'UsersTable' },
          actions: [{ key: 'archive', label: 'Archive', type: 'action', endpoint: '/actions', bulk: true }],
          hasBulkActions: true,
          pagination: true,
          state: { perPage: 15, search: '' },
        }}
      />,
    );

    expect(container.querySelector('[data-test="selected-row-count"]')).toBeNull();
  });

  it('selects and unselects only current page keys when persistence is enabled', () => {
    const { container, rerender } = render(
      <Table
        table={{
          name: 'Users',
          rowSelectionKey: 'uuid',
          persistRowSelectionAcrossPages: true,
          columns: [{ attribute: 'name', label: 'Name' }],
          rows: [
            { uuid: 'uuid-a', name: 'Ada' },
            { uuid: 'uuid-b', name: 'Grace' },
          ],
          meta: { table: 'UsersTable' },
          actions: [{ key: 'archive', label: 'Archive', type: 'action', endpoint: '/actions', bulk: true }],
          hasBulkActions: true,
          pagination: true,
        }}
      />,
    );

    fireEvent.click(container.querySelector('thead input[aria-label="Select all rows"]')!);
    expect(container.querySelector('[data-test="selected-row-count"]')?.textContent).toBe('2 rows selected');

    rerender(
      <Table
        table={{
          name: 'Users',
          rowSelectionKey: 'uuid',
          persistRowSelectionAcrossPages: true,
          columns: [{ attribute: 'name', label: 'Name' }],
          rows: [{ uuid: 'uuid-c', name: 'Katherine' }],
          meta: { table: 'UsersTable' },
          actions: [{ key: 'archive', label: 'Archive', type: 'action', endpoint: '/actions', bulk: true }],
          hasBulkActions: true,
          pagination: true,
        }}
      />,
    );

    fireEvent.click(container.querySelector('thead input[aria-label="Select all rows"]')!);
    expect(container.querySelector('[data-test="selected-row-count"]')?.textContent).toBe('3 rows selected');

    fireEvent.click(container.querySelector('thead input[aria-label="Select all rows"]')!);
    expect(container.querySelector('[data-test="selected-row-count"]')?.textContent).toBe('2 rows selected');
  });

  it('clears selection on page changes when persistence is disabled', () => {
    const { container, rerender } = render(
      <Table
        table={{
          name: 'Users',
          rowSelectionKey: 'uuid',
          persistRowSelectionAcrossPages: false,
          columns: [{ attribute: 'name', label: 'Name' }],
          rows: [{ uuid: 'uuid-a', name: 'Ada' }],
          pagination: true,
        }}
      />,
    );

    fireEvent.click(container.querySelector('tbody input[aria-label="Select row"]')!);
    expect(container.querySelector('[data-test="selected-row-count"]')?.textContent).toBe('1 row selected');

    rerender(
      <Table
        table={{
          name: 'Users',
          rowSelectionKey: 'uuid',
          persistRowSelectionAcrossPages: false,
          columns: [{ attribute: 'name', label: 'Name' }],
          rows: [{ uuid: 'uuid-b', name: 'Grace' }],
          pagination: true,
        }}
      />,
    );

    expect(container.querySelector('[data-test="selected-row-count"]')).toBeNull();
  });
});
