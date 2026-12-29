import { act, renderHook } from '@testing-library/react';
import { router } from '@inertiajs/react';
import { vi } from 'vitest';
import { useActions } from '../../src/hooks/useActions';
import { normalizeTable } from '../../src/helpers/normalizeTable';
import type { TableAction, TableResource } from '../../src/types/table';
import { installTableTestHooks } from '../tableTestUtils';

installTableTestHooks();

const table: TableResource = {
  name: 'Users',
  rowSelectionKey: 'uuid',
  columns: [{ attribute: 'name', label: 'Name' }],
  rows: [{ uuid: 'a', name: 'Ada' }, { uuid: 'b', name: 'Grace', _selectable: false }],
  meta: { table: 'UsersTable' },
};

describe('useActions', () => {
  it('keeps custom actions loading and completes once', () => {
    const onCustomAction = vi.fn();
    const onExecuted = vi.fn();
    const { result } = renderHook(() => useActions(table, { onCustomAction, onExecuted }));
    const action: TableAction = { key: 'preview', type: 'custom', label: 'Preview' };

    act(() => result.current.performAction(action, ['a']));
    expect(onCustomAction).toHaveBeenCalledWith(action, ['a'], expect.any(Function), { selectionMode: 'page' });
    expect(result.current.isPerformingAction).toBe(true);
    expect(onExecuted).not.toHaveBeenCalled();
    expect(router.visit).not.toHaveBeenCalled();

    act(() => {
      onCustomAction.mock.calls[0][2]();
      onCustomAction.mock.calls[0][2]();
    });
    expect(result.current.isPerformingAction).toBe(false);
    expect(onExecuted).toHaveBeenCalledTimes(1);
  });

  it('finishes custom actions when an async handler rejects', async () => {
    const onExecuted = vi.fn();
    const onError = vi.fn();
    const failure = new Error('Request failed');
    const { result } = renderHook(() =>
      useActions(table, {
        onCustomAction: async () => Promise.reject(failure),
        onExecuted,
        onError,
      }),
    );
    const action: TableAction = { key: 'preview', type: 'custom', label: 'Preview' };

    await act(async () => {
      result.current.performAction(action, ['a'], 'all');
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(result.current.isPerformingAction).toBe(false);
    expect(onExecuted).not.toHaveBeenCalled();
    expect(onError).toHaveBeenCalledWith({ action, error: failure });
  });

  it('selects selectable rows and clears internal selection', () => {
    const { result } = renderHook(() => useActions(table));

    act(() => result.current.toggleItem('a'));
    expect(result.current.selectedItems).toEqual(['a']);
    expect(result.current.allItemsAreSelected).toBe(true);

    act(() => result.current.toggleItem('*'));
    expect(result.current.selectedItems).toEqual([]);

    act(() => result.current.toggleItem('*'));
    act(() => result.current.clearSelection());
    expect(result.current.selectedItems).toEqual([]);
  });

  it('uses supplied selection state without mutating it', () => {
    const selected = ['a'];
    const { result } = renderHook(() =>
      useActions(table, { selectedKeys: selected, selectionMode: 'all' }),
    );

    act(() => {
      result.current.toggleItem('b');
      result.current.clearSelection();
    });
    expect(selected).toEqual(['a']);

    act(() => {
      result.current.performAction({ key: 'archive', label: 'Archive', type: 'action', endpoint: '/archive' });
    });
    expect(router.visit).toHaveBeenCalledWith(
      '/archive',
      expect.objectContaining({ data: expect.objectContaining({ keys: ['a'], selectionMode: 'all' }) }),
    );
  });

  it('dispatches custom, external-url, and endpoint actions', () => {
    const onExecuted = vi.fn();
    const open = vi.spyOn(window, 'open').mockImplementation(() => null);
    const { result } = renderHook(() => useActions(table, { onExecuted }));
    const custom: TableAction = { key: 'custom', label: 'Custom', type: 'custom' };

    act(() => {
      result.current.performAction(custom);
      result.current.performAction({
        key: 'external',
        label: 'External',
        type: 'link',
        url: { url: 'https://example.test', target: '_blank' },
      });
      result.current.performAction({ key: 'post', label: 'Post', type: 'action', endpoint: '/action', data: { source: 'test' } }, ['a']);
    });

    expect(onExecuted).toHaveBeenCalledWith({ action: custom });
    expect(open).toHaveBeenCalledWith('https://example.test', '_blank', 'noopener,noreferrer');
    expect(router.visit).toHaveBeenCalledWith(
      '/action',
      expect.objectContaining({ method: 'post', data: expect.objectContaining({ table: 'UsersTable', keys: ['a'] }) }),
    );
    const options = vi.mocked(router.visit).mock.calls[0][1] as { onSuccess: () => void; onFinish: () => void };
    act(() => options.onFinish());
    expect(result.current.loadingAction).toBeNull();
  });
});

describe('useActions remaining branches', () => {
  it('handles unavailable tables, valid definitions, missing selection keys, and non-selectable row keys', () => {
    const unavailable = renderHook(() => useActions(undefined));
    act(() => unavailable.result.current.toggleItem('*'));
    expect(unavailable.result.current.selectedItems).toEqual([]);
    act(() => unavailable.result.current.performAction({ key: 'run', label: 'Run', type: 'action', endpoint: '/run' }));
    expect(router.visit).not.toHaveBeenCalled();

    const normalized = renderHook(() => useActions(normalizeTable(table)));
    act(() => normalized.result.current.toggleItem('*'));
    expect(normalized.result.current.selectedItems).toEqual(['a']);

    const numericKeys = renderHook(() =>
      useActions({
        ...table,
        rowSelectionKey: 'id',
        rows: [{ id: 1 }, { id: 'two' }, { id: null }, { id: 4, _selectable: false }],
      }),
    );
    act(() => numericKeys.result.current.toggleItem('*'));
    expect(numericKeys.result.current.selectedItems).toEqual([1, 'two']);

    const noKey = renderHook(() => useActions({ ...normalizeTable(table), rowSelectionKey: '' }));
    act(() => noKey.result.current.toggleItem('*'));
    expect(noKey.result.current.selectedItems).toEqual([]);

    const actions = renderHook(() => useActions(table));
    act(() => actions.result.current.toggleItem('a'));
    act(() => actions.result.current.toggleItem('a'));
    expect(actions.result.current.selectedItems).toEqual([]);
  });

  it('uses same-window URLs with default and explicit visit options', () => {
    const { result } = renderHook(() => useActions(table));

    act(() => {
      result.current.performAction({ key: 'show', label: 'Show', type: 'link', url: { url: '/users/a' } });
      result.current.performAction({
        key: 'edit',
        label: 'Edit',
        type: 'link',
        url: { url: '/users/a/edit', method: 'put', preserveScroll: false, preserveState: true },
      });
    });

    expect(router.visit).toHaveBeenNthCalledWith(1, '/users/a', { method: 'get', preserveScroll: false, preserveState: false });
    expect(router.visit).toHaveBeenNthCalledWith(2, '/users/a/edit', { method: 'put', preserveScroll: false, preserveState: true });
  });

  it('executes endpoint-less actions and sends default endpoint payloads', () => {
    const onExecuted = vi.fn();
    const { result } = renderHook(() => useActions(table, { onExecuted }));
    const noEndpoint: TableAction = { key: 'local', label: 'Local', type: 'action' };
    const customWithEndpoint: TableAction = { key: 'custom', label: 'Custom', type: 'custom', endpoint: '/ignored' };

    act(() => {
      result.current.performAction(noEndpoint);
      result.current.performAction(customWithEndpoint);
    });
    expect(onExecuted).toHaveBeenCalledWith({ action: noEndpoint });
    expect(onExecuted).toHaveBeenCalledWith({ action: customWithEndpoint });

    act(() => result.current.performAction({ key: 'archive', label: 'Archive', type: 'action', endpoint: '/archive' }));
    expect(result.current.isPerformingAction).toBe(true);
    expect(router.visit).toHaveBeenCalledWith(
      '/archive',
      expect.objectContaining({
        data: expect.objectContaining({ keys: [], selectionMode: 'page', data: {} }),
      }),
    );
    const visitOptions = vi.mocked(router.visit).mock.calls.at(-1)?.[1] as { onSuccess: () => void; onFinish: () => void };
    act(() => visitOptions.onSuccess());
    act(() => visitOptions.onFinish());
    expect(result.current.isPerformingAction).toBe(false);
    expect(onExecuted).toHaveBeenCalledWith({ action: expect.objectContaining({ key: 'archive' }) });
  });
});
