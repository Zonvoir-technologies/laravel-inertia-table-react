import { useCallback, useEffect, useRef, useState } from 'react';
import { jsonRequestHeaders } from '../helpers/requestHeaders';
import { sameOriginUrl } from '../helpers/safeUrl';
import { columnKey } from '../helpers/tableHelpers';
import type { TableColumn, TableDefinition, TableResource } from '../types/table';

export interface UseColumnPersistenceOptions {
  table?: TableDefinition | TableResource;
  tableName?: string;
  endpoint?: string;
  resetEndpoint?: string;
  debounceMs?: number;
}

export interface UseColumnPersistenceReturn {
  isSaving: boolean;
  persistColumnOrder: (columns: Array<string | TableColumn>) => Promise<boolean>;
  resetColumnOrder: () => Promise<boolean>;
}

/**
 * Persists and resets reordered table columns via same-origin JSON requests.
 *
 * Debounces saves and flushes any pending order update when the component unmounts.
 * Superseded calls resolve to `false` so callers never hang indefinitely.
 */
export function useColumnPersistence(
  options: UseColumnPersistenceOptions = {}
): UseColumnPersistenceReturn {
  const [isSaving, setIsSaving] = useState(false);
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingSaveRef = useRef<{
    tableName: string;
    endpoint: string;
    columnKeys: string[];
    resolve: (saved: boolean) => void;
  } | null>(null);
  const mountedRef = useRef(true);
  const debounceMs = options.debounceMs ?? 300;

  const sendSave = useCallback(async (
    endpoint: string,
    tableName: string,
    columnKeys: string[],
  ): Promise<boolean> => {
    const safeEndpoint = sameOriginUrl(endpoint);
    if (!safeEndpoint) {
      return false;
    }

    if (mountedRef.current) {
      setIsSaving(true);
    }

    try {
      const response = await fetch(safeEndpoint, {
        method: 'POST',
        credentials: 'same-origin',
        headers: jsonRequestHeaders(),
        body: JSON.stringify({
          table: tableName,
          columns: columnKeys,
        }),
      });

      return response.ok;
    } catch {
      return false;
    } finally {
      if (mountedRef.current) {
        setIsSaving(false);
      }
    }
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
        debounceTimerRef.current = null;
      }
      const pending = pendingSaveRef.current;
      pendingSaveRef.current = null;
      if (pending) {
        void sendSave(pending.endpoint, pending.tableName, pending.columnKeys).then(pending.resolve);
      }
    };
  }, [sendSave]);

  const resolveTableName = useCallback((): string => {
    if (options.tableName) {
      return options.tableName;
    }

    const table = options.table;
    if (table) {
      if (typeof table.name === 'string' && table.name !== '') {
        return table.name;
      }
      const tableMetaVal = table.meta?.table;
      if (typeof tableMetaVal === 'string' && tableMetaVal !== '') {
        return tableMetaVal;
      }
    }

    return '';
  }, [options.table, options.tableName]);

  const resolveEndpoint = useCallback((isReset = false): string => {
    const meta = options.table?.meta;
    if (isReset) {
      if (options.resetEndpoint) {
        return options.resetEndpoint;
      }
      if (typeof meta?.preferenceResetEndpoint === 'string') {
        return meta.preferenceResetEndpoint;
      }
    } else {
      if (options.endpoint) {
        return options.endpoint;
      }
      if (typeof meta?.preferenceEndpoint === 'string') {
        return meta.preferenceEndpoint;
      }
    }

    return '/zonvoir-table/preferences';
  }, [options.endpoint, options.resetEndpoint, options.table?.meta]);

  const persistColumnOrder = useCallback((columns: Array<string | TableColumn>): Promise<boolean> => {
    const tableName = resolveTableName();
    if (!tableName) {
      return Promise.resolve(false);
    }

    const columnKeys: string[] = columns.map((col: string | TableColumn): string =>
      columnKey(col)
    ).filter(Boolean);

    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }

    if (pendingSaveRef.current) {
      pendingSaveRef.current.resolve(false);
      pendingSaveRef.current = null;
    }

    const endpoint = resolveEndpoint(false);

    return new Promise<boolean>((resolve) => {
      pendingSaveRef.current = { tableName, endpoint, columnKeys, resolve };
      debounceTimerRef.current = setTimeout(() => {
        debounceTimerRef.current = null;
        const current = pendingSaveRef.current;
        pendingSaveRef.current = null;
        if (!current) {
          resolve(false);
          return;
        }
        void sendSave(current.endpoint, current.tableName, current.columnKeys).then(current.resolve);
      }, debounceMs);
    });
  }, [debounceMs, resolveEndpoint, resolveTableName, sendSave]);

  const resetColumnOrder = useCallback(async (): Promise<boolean> => {
    const tableName = resolveTableName();
    if (!tableName) {
      return false;
    }

    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }

    if (pendingSaveRef.current) {
      pendingSaveRef.current.resolve(false);
      pendingSaveRef.current = null;
    }

    const endpoint = sameOriginUrl(resolveEndpoint(true));
    if (!endpoint) {
      return false;
    }

    setIsSaving(true);
    try {
      const response = await fetch(endpoint, {
        method: 'DELETE',
        credentials: 'same-origin',
        headers: jsonRequestHeaders(),
        body: JSON.stringify({
          table: tableName,
        }),
      });

      return response.ok;
    } catch {
      return false;
    } finally {
      setIsSaving(false);
    }
  }, [resolveEndpoint, resolveTableName]);

  return {
    isSaving,
    persistColumnOrder,
    resetColumnOrder,
  };
}
