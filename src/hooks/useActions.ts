import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { router } from '@inertiajs/react';
import { normalizeTable } from '../helpers/normalizeTable';
import { visitUrl } from '../helpers/visitUrl';
import { openExternalUrl, safeNavigationUrl, sameOriginUrl } from '../helpers/safeUrl';
import { isTableDefinition } from '../helpers/tableHelpers';
import type { TableAction, TableDefinition, TableMetaValue, TableResource, TableRow, TableRowKey } from '../types/table';

export type ActionExecutionPayload = { action: TableAction; response?: TableMetaValue };
export type ActionErrorPayload = { action: TableAction; error: unknown };
export type ActionSelectionMode = 'page' | 'all';
export type CustomActionContext = { selectionMode?: ActionSelectionMode };
export type CustomActionHandler = (
  action: TableAction,
  keys: TableRowKey[],
  onFinish: () => void,
  context?: CustomActionContext,
) => void | PromiseLike<void>;

export type LoadingActionSetter = (
  valueOrUpdater: string | null | ((prev: string | null) => string | null),
) => void;

/**
 * Executes a custom action handler and tracks its loading state.
 *
 * If the handler returns a Promise/thenable, loading clears automatically once it settles;
 * `onExecuted` is called only on success, and rejections invoke `onError` instead.
 * Sync handlers must invoke the supplied `onFinish` callback when finished.
 */
export const performCustomAction = (
  action: TableAction,
  keys: TableRowKey[],
  setLoadingAction: LoadingActionSetter,
  handler?: CustomActionHandler,
  onExecuted?: (payload: ActionExecutionPayload) => void,
  context?: CustomActionContext,
  onError?: (payload: ActionErrorPayload) => void,
): void => {
  setLoadingAction(action.key);

  let finished = false;

  const finish = (outcome: { success: true } | { success: false; error: unknown }): void => {
    if (finished) {
      return;
    }

    finished = true;

    setLoadingAction((prev) => (prev === action.key ? null : prev));

    if (outcome.success) {
      onExecuted?.({ action });
    } else {
      onError?.({ action, error: outcome.error });
    }
  };

  const onFinish = (): void => finish({ success: true });

  try {
    if (handler) {
      const result = handler(action, [...keys], onFinish, context);

      if (result && typeof result.then === 'function') {
        Promise.resolve(result).then(
          () => finish({ success: true }),
          (error: unknown) => finish({ success: false, error }),
        );
      }
    } else {
      onFinish();
    }
  } catch (error) {
    finish({ success: false, error });
    throw error;
  }
};

export type UseActionsOptions = {
  selectedKeys?: TableRowKey[];
  selectionMode?: ActionSelectionMode;
  onCustomAction?: CustomActionHandler;
  onExecuted?: (payload: ActionExecutionPayload) => void;
  /** Receives thrown or rejected custom actions and server validation errors. */
  onError?: (payload: ActionErrorPayload) => void;
};

export type UseActionsApi = {
  selectedItems: TableRowKey[];
  loadingAction: string | null;
  isPerformingAction: boolean;
  allItemsAreSelected: boolean;
  toggleItem: (key: TableRowKey | '*') => void;
  clearSelection: () => void;
  performAction: (action: TableAction, keys?: TableRowKey[], selectionMode?: ActionSelectionMode) => void;
};

const normalizeCurrentTable = <T extends TableRow>(
  table: TableResource<T> | TableDefinition<T> | undefined
): TableDefinition<T> | null => {
  if (!table) {
    return null;
  }

  return isTableDefinition(table) ? table : normalizeTable(table);
};

const rowKey = <T extends TableRow>(table: TableDefinition<T>, row: T): TableRowKey | null => {
  const key: string | null = table.rowSelectionKey;

  if (!key) {
    return null;
  }

  const value = row[key];

  return typeof value === 'string' || typeof value === 'number' ? value : null;
};

/**
 * Headless hook for row selection and executing link, server endpoint, and custom actions.
 */
export function runServerAction(
  endpoint: string,
  action: TableAction,
  data: { table: TableDefinition['meta']['table']; action: string; keys: TableRowKey[]; selectionMode: ActionSelectionMode; data: NonNullable<TableAction['data']> },
  setLoadingAction: LoadingActionSetter,
  onExecuted?: (payload: ActionExecutionPayload) => void,
  onError?: (payload: ActionErrorPayload) => void,
): void {
  setLoadingAction(action.key);
  router.visit(endpoint, {
    method: 'post',
    data,
    preserveScroll: true,
    preserveState: false,
    onSuccess: () => { onExecuted?.({ action }); },
    onError: (error) => { onError?.({ action, error }); },
    onFinish: () => setLoadingAction(previous => previous === action.key ? null : previous),
  });
}

export function useActions<T extends TableRow = TableRow>(
  table: TableResource<T> | TableDefinition<T> | undefined,
  options: UseActionsOptions = {}
): UseActionsApi {
  const [selectedItems, setSelectedItems] = useState<TableRowKey[]>([]);
  const [loadingAction, setLoadingAction] = useState<string | null>(null);

  const selectedItemsRef = useRef<TableRowKey[]>(selectedItems);
  const optionsRef = useRef(options);

  useEffect(() => {
    selectedItemsRef.current = selectedItems;
  }, [selectedItems]);

  useEffect(() => {
    optionsRef.current = options;
  }, [options]);

  const currentTable = useMemo(() => normalizeCurrentTable(table), [table]);

  const selectableKeys = useMemo<TableRowKey[]>(() => {
    if (!currentTable) {
      return [];
    }

    return currentTable.rows
      .filter((row: T): boolean => row._selectable !== false)
      .map((row: T): TableRowKey | null => rowKey(currentTable, row))
      .filter((key): key is TableRowKey => key !== null);
  }, [currentTable]);

  const activeSelectedKeys = options.selectedKeys ?? selectedItems;

  const allItemsAreSelected = useMemo<boolean>(() => {
    return selectableKeys.length > 0 && selectableKeys.every((key: TableRowKey): boolean => activeSelectedKeys.includes(key));
  }, [activeSelectedKeys, selectableKeys]);

  const toggleItem = useCallback((key: TableRowKey | '*'): void => {
    if (optionsRef.current.selectedKeys) {
      return;
    }

    if (key === '*') {
      setSelectedItems((prev) => {
        const allSelected = selectableKeys.length > 0 && selectableKeys.every((k) => prev.includes(k));
        const next = allSelected ? [] : [...selectableKeys];
        selectedItemsRef.current = next;
        return next;
      });
      return;
    }

    setSelectedItems((prev) => {
      const next = prev.includes(key)
        ? prev.filter((selectedKey: TableRowKey): boolean => selectedKey !== key)
        : [...prev, key];
      selectedItemsRef.current = next;
      return next;
    });
  }, [selectableKeys]);

  const clearSelection = useCallback((): void => {
    if (!optionsRef.current.selectedKeys) {
      selectedItemsRef.current = [];
      setSelectedItems([]);
    }
  }, []);

  const performAction = useCallback((
    action: TableAction,
    keys?: TableRowKey[],
    selectionMode?: ActionSelectionMode,
  ): void => {
    const resolvedKeys = keys ?? (optionsRef.current.selectedKeys ? [...optionsRef.current.selectedKeys] : [...selectedItemsRef.current]);
    const resolvedMode = selectionMode ?? optionsRef.current.selectionMode ?? 'page';

    if (action.url?.url) {
      const url = safeNavigationUrl(action.url.url);
      if (!url) return;
      if (action.url.target) {
        openExternalUrl(url, action.url.target);
        optionsRef.current.onExecuted?.({ action });
        return;
      }

      visitUrl(url, {
        method: action.url.method ?? 'get',
        preserveScroll: action.url.preserveScroll ?? false,
        preserveState: action.url.preserveState ?? false
      });
      return;
    }

    if (!action.endpoint || action.type === 'custom') {
      performCustomAction(
        action,
        resolvedKeys,
        setLoadingAction,
        optionsRef.current.onCustomAction,
        optionsRef.current.onExecuted,
        { selectionMode: resolvedMode },
        optionsRef.current.onError,
      );
      return;
    }

    if (!currentTable) {
      return;
    }

    const endpoint = sameOriginUrl(action.endpoint);
    if (!endpoint) return;

    runServerAction(endpoint, action, {
        table: currentTable.meta.table,
        action: action.key,
        keys: resolvedKeys,
        selectionMode: resolvedMode,
        data: action.data ?? {}
    }, setLoadingAction, optionsRef.current.onExecuted, optionsRef.current.onError);
  }, [currentTable]);

  return {
    selectedItems,
    loadingAction,
    isPerformingAction: loadingAction !== null,
    allItemsAreSelected,
    toggleItem,
    clearSelection,
    performAction
  };
}
