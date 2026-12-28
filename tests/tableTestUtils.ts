import { router } from '@inertiajs/react';
import { cleanup } from '@testing-library/react';
import { afterEach, beforeEach, vi } from 'vitest';
import type { TableColumn, TableDefinition, TableRow } from '../src/types/table';

export const installTableTestHooks = (): void => {
  beforeEach(() => {
    vi.mocked(router.visit).mockReset();
    vi.mocked(router.replace).mockReset().mockImplementation((options) => {
      const callbacks = options as { onFinish?: () => void } | undefined;
      callbacks?.onFinish?.();
    });
    HTMLElement.prototype.hasPointerCapture ??= vi.fn(() => false);
    HTMLElement.prototype.setPointerCapture ??= vi.fn();
    HTMLElement.prototype.releasePointerCapture ??= vi.fn();
    if (!globalThis.ResizeObserver) {
      vi.stubGlobal(
        'ResizeObserver',
        class ResizeObserver {
          observe = vi.fn();
          unobserve = vi.fn();
          disconnect = vi.fn();
        },
      );
    }
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    document.body.innerHTML = '';
    document.head.innerHTML = '';
  });
};

/**
 * Simulates Inertia's single active visit rule: starting a new visit cancels the previous one.
 */
export const createInterruptingRouterMock = () => {
  let activeCancel: (() => void) | null = null;
  let activeFinish: (() => void) | null = null;
  const calls: Array<{
    url: string;
    options: {
      onSuccess?: () => void;
      onError?: (errors: Record<string, string | string[]>) => void;
      onCancel?: () => void;
      onFinish?: () => void;
      [key: string]: unknown;
    };
    cancelled: boolean;
    resolve: () => void;
    fail: (errors?: Record<string, string | string[]>) => void;
  }> = [];

  vi.mocked(router.visit).mockImplementation((url, rawOptions) => {
    const options = (rawOptions ?? {}) as (typeof calls)[number]['options'];
    if (activeCancel) {
      const prevCancel = activeCancel;
      const prevFinish = activeFinish;
      activeCancel = null;
      activeFinish = null;
      const prevEntry = calls.at(-1);
      if (prevEntry) prevEntry.cancelled = true;
      prevCancel();
      prevFinish?.();
    }

    const entry: (typeof calls)[number] = {
      url: String(url),
      options,
      cancelled: false,
      resolve: () => {
        if (entry.cancelled) return;
        activeCancel = null;
        activeFinish = null;
        options.onSuccess?.();
        options.onFinish?.();
      },
      fail: (errors = { error: 'Request failed' }) => {
        if (entry.cancelled) return;
        activeCancel = null;
        activeFinish = null;
        options.onError?.(errors);
        options.onFinish?.();
      },
    };

    activeCancel = () => options.onCancel?.();
    activeFinish = () => options.onFinish?.();
    calls.push(entry);
  });

  return calls;
};

export const formDataEntries = (formData: FormData): Record<string, FormDataEntryValue> =>
  Object.fromEntries(Array.from(formData.entries()));

export const imageConfig = (overrides = {}) => ({
  url: '/avatars/ada.png',
  urls: [],
  icon: null,
  size: 'medium' as const,
  width: null,
  height: null,
  rounded: false,
  position: 'start' as const,
  class: '',
  alt: '',
  title: '',
  limit: null,
  ...overrides,
});

export const makeTableColumn = (overrides: Partial<TableColumn> = {}): TableColumn => ({
  attribute: 'name',
  label: 'Name',
  sortable: false,
  toggleable: true,
  visible: true,
  alignment: 'left',
  meta: {},
  ...overrides,
});

export const makeTableDefinition = <T extends TableRow = TableRow>(
  overrides: Partial<TableDefinition<T>> = {},
): TableDefinition<T> => ({
  name: 'table',
  columns: [],
  rows: [],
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
  sorting: { column: null, direction: null },
  search: '',
  stickyHeader: false,
  rowSelectionKey: 'id',
  selectable: true,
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
  ...overrides,
});
