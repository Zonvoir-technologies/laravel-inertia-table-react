import { useCallback, useEffect, useRef, useState } from 'react';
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

const xsrfToken = (): string | null => {
  if (typeof document === 'undefined') {
    return null;
  }

  const cookie: string | undefined = document.cookie
    .split('; ')
    .find((value: string): boolean => value.startsWith('XSRF-TOKEN='));

  if (!cookie) {
    return null;
  }

  try {
    return decodeURIComponent(cookie.slice('XSRF-TOKEN='.length));
  } catch {
    return null;
  }
};

const xsrfHeaders = (): Record<string, string> => {
  const token: string | null = xsrfToken();

  return token ? { 'X-XSRF-TOKEN': token } : {};
};

export function useColumnPersistence(
  options: UseColumnPersistenceOptions = {}
): UseColumnPersistenceReturn {
  const [isSaving, setIsSaving] = useState(false);
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const debounceMs = options.debounceMs ?? 300;

  useEffect(() => {
    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
    };
  }, []);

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
      typeof col === 'string' ? col : (col.attribute ?? col.key ?? col.name ?? '')
    ).filter(Boolean);

    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }

    return new Promise<boolean>((resolve) => {
      debounceTimerRef.current = setTimeout(async () => {
        setIsSaving(true);
        try {
          const endpoint = resolveEndpoint(false);
          const headers: Record<string, string> = {
            'Content-Type': 'application/json',
            'Accept': 'application/json',
            'X-Requested-With': 'XMLHttpRequest',
            ...xsrfHeaders(),
          };

          const response = await fetch(endpoint, {
            method: 'POST',
            credentials: 'same-origin',
            headers,
            body: JSON.stringify({
              table: tableName,
              columns: columnKeys,
            }),
          });

          resolve(response.ok);
        } catch {
          resolve(false);
        } finally {
          setIsSaving(false);
        }
      }, debounceMs);
    });
  }, [debounceMs, resolveEndpoint, resolveTableName]);

  const resetColumnOrder = useCallback(async (): Promise<boolean> => {
    const tableName = resolveTableName();
    if (!tableName) {
      return false;
    }

    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }

    setIsSaving(true);
    try {
      const endpoint = resolveEndpoint(true);
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
        ...xsrfHeaders(),
      };

      const response = await fetch(endpoint, {
        method: 'DELETE',
        credentials: 'same-origin',
        headers,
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
