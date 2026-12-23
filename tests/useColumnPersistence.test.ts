import { act, renderHook } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { useColumnPersistence } from '../src/hooks/useColumnPersistence';

describe('useColumnPersistence', () => {
  let originalFetch: typeof global.fetch;

  beforeEach(() => {
    originalFetch = global.fetch;
    vi.useFakeTimers();
  });

  afterEach(() => {
    global.fetch = originalFetch;
    vi.useRealTimers();
  });

  it('persists column order to the endpoint with debounce', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, status: 200 });
    global.fetch = fetchMock;

    const { result } = renderHook(() =>
      useColumnPersistence({
        tableName: 'users-table',
        endpoint: '/zonvoir-table/preferences',
        debounceMs: 100,
      }),
    );

    let promise!: Promise<boolean>;
    act(() => {
      promise = result.current.persistColumnOrder(['name', 'email', 'status']);
    });
    expect(result.current.isSaving).toBe(false);

    await act(async () => {
      vi.advanceTimersByTime(100);
    });
    const res = await promise;

    expect(res).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith(
      '/zonvoir-table/preferences',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({
          table: 'users-table',
          columns: ['name', 'email', 'status'],
        }),
      }),
    );
  });

  it('debounces rapid persistence calls', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, status: 200 });
    global.fetch = fetchMock;

    const { result } = renderHook(() =>
      useColumnPersistence({
        tableName: 'orders-table',
        debounceMs: 200,
      }),
    );

    let promise2!: Promise<boolean>;
    act(() => {
      void result.current.persistColumnOrder(['id', 'amount']);
      vi.advanceTimersByTime(100);
      promise2 = result.current.persistColumnOrder(['amount', 'id', 'date']);
    });

    await act(async () => {
      vi.advanceTimersByTime(200);
    });
    await promise2;

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith(
      '/zonvoir-table/preferences',
      expect.objectContaining({
        body: JSON.stringify({
          table: 'orders-table',
          columns: ['amount', 'id', 'date'],
        }),
      }),
    );
  });

  it('resets column preferences using delete request', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, status: 200 });
    global.fetch = fetchMock;

    const { result } = renderHook(() =>
      useColumnPersistence({
        tableName: 'users-table',
        resetEndpoint: '/zonvoir-table/preferences/reset',
      }),
    );

    let res = false;
    await act(async () => {
      res = await result.current.resetColumnOrder();
    });

    expect(res).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith(
      '/zonvoir-table/preferences/reset',
      expect.objectContaining({
        method: 'DELETE',
        body: JSON.stringify({
          table: 'users-table',
        }),
      }),
    );
  });
});
