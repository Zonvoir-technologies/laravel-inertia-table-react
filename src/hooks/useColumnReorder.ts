import { createContext, useContext, useRef } from 'react';
import type { TableDefinition, TableResource } from '../types/table';
import type { TableApi } from './useTable';
import { useColumnPersistence } from './useColumnPersistence';

interface ColumnOrderOptions {
  table?: TableDefinition | TableResource;
  tableApi?: Pick<TableApi, 'reorderColumns'>;
  onReorder?: (order: string[]) => void;
  onPersistError?: (order: string[]) => void;
}

export function useColumnOrderController(table?: TableDefinition | TableResource) {
  const persistence = useColumnPersistence({ table });
  const revisionRef = useRef(0);
  return { ...persistence, revisionRef };
}

export const ColumnOrderContext = createContext<ReturnType<typeof useColumnOrderController> | null>(null);

/** The header and dropdown share one debounce and request counter within a table. */
export function useColumnReorder({ table, tableApi, onReorder, onPersistError }: ColumnOrderOptions) {
  const shared = useContext(ColumnOrderContext);
  const standalone = useColumnOrderController(shared ? undefined : table);
  const { revisionRef, persistColumnOrder, resetColumnOrder } = shared ?? standalone;
  const apply = onReorder ?? tableApi?.reorderColumns;
  const persisted = Boolean(table?.name || table?.meta?.table);

  const reorder = async (order: string[], previous: string[]) => {
    const id = ++revisionRef.current;
    apply?.(order);
    if (!persisted) return;
    const saved = await persistColumnOrder(order);
    if (id !== revisionRef.current || saved) return;
    apply?.(previous);
    onPersistError?.(order);
  };

  const reset = async (order: string[], previous: string[]) => {
    const id = ++revisionRef.current;
    const saved = !persisted || await resetColumnOrder();
    if (id !== revisionRef.current) return;
    if (!saved) {
      onPersistError?.(previous);
      return;
    }
    if (order.length) apply?.(order);
  };

  return { reorder, reset };
}
