import { describe, it, expect } from 'vitest';
import { render, fireEvent, screen } from '@testing-library/react';
import { Table } from '../src';
import { installTableTestHooks, makeTableColumn, makeTableDefinition } from './tableTestUtils';

installTableTestHooks();

describe('Table slots', () => {
  it('supports toolbar, search, actions, header, cell, row, emptyState, and pagination slots', () => {
    const baseTable = makeTableDefinition({
      name: 'Users',
      columns: [
        makeTableColumn({ attribute: 'name', label: 'Name' }),
        makeTableColumn({ attribute: 'role', label: 'Role' }),
      ],
      rows: [{ id: 1, name: 'Ada', role: 'Admin' }],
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
      exports: [{ key: 'csv', label: 'CSV' }],
      hasExports: true,
    });

    const { container, rerender } = render(
      <Table
        table={baseTable}
        slots={{
          beforeSearch: <span data-test="before-search">BeforeSearch</span>,
          afterSearch: <span data-test="after-search">AfterSearch</span>,
          beforeActions: <span data-test="before-actions">BeforeActions</span>,
          afterActions: <span data-test="after-actions">AfterActions</span>,
          'column-toggle': () => <button type="button" data-test="custom-col-toggle">Cols</button>,
          exports: () => <button type="button" data-test="custom-exports">Exp</button>,
          'header(name)': ({ column }) => <span data-test="custom-header">{column.label}!</span>,
          'cell(role)': ({ value }) => <em data-test="custom-cell">{String(value)}</em>,
          pagination: ({ pagination }) => (
            <div data-test="custom-pagination">Page {pagination.currentPage}</div>
          ),
        }}
      />,
    );

    expect(container.querySelector('[data-test="before-search"]')?.textContent).toBe('BeforeSearch');
    expect(container.querySelector('[data-test="after-search"]')?.textContent).toBe('AfterSearch');
    expect(container.querySelector('[data-test="before-actions"]')?.textContent).toBe('BeforeActions');
    expect(container.querySelector('[data-test="after-actions"]')?.textContent).toBe('AfterActions');
    expect(container.querySelector('[data-test="custom-col-toggle"]')?.textContent).toBe('Cols');
    expect(container.querySelector('[data-test="custom-exports"]')?.textContent).toBe('Exp');
    expect(container.querySelector('[data-test="custom-header"]')?.textContent).toBe('Name!');
    expect(container.querySelector('[data-test="custom-cell"]')?.textContent).toBe('Admin');
    expect(container.querySelector('[data-test="custom-pagination"]')?.textContent).toBe('Page 1');

    rerender(
      <Table
        table={{ ...baseTable, rows: [] }}
        slots={{
          emptyState: () => <div data-test="custom-empty">Zero users</div>,
        }}
      />,
    );

    expect(container.querySelector('[data-test="custom-empty"]')?.textContent).toBe('Zero users');

    rerender(
      <Table
        table={baseTable}
        loading={true}
        slots={{
          loadingState: () => (
            <tr data-test="custom-loading">
              <td colSpan={3}>Fetching...</td>
            </tr>
          ),
        }}
      />,
    );

    expect(container.querySelector('[data-test="custom-loading"]')?.textContent).toContain('Fetching...');
  });

  it('supports error state retry callback', () => {
    let retried = false;

    render(
      <Table
        onRetry={() => {
          retried = true;
        }}
      />,
    );

    const retryBtn = screen.getByRole('button', { name: 'Try again' });
    fireEvent.click(retryBtn);
    expect(retried).toBe(true);
  });
});
