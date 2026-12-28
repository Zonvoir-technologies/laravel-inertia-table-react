import { afterEach, describe, it, expect, vi } from 'vitest';
import { render, fireEvent, act } from '@testing-library/react';
import { router } from '@inertiajs/react';
import { normalizeTable, Table, type TableResource } from '../src';
import { installTableTestHooks } from './tableTestUtils';

installTableTestHooks();

describe('Table Interactions', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('emits row and cell click events', () => {
    const onCellClick = vi.fn();
    const onRowClick = vi.fn();
    const table = normalizeTable({
      name: 'Users',
      columns: [{ attribute: 'name', label: 'Name' }],
      rows: [{ id: 1, name: 'Ada' }],
    });

    const { container } = render(
      <Table table={table} onCellClick={onCellClick} onRowClick={onRowClick} />,
    );

    fireEvent.click(container.querySelector('tbody td[data-column="name"]')!);

    expect(onCellClick).toHaveBeenCalledWith(
      expect.objectContaining({
        row: { id: 1, name: 'Ada' },
        column: expect.objectContaining({ attribute: 'name' }),
        value: 'Ada',
      }),
    );
    expect(onRowClick).toHaveBeenCalledWith(
      expect.objectContaining({ id: 1, name: 'Ada' }),
      expect.objectContaining({ attribute: 'name' }),
      expect.anything(),
    );
  });

  it('renders backend column URLs as links and visits same-tab links', () => {
    const { container } = render(
      <Table
        table={{
          name: 'Users',
          columns: [{ attribute: 'name', label: 'Name' }],
          rows: [
            {
              id: 1,
              name: 'Ada',
              _column_urls: { name: '/users/1/edit' },
            },
          ],
        }}
      />,
    );

    const link = container.querySelector('tbody td[data-column="name"] a')!;
    expect(link.getAttribute('href')).toBe('/users/1/edit');

    fireEvent.click(link);

    expect(router.visit).toHaveBeenCalledWith(
      '/users/1/edit',
      expect.objectContaining({
        preserveScroll: false,
        preserveState: false,
      }),
    );

    const onCellClick = vi.fn();
    const { container: customContainer } = render(
      <Table
        onCellClick={onCellClick}
        table={{
          name: 'Users',
          columns: [{ attribute: 'name', label: 'Name' }],
          rows: [
            {
              id: 1,
              name: 'Ada',
              _column_urls: { name: '/users/1/edit' },
            },
          ],
        }}
      />,
    );

    const customLink = customContainer.querySelector('tbody td[data-column="name"] a')!;
    customLink.addEventListener('click', (event) => event.preventDefault(), { once: true });
    fireEvent.click(customLink);
    expect(onCellClick).toHaveBeenCalledWith(
      expect.objectContaining({
        row: { id: 1, name: 'Ada', _column_urls: { name: '/users/1/edit' } },
        column: expect.objectContaining({ attribute: 'name' }),
        value: 'Ada',
      }),
    );
  });

  it('renders new-tab column URLs without intercepting navigation', () => {
    const { container } = render(
      <Table
        table={{
          name: 'Users',
          columns: [{ attribute: 'name', label: 'Name' }],
          rows: [
            {
              id: 1,
              name: 'Ada',
              _column_urls: {
                name: { url: '/users/1/edit', target: '_blank' },
              },
            },
          ],
        }}
      />,
    );

    const link = container.querySelector('tbody td[data-column="name"] a')!;
    expect(link.getAttribute('target')).toBe('_blank');
    expect(link.getAttribute('rel')).toBe('noopener noreferrer');

    link.addEventListener('click', (event) => event.preventDefault(), { once: true });
    fireEvent.click(link);
    expect(router.visit).not.toHaveBeenCalled();
  });

  it('visits row URLs when no custom row-click listener is registered', () => {
    const { container } = render(
      <Table
        table={{
          name: 'Users',
          columns: [{ attribute: 'name', label: 'Name' }],
          rows: [{ id: 1, name: 'Ada', _url: '/users/1/edit' }],
        }}
      />,
    );

    fireEvent.click(container.querySelector('tbody td[data-column="name"]')!);

    expect(router.visit).toHaveBeenCalledWith(
      '/users/1/edit',
      expect.objectContaining({
        preserveScroll: false,
        preserveState: false,
      }),
    );
  });

  it.each([
    { flags: {}, preserveScroll: false, preserveState: false },
    { flags: { preserveScroll: true }, preserveScroll: true, preserveState: false },
    { flags: { preserveState: true }, preserveScroll: false, preserveState: true },
    { flags: { preserveScroll: true, preserveState: true }, preserveScroll: true, preserveState: true },
    { flags: { preserveScroll: false, preserveState: false }, preserveScroll: false, preserveState: false },
  ])('honors backend row URL flags: $flags', ({ flags, preserveScroll, preserveState }) => {
    const { container } = render(
      <Table
        table={{
          name: 'Users',
          columns: [{ attribute: 'name', label: 'Name' }],
          rows: [{ id: 1, name: 'Ada', _url: { url: '/users/1/edit', target: null, ...flags } }],
        }}
      />,
    );

    fireEvent.click(container.querySelector('tbody td[data-column="name"]')!);

    expect(router.visit).toHaveBeenCalledWith(
      '/users/1/edit',
      expect.objectContaining({ preserveScroll, preserveState }),
    );
  });

  it.each([
    { flags: {}, preserveScroll: false, preserveState: false },
    { flags: { preserveScroll: true }, preserveScroll: true, preserveState: false },
    { flags: { preserveState: true }, preserveScroll: false, preserveState: true },
    { flags: { preserveScroll: true, preserveState: true }, preserveScroll: true, preserveState: true },
    { flags: { preserveScroll: false, preserveState: false }, preserveScroll: false, preserveState: false },
  ])('honors backend column URL flags: $flags', ({ flags, preserveScroll, preserveState }) => {
    const { container } = render(
      <Table
        table={{
          name: 'Users',
          columns: [{ attribute: 'name', label: 'Name' }],
          rows: [{ id: 1, name: 'Ada', _column_urls: { name: { url: '/users/1/edit', target: null, ...flags } } }],
        }}
      />,
    );

    fireEvent.click(container.querySelector('tbody td[data-column="name"] a')!);

    expect(router.visit).toHaveBeenCalledWith(
      '/users/1/edit',
      expect.objectContaining({ preserveScroll, preserveState }),
    );
  });

  it('supports custom onRowClick handling with row and column arguments', () => {
    const onRowClick = vi.fn();

    const { container } = render(
      <Table
        onRowClick={onRowClick}
        table={{
          name: 'Users',
          columns: [{ attribute: 'name', label: 'Name' }],
          rows: [{ id: 1, name: 'Ada', _url: '/users/1/edit' }],
        }}
      />,
    );

    fireEvent.click(container.querySelector('tbody td[data-column="name"]')!);

    expect(onRowClick).toHaveBeenCalledWith(
      expect.objectContaining({ id: 1, name: 'Ada' }),
      expect.objectContaining({ attribute: 'name' }),
      expect.anything(),
    );
    expect(router.visit).not.toHaveBeenCalled();
  });

  it('toggles visible columns immediately', () => {
    const table = normalizeTable({
      name: 'Users',
      columns: [
        { attribute: 'name', label: 'Name' },
        { attribute: 'email', label: 'Email' },
      ],
      rows: [{ id: 1, name: 'Ada', email: 'ada@example.com' }],
    });

    const { container } = render(<Table table={table} />);

    fireEvent.click(container.querySelector('button[aria-haspopup="menu"]')!);
    const toggleItems = document.body.querySelectorAll<HTMLElement>('[role="menuitemcheckbox"]');
    fireEvent.click(toggleItems[1]);

    expect(
      Array.from(container.querySelectorAll('th[data-column]')).map((h) => h.textContent),
    ).toEqual(['Name']);
    expect(
      Array.from(container.querySelectorAll('tbody td[data-column]')).map((c) => c.textContent),
    ).toEqual(['Ada']);
  });

  it('visits pagination links by default', () => {
    const table: TableResource = {
      name: 'Users',
      columns: [{ attribute: 'name', label: 'Name' }],
      results: {
        data: [{ id: 1, name: 'Ada' }],
        current_page: 1,
        last_page: 2,
        next_page_url: '/users?page=2',
        links: [
          { label: '1', url: '/users?page=1', active: true, page: 1 },
          { label: '2', url: '/users?page=2', active: false, page: 2 },
        ],
      },
    };

    const { container } = render(<Table table={table} />);

    const paginationBtns = container.querySelectorAll('[data-test="pagination-button"]');
    expect(paginationBtns).toHaveLength(4);

    fireEvent.click(paginationBtns[2]);

    expect(router.visit).toHaveBeenCalledWith(
      '/users?page=2',
      expect.objectContaining({
        preserveScroll: true,
        preserveState: true,
      }),
    );
  });

  it('visits namespaced search and per page query keys by default', () => {
    vi.useFakeTimers();
    window.history.pushState({}, '', '/');

    const { container } = render(
      <Table
        table={{
          name: 'employees',
          columns: [{ attribute: 'name', label: 'Name' }],
          rows: [{ id: 1, name: 'Ada' }],
          pagination: true,
          perPageOptions: [10, 15, 25, 50],
          state: { perPage: 15 },
        }}
      />,
    );

    const searchInput = container.querySelector('input[type="search"]') as HTMLInputElement;
    fireEvent.change(searchInput, { target: { value: 'ada' } });
    act(() => {
      vi.runAllTimers();
    });

    expect(router.visit).toHaveBeenCalledWith(
      '/?employees%5Bsearch%5D=ada',
      expect.objectContaining({
        preserveScroll: true,
        preserveState: true,
      }),
    );

    const perPageSelect = container.querySelector('[data-test="rows-per-page-trigger"]') as HTMLSelectElement;
    fireEvent.change(perPageSelect, { target: { value: '25' } });

    expect(router.visit).toHaveBeenLastCalledWith(
      '/?employees%5Bsearch%5D=ada&employees%5BperPage%5D=25',
      expect.objectContaining({
        preserveScroll: true,
        preserveState: true,
      }),
    );
  });

  it('uses the header column menu for sorting, hiding and sticking columns', () => {
    window.history.pushState({}, '', '/providers');

    const table: TableResource = {
      name: 'providers',
      meta: {
        queryString: {
          columns: 'columns',
          direction: 'direction',
          page: 'page',
          perPage: 'perPage',
          cursor: 'cursor',
          search: 'search',
          sort: 'sort',
        },
      },
      columns: [
        { attribute: 'provider', label: 'Provider', sortable: true, stickable: true },
        { attribute: 'abn', label: 'ABN' },
        { attribute: 'email', label: 'Email' },
      ],
      rows: [{ id: 1, provider: 'Emerson Goldner', abn: '123', email: 'a@example.com' }],
      pagination: true,
    };

    const { container } = render(<Table table={table} />);

    fireEvent.click(container.querySelector('th[data-column="provider"] button[aria-haspopup="menu"]')!);
    fireEvent.click(document.body.querySelectorAll<HTMLElement>('[role="menuitem"]')[1]);

    expect(router.visit).toHaveBeenLastCalledWith(
      '/providers?sort=provider&direction=desc',
      expect.objectContaining({
        preserveScroll: true,
        preserveState: true,
      }),
    );

    (vi.mocked(router.visit).mock.calls[0][1] as { onFinish?: () => void }).onFinish?.();
    window.history.pushState({}, '', '/providers');
    fireEvent.click(container.querySelector('th[data-column="abn"] button[aria-haspopup="menu"]')!);
    const abnMenuItems = document.body.querySelectorAll<HTMLElement>('[role="menuitem"]');
    fireEvent.click(abnMenuItems[abnMenuItems.length - 1]);

    expect(router.visit).toHaveBeenLastCalledWith(
      '/providers?columns%5B0%5D=abn',
      expect.objectContaining({
        preserveScroll: true,
        preserveState: true,
      }),
    );

    fireEvent.click(container.querySelector('th[data-column="provider"] button[aria-haspopup="menu"]')!);
    fireEvent.click(document.body.querySelectorAll<HTMLElement>('[role="menuitem"]')[2]);

    expect(container.querySelector('th[data-column="provider"]')?.className).toContain('sticky');
  });

  it('writes hidden columns to flat indexed query parameters when toggled', () => {
    window.history.pushState({}, '', '/providers');

    const { container } = render(
      <Table
        table={{
          name: 'providers',
          meta: {
            queryString: { columns: 'columns', page: 'page', perPage: 'perPage', cursor: 'cursor', search: 'search' },
          },
          columns: [
            { attribute: '_actions', label: 'Actions' },
            { attribute: 'company_name', label: 'Company' },
            { attribute: 'abn', label: 'ABN' },
            { attribute: 'email', label: 'Email' },
            { attribute: 'phone', label: 'Phone' },
            { attribute: 'stage.stage', label: 'Stage' },
          ],
          rows: [
            {
              id: 1,
              _actions: '',
              company_name: 'Acme',
              abn: '123',
              email: 'a@example.com',
              phone: '555',
              'stage.stage': 'Lead',
            },
          ],
          pagination: true,
        }}
      />,
    );

    fireEvent.click(container.querySelector('button[aria-haspopup="menu"]')!);
    const toggleItems = document.body.querySelectorAll<HTMLElement>('[role="menuitemcheckbox"]');
    fireEvent.click(toggleItems[2].querySelector('button')!);

    expect(router.visit).toHaveBeenLastCalledWith(
      '/providers?columns%5B0%5D=abn',
      expect.objectContaining({
        preserveScroll: true,
        preserveState: true,
      }),
    );
  });

  it('uses flat backend query keys and removes stale aliases when changing per page', () => {
    window.history.pushState({}, '', '/employees?page=2&perPage=15&employees%5BperPage%5D=15');

    const { container } = render(
      <Table
        table={{
          name: 'employees',
          meta: {
            queryString: { page: 'page', perPage: 'perPage', cursor: 'cursor', search: 'search' },
          },
          columns: [{ attribute: 'name', label: 'Name' }],
          rows: [{ id: 1, name: 'Ada' }],
          pagination: true,
          perPageOptions: [15, 30, 50],
          defaultPerPage: 15,
          state: { perPage: 15 },
        }}
      />,
    );

    fireEvent.change(container.querySelector('[data-test="rows-per-page-trigger"]')!, {
      target: { value: '50' },
    });

    expect(router.visit).toHaveBeenLastCalledWith(
      '/employees?perPage=50',
      expect.objectContaining({
        preserveScroll: true,
        preserveState: true,
      }),
    );
  });

  it('normalizes paginated results without mutating the original resource', () => {
    const resource = {
      name: 'Users',
      columns: [{ key: 'name', header: 'Name' }],
      results: {
        data: [{ id: 1, name: 'Ada' }],
        per_page: 25,
        current_page: 2,
        total: 30,
      },
      state: {
        search: 'ada',
        sort: 'name',
        direction: 'asc' as const,
      },
    };

    const table = normalizeTable(resource);

    expect(table.columns[0]).toMatchObject({
      attribute: 'name',
      label: 'Name',
      sortable: false,
      toggleable: true,
    });
    expect(table.rows).toEqual([{ id: 1, name: 'Ada' }]);
    expect(table.pagination).toMatchObject({
      enabled: true,
      perPage: 25,
      currentPage: 2,
      total: 30,
    });
    expect(table.sorting).toEqual({ column: 'name', direction: 'asc' });
    expect(table.search).toBe('ada');
    expect(resource.columns[0]).toEqual({ key: 'name', header: 'Name' });
  });

  it('debounces searches and removes nested query aliases', () => {
    vi.useFakeTimers();
    window.history.pushState({}, '', '/employees?employees%5Bsearch%5D%5B0%5D=old&search=old');

    const { container } = render(
      <Table
        table={{
          name: 'employees',
          columns: [{ attribute: 'name', label: 'Name' }],
          rows: [{ id: 1, name: 'Ada' }],
        }}
      />,
    );

    const search = container.querySelector('input[type="search"]')!;
    fireEvent.change(search, { target: { value: 'a' } });
    fireEvent.change(search, { target: { value: 'ada' } });
    act(() => {
      vi.runAllTimers();
    });

    expect(router.visit).toHaveBeenLastCalledWith(
      '/employees?employees%5Bsearch%5D=ada',
      expect.anything(),
    );
  });
});
