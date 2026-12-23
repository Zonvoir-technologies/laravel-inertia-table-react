import { createRef } from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, fireEvent, act, screen, waitFor } from '@testing-library/react';
import { normalizeTable, Table, type TableRef } from '../src';
import { installTableTestHooks } from './tableTestUtils';

installTableTestHooks();

describe('Table Rendering', () => {
  it('renders a table definition', () => {
    const table = normalizeTable({
      name: 'Users',
      columns: [
        { attribute: 'name', label: 'Name' },
        { attribute: 'email', label: 'Email' },
      ],
      rows: [{ id: 1, name: 'Ada', email: 'ada@example.com' }],
    });

    const { container } = render(<Table table={table} />);

    expect(container.textContent).toContain('Users');
    expect(container.textContent).toContain('Name');
    expect(container.textContent).toContain('Email');
    expect(container.textContent).toContain('Ada');
  });

  it('renders from a backend table payload prop', () => {
    const { container } = render(
      <Table
        table={{
          name: 'Users',
          columns: [
            { attribute: 'name', label: 'Name' },
            { attribute: 'email', label: 'Email' },
          ],
          rows: [{ id: 1, name: 'Ada', email: 'ada@example.com' }],
        }}
      />,
    );

    expect(container.querySelector('[data-test="zonvoir-table"]')).not.toBeNull();
    expect(container.querySelector('input[type="search"]')).not.toBeNull();
    expect(container.textContent).toContain('Name');
    expect(container.textContent).toContain('Email');
    expect(container.textContent).toContain('Ada');
  });

  it('handles a table payload arriving after initial render', () => {
    const { container, rerender } = render(<Table />);
    expect(container.textContent).toContain('Unable to load table');

    rerender(
      <Table
        table={{
          name: 'Employees',
          columns: [{ attribute: 'name', label: 'Name' }],
          rows: [{ id: 1, name: 'Ada' }],
        }}
      />,
    );

    expect(container.textContent).toContain('Name');
    expect(container.textContent).toContain('Ada');
  });

  it('applies sticky header classes from a backend payload', () => {
    const { container } = render(
      <Table
        table={{
          name: 'Users',
          stickyHeader: true,
          columns: [{ attribute: 'name', label: 'Name' }],
          rows: [{ id: 1, name: 'Ada' }],
        }}
      />,
    );

    const thead = container.querySelector('thead')!;
    expect(thead.className).toContain('sticky');
    expect(thead.className).toContain('top-0');
  });

  it('renders the empty state and loading state', () => {
    const emptyTable = normalizeTable({
      name: 'Users',
      columns: [{ attribute: 'name', label: 'Name' }],
      rows: [],
      emptyState: 'Nothing to show yet.',
    });

    const { container, rerender } = render(<Table table={emptyTable} />);
    expect(container.textContent).toContain('Nothing to show yet.');

    rerender(<Table table={emptyTable} loading={true} />);
    expect(container.textContent).toContain('Loading rows...');
    expect(container.textContent).not.toContain('Nothing to show yet.');
  });

  it('renders badge cells with customization hooks, solid variant, and primary fallback', () => {
    const { container, rerender } = render(
      <Table
        table={{
          name: 'Users',
          columns: [
            {
              attribute: 'status',
              label: 'Status',
              type: 'badge',
              meta: {
                colors: { active: 'blue' },
                icons: { active: 'heroicons:check-circle' },
              },
            },
          ],
          rows: [{ id: 1, status: 'Active' }],
        }}
      />,
    );

    let badge = container.querySelector('tbody td[data-column="status"] .zt-badge')!;
    expect(badge.textContent).toBe('Active');
    expect(badge).toHaveAttribute('data-variant', 'outline');
    expect(badge).toHaveAttribute('data-color', 'blue');
    expect(badge.querySelector('[data-icon="heroicons:check-circle"]')).not.toBeNull();
    expect(container.querySelector('[data-test="zonvoir-table"]')?.className).toContain('zt-table');
    expect(container.querySelector('[data-test="zonvoir-table"]')?.className.split(/\s+/)).not.toContain('group');
    expect(container.querySelector('thead')?.className).toContain('zt-table-head');
    expect(container.querySelector('tbody')?.className).toContain('zt-table-body');
    expect(container.querySelector('tbody tr')?.className).toContain('zt-table-row');
    expect(container.querySelector('tbody tr')?.className.split(/\s+/)).toContain('group');
    expect(container.querySelector('tbody td[data-column="status"]')?.className).toContain('zt-table-cell');

    rerender(
      <Table
        table={{
          name: 'Users',
          columns: [
            {
              attribute: 'status',
              label: 'Status',
              type: 'badge',
              meta: { variant: 'solid', colors: { active: 'green' } },
            },
          ],
          rows: [{ id: 1, status: 'Active' }],
        }}
      />,
    );
    badge = container.querySelector('tbody td[data-column="status"] .zt-badge')!;
    expect(badge).toHaveAttribute('data-variant', 'solid');
    expect(badge).toHaveAttribute('data-color', 'green');
    expect(badge.className).toContain('bg-green-500');
    expect(badge.className).toContain('text-white');

    rerender(
      <Table
        table={{
          name: 'Users',
          columns: [
            {
              attribute: 'status',
              label: 'Status',
              type: 'badge',
              meta: { variant: 'solid', colors: { active: 'green' } },
            },
          ],
          rows: [{ id: 1, status: 'Inactive' }],
        }}
      />,
    );
    badge = container.querySelector('tbody td[data-column="status"] .zt-badge')!;
    expect(badge).toHaveAttribute('data-color', 'primary');
    expect(badge.className).toContain('bg-[var(--zt-primary');
  });

  it('renders TableFilterHeader when filterLayout is header and TableFilterPanel when panel', () => {
    const headerRef = createRef<TableRef>();
    const panelRef = createRef<TableRef>();

    const { container: headerContainer } = render(
      <Table
        ref={headerRef}
        table={{
          name: 'Users',
          columns: [{ attribute: 'name', label: 'Name' }],
          rows: [],
          hasFilters: true,
          filterLayout: 'header',
          filters: [{ key: 'name', label: 'Name', type: 'text', comparators: [{ key: 'equals', label: 'Equals' }] }],
        }}
      />,
    );

    act(() => {
      headerRef.current?.toggleFilters();
    });
    expect(headerContainer.querySelector('.zonvoir-table-filter-header')).not.toBeNull();
    expect(headerContainer.querySelector('.zonvoir-table-filter-panel')).toBeNull();

    const { container: panelContainer } = render(
      <Table
        ref={panelRef}
        table={{
          name: 'Users',
          columns: [{ attribute: 'name', label: 'Name' }],
          rows: [],
          hasFilters: true,
          filterLayout: 'panel',
          filters: [{ key: 'name', label: 'Name', type: 'text', comparators: [{ key: 'equals', label: 'Equals' }] }],
        }}
      />,
    );

    act(() => {
      panelRef.current?.toggleFilters();
    });
    expect(panelContainer.querySelector('.zonvoir-table-filter-panel')).not.toBeNull();
    expect(panelContainer.querySelector('.zonvoir-table-filter-header')).toBeNull();
  });

  it('enables filter button automatically when hasFilters is true, omits when false, and allows replacing filter-panel slot', () => {
    const { rerender } = render(
      <Table
        table={{
          name: 'Users',
          columns: [{ attribute: 'name', label: 'Name' }],
          rows: [],
          hasFilters: true,
          filters: [{ key: 'name', label: 'Name', type: 'text', comparators: [{ key: 'equals', label: 'Equals' }] }],
        }}
      />,
    );
    expect(screen.getByRole('button', { name: 'Toggle table filters' })).toBeInTheDocument();

    rerender(
      <Table
        table={{
          name: 'Users',
          columns: [{ attribute: 'name', label: 'Name' }],
          rows: [],
          hasFilters: false,
        }}
      />,
    );
    expect(screen.queryByRole('button', { name: 'Toggle table filters' })).toBeNull();

    const { container } = render(
      <Table
        table={{
          name: 'Users',
          columns: [{ attribute: 'name', label: 'Name' }],
          rows: [],
          hasFilters: true,
          filterLayout: 'panel',
        }}
        slots={{
          'filter-panel': ({ table }) => (
            <div data-test="custom-sidebar">Custom Filter Sidebar for {table.name}</div>
          ),
        }}
      />,
    );
    expect(container.querySelector('[data-test="custom-sidebar"]')?.textContent).toBe(
      'Custom Filter Sidebar for Users',
    );
  });

  it('preserves header cell vertical padding when selectable is disabled and toggles filters via button', () => {
    const { container } = render(
      <Table
        table={{
          name: 'Users',
          selectable: false,
          hasFilters: true,
          filterLayout: 'header',
          filters: [{ key: 'name', label: 'Name', type: 'text', comparators: [{ key: 'equals', label: 'Equals' }] }],
          columns: [
            { attribute: 'name', label: 'Name' },
            { attribute: 'email', label: 'Email' },
          ],
          rows: [{ id: 1, name: 'Ada', email: 'ada@example.com' }],
        }}
      />,
    );

    const headerCells = container.querySelectorAll('thead th');
    expect(headerCells).toHaveLength(2);
    expect(headerCells[0].className).toContain('py-3');
    expect(headerCells[0].className).toContain('px-4');
    expect(headerCells[1].className).toContain('py-3');

    fireEvent.click(screen.getByRole('button', { name: 'Toggle table filters' }));
    expect(container.querySelector('.zonvoir-table-filter-header')).not.toBeNull();
  });

  it('supports inline editing in table cells and emits onCellUpdated and onEditError', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
      ok: true,
      json: async () => ({ ok: true }),
    } as Response).mockResolvedValueOnce({
      ok: false,
      status: 422,
      json: async () => ({ errors: { value: 'The Name field is invalid.' } }),
    } as Response);

    const onCellUpdated = vi.fn();
    const onEditError = vi.fn();

    const { container } = render(
      <Table
        autoVisit={false}
        onCellUpdated={onCellUpdated}
        onEditError={onEditError}
        table={{
          name: 'Users',
          meta: { table: 'App\\Tables\\UsersTable' },
          columns: [{ attribute: 'name', label: 'Name' }],
          rows: [
            {
              id: 1,
              name: 'Ada',
              _column_editing: {
                name: {
                  enabled: true,
                  authorized: true,
                  type: 'text',
                  persisted: true,
                  endpoint: '/zonvoir-table/columns/update',
                },
              },
            },
          ],
        }}
      />,
    );

    fireEvent.click(container.querySelector('[data-test="editable-name"]')!);
    const input = container.querySelector<HTMLInputElement>('[data-test="editable-input"]')!;
    fireEvent.change(input, { target: { value: 'Ada Lovelace' } });
    fireEvent.keyDown(input, { key: 'Enter' });

    await waitFor(() =>
      expect(onCellUpdated).toHaveBeenCalledWith(
        expect.objectContaining({
          value: 'Ada Lovelace',
          previousValue: 'Ada',
        }),
      ),
    );
    expect(fetchSpy).toHaveBeenCalledWith(
      '/zonvoir-table/columns/update',
      expect.objectContaining({ method: 'POST' }),
    );

    fireEvent.click(container.querySelector('[data-test="editable-name"]')!);
    const retryInput = container.querySelector<HTMLInputElement>('[data-test="editable-input"]')!;
    fireEvent.change(retryInput, { target: { value: 'Bad' } });
    fireEvent.keyDown(retryInput, { key: 'Enter' });

    await waitFor(() => expect(onEditError).toHaveBeenCalledWith('The Name field is invalid.'));
  });
});
