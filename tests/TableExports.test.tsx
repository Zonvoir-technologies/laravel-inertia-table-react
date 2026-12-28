import { describe, it, expect, vi } from 'vitest';
import { render, fireEvent, act } from '@testing-library/react';
import { router } from '@inertiajs/react';
import { Table, type TableResource } from '../src';
import TableExports from '../src/components/TableExports';
import { formDataEntries, installTableTestHooks } from './tableTestUtils';

installTableTestHooks();

const clickExportButton = (container: HTMLElement) => {
  const btn = Array.from(container.querySelectorAll('button')).find((b) =>
    b.textContent?.includes('Export'),
  )!;
  fireEvent.click(btn);
};

describe('Table Exports', () => {
  it('posts export actions with hidden table state, selected keys, csrf headers and custom data', () => {
    document.cookie = 'XSRF-TOKEN=csrf-token-value';
    window.history.pushState({}, '', '/users');

    const table: TableResource = {
      name: 'users',
      columns: [
        { attribute: 'name', label: 'Name' },
        { attribute: 'email', label: 'Email', visible: false },
      ],
      rows: [{ id: 1, name: 'Ada', email: 'ada@example.com' }],
      pagination: true,
      state: { search: 'ada', sort: 'name', direction: 'asc', page: 2, perPage: 25 },
      meta: { table: 'UsersTable', exportEndpoint: '/table/export' },
      exports: [{ key: 'xlsx', label: 'Excel', data: { includeHidden: false } }],
    };

    const { container } = render(<Table table={table} />);

    fireEvent.click(container.querySelector('tbody input[aria-label="Select row"]')!);
    clickExportButton(container);
    fireEvent.click(document.body.querySelector<HTMLElement>('[role="menuitem"]')!);

    expect(router.visit).toHaveBeenCalledWith(
      '/table/export',
      expect.objectContaining({
        method: 'post',
        preserveScroll: true,
        preserveState: false,
        data: {
          table: 'UsersTable',
          export: 'xlsx',
          keys: [1],
          state: {
            page: 2,
            perPage: 25,
            cursor: null,
            search: 'ada',
            sort: 'name',
            direction: 'asc',
            columns: ['email'],
            sticky: [],
          },
          data: { includeHidden: false },
        },
      }),
    );
  });

  it('shows the queued export processing alert from the Inertia response', () => {
    type ExportVisitOptions = {
      onSuccess?: (page: never) => void;
      onFinish?: () => void;
    };

    const { container } = render(
      <Table
        table={{
          name: 'users',
          columns: [{ attribute: 'name', label: 'Name' }],
          rows: [{ id: 1, name: 'Ada' }],
          meta: { table: 'UsersTable', exportEndpoint: '/table/export' },
          exports: [{ key: 'xlsx', label: 'Excel', queued: true }],
        }}
      />,
    );

    clickExportButton(container);
    fireEvent.click(document.body.querySelector<HTMLElement>('[role="menuitem"]')!);

    const visitOptions = vi.mocked(router.visit).mock.calls[0]?.[1] as ExportVisitOptions;

    act(() => {
      visitOptions.onSuccess?.({
        props: {
          flash: {
            table_export_dialog: {
              title: 'Queued',
              message: 'We will email you shortly.',
            },
          },
        },
      } as never);
      visitOptions.onFinish?.();
    });

    expect(document.body.querySelector('[role="alertdialog"]')?.textContent).toContain('Queued');
    expect(document.body.querySelector('[role="alertdialog"]')?.textContent).toContain(
      'We will email you shortly.',
    );
  });

  it('disables exports that require selected rows until a row is selected', () => {
    const { container } = render(
      <Table
        table={{
          name: 'users',
          columns: [{ attribute: 'name', label: 'Name' }],
          rows: [{ id: 1, name: 'Ada' }],
          meta: { table: 'UsersTable', exportEndpoint: '/table/export' },
          exports: [{ key: 'selected', label: 'Selected rows', limitToSelectedRows: true }],
        }}
      />,
    );

    clickExportButton(container);
    const disabledExport = document.body.querySelector<HTMLButtonElement>('[role="menuitem"]')!;
    expect(disabledExport.disabled).toBe(true);

    fireEvent.click(container.querySelector('tbody input[aria-label="Select row"]')!);
    clickExportButton(container);
    clickExportButton(container);

    const enabledExport = document.body.querySelector<HTMLButtonElement>('[role="menuitem"]')!;
    expect(enabledExport.disabled).toBe(false);
  });

  it('downloads export responses with FormData payloads and disables the export while loading', async () => {
    document.cookie = 'XSRF-TOKEN=csrf-token-value';

    let resolveFetch: (response: Response) => void = () => {};
    const fetchPromise = new Promise<Response>((resolve) => {
      resolveFetch = resolve;
    });
    const fetchMock = vi.fn<(_input: RequestInfo | URL, _init?: RequestInit) => Promise<Response>>(() => fetchPromise);
    const objectUrlMock = vi.fn(() => 'blob:export-url');
    const revokeObjectUrlMock = vi.fn();
    const anchorClick = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    vi.stubGlobal('fetch', fetchMock);
    const NativeUrl = URL;
    vi.stubGlobal(
      'URL',
      class extends NativeUrl {
        static createObjectURL = objectUrlMock;
        static revokeObjectURL = revokeObjectUrlMock;
      },
    );

    const { container } = render(
      <Table
        table={{
          name: 'users',
          columns: [{ attribute: 'name', label: 'Name' }],
          rows: [{ id: 1, name: 'Ada' }],
          pagination: true,
          state: { search: 'ada', sort: 'name', direction: 'desc', perPage: 15 },
          meta: { table: 'UsersTable' },
          exports: [
            {
              key: 'download',
              label: 'Download Excel',
              endpoint: '/table/export/download',
              asDownload: true,
              data: { format: 'xlsx' },
            },
          ],
        }}
      />,
    );

    fireEvent.click(container.querySelector('tbody input[aria-label="Select row"]')!);
    clickExportButton(container);
    fireEvent.click(document.body.querySelector<HTMLButtonElement>('[role="menuitem"]')!);

    clickExportButton(container);
    expect(document.body.querySelector<HTMLButtonElement>('[role="menuitem"]')?.disabled).toBe(true);

    const request = fetchMock.mock.calls[0][1]!;
    const body = request.body as FormData;

    expect(fetchMock).toHaveBeenCalledWith(
      '/table/export/download',
      expect.objectContaining({
        method: 'POST',
        credentials: 'same-origin',
        headers: expect.objectContaining({ 'X-XSRF-TOKEN': 'csrf-token-value', 'X-Requested-With': 'XMLHttpRequest' }),
      }),
    );
    expect(formDataEntries(body)).toMatchObject({
      table: 'UsersTable',
      export: 'download',
      'keys[0]': '1',
      'state[page]': '1',
      'state[perPage]': '15',
      'state[search]': 'ada',
      'state[sort]': 'name',
      'state[direction]': 'desc',
      'data[format]': 'xlsx',
    });

    await act(async () => {
      resolveFetch(
        new Response(new Blob(['excel']), {
          status: 200,
          headers: { 'content-disposition': 'attachment; filename="users.xlsx"' },
        }),
      );
      await fetchPromise;
      await Promise.resolve();
    });

    expect(document.body.querySelector<HTMLButtonElement>('[role="menuitem"]')?.disabled).toBe(false);
    expect(anchorClick).toHaveBeenCalled();
    expect(objectUrlMock).toHaveBeenCalledOnce();
    expect(revokeObjectUrlMock).toHaveBeenCalledWith('blob:export-url');
  });

  it('omits hidden exports and emits an export that has no endpoint', () => {
    const onExecuted = vi.fn();

    const table: TableResource = {
      name: 'Users',
      columns: [{ attribute: 'name', label: 'Name' }],
      rows: [],
      meta: { table: 'UsersTable' },
    };

    const { container } = render(
      <Table
        table={table}
        slots={{
          exports: () => (
            <TableExports
              exports={[
                { key: 'hidden', label: 'Hidden', hidden: true },
                { key: 'local', label: 'Local export' },
              ]}
              onExecuted={onExecuted}
            />
          ),
        }}
      />,
    );

    clickExportButton(container);
    const menuItem = document.body.querySelector<HTMLElement>('[role="menuitem"]')!;
    expect(menuItem.textContent).toContain('Local export');
    expect(document.body.textContent).not.toContain('Hidden');

    fireEvent.click(menuItem);
    expect(router.visit).not.toHaveBeenCalled();
    expect(onExecuted).toHaveBeenCalledWith(
      expect.objectContaining({ export: expect.objectContaining({ key: 'local' }) }),
    );
  });

  it('shows default processing feedback for asynchronous exports and fallback copy for empty flash', () => {
    type VisitOptions = { onSuccess?: (page: never) => void; onFinish?: () => void; preserveState?: boolean };

    const table: TableResource = {
      name: 'Users',
      columns: [{ attribute: 'name', label: 'Name' }],
      rows: [{ id: 1, name: 'Ada' }],
      meta: { table: 'UsersTable', exportEndpoint: '/exports' },
      exports: [{ key: 'async', label: 'Async export', asDownload: false }],
    };

    const { container } = render(<Table table={table} />);

    clickExportButton(container);
    fireEvent.click(document.body.querySelector<HTMLElement>('[role="menuitem"]')!);

    const options = vi.mocked(router.visit).mock.calls[0]?.[1] as VisitOptions;
    expect(options.preserveState).toBe(true);

    act(() => {
      options.onSuccess?.({ props: { flash: { table_export: { title: '', message: '' } } } } as never);
      options.onFinish?.();
    });

    expect(document.body.querySelector('[role="alertdialog"]')?.textContent).toContain('Export started');
  });
});
