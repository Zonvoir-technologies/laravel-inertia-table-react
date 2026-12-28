import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { TableDefinition, TableRow, TableRowKey } from '../types/table';

export function useTableSelection<T extends TableRow>(
  rows: T[],
  tableDefinition: TableDefinition<T>,
  selectableProp: boolean,
  search: string,
) {
  const [selectedRows, setSelectedRows] = useState<Set<TableRowKey>>(() => new Set<TableRowKey>());
  const clearSelection = useCallback((): void => {
    setSelectedRows(new Set<TableRowKey>());
  }, []);

  const rowSelectionKey = tableDefinition.rowSelectionKey;
  const selectable = selectableProp && tableDefinition.selectable;
  const persistRowSelectionAcrossPages = tableDefinition.persistRowSelectionAcrossPages;

  const rowKey = useCallback(
    (row: T): TableRowKey | null => {
      if (!rowSelectionKey) {
        return null;
      }

      const value = row[rowSelectionKey];
      return typeof value === 'string' || typeof value === 'number' ? value : null;
    },
    [rowSelectionKey],
  );

  const selectableRows = useMemo(
    (): T[] => rows.filter((row: T): boolean => row._selectable !== false && rowKey(row) !== null),
    [rowKey, rows],
  );

  const hasSelectableRows = selectable && selectableRows.length > 0;
  const selectedRowKeys = useMemo(
    (): TableRowKey[] => Array.from(selectedRows),
    [selectedRows],
  );

  const allVisibleRowsSelected =
    hasSelectableRows &&
    selectableRows.every((row: T): boolean => {
      const key: TableRowKey | null = rowKey(row);
      return key !== null && selectedRows.has(key);
    });

  const rowsSignature = rows.map((row: T): TableRowKey | null => rowKey(row)).join('\u001f');
  const prevRowsSignatureRef = useRef(rowsSignature);
  const lastSearchRef = useRef(search);

  useEffect(() => {
    if (prevRowsSignatureRef.current === rowsSignature) {
      return;
    }
    prevRowsSignatureRef.current = rowsSignature;

    const currentSearch = search;
    if (!persistRowSelectionAcrossPages || currentSearch !== lastSearchRef.current) {
      clearSelection();
    }
    lastSearchRef.current = currentSearch;
  }, [clearSelection, persistRowSelectionAcrossPages, rowsSignature, search]);

  const toggleRowSelection = useCallback(
    (row: T): void => {
      const key: TableRowKey | null = rowKey(row);

      if (key === null) {
        return;
      }

      setSelectedRows((prev) => {
        const next = new Set(prev);
        if (next.has(key)) {
          next.delete(key);
        } else {
          next.add(key);
        }
        return next;
      });
    },
    [rowKey],
  );

  const toggleAllVisibleRows = useCallback((): void => {
    setSelectedRows((prev) => {
      const next = new Set(prev);
      if (allVisibleRowsSelected) {
        selectableRows.forEach((row: T): void => {
          const key = rowKey(row);
          if (key !== null) next.delete(key);
        });
      } else {
        selectableRows.forEach((row: T): void => {
          const key = rowKey(row);
          if (key !== null) next.add(key);
        });
      }
      return next;
    });
  }, [allVisibleRowsSelected, rowKey, selectableRows]);

  const toggleItem = useCallback(
    (key: TableRowKey | '*'): void => {
      if (key === '*') {
        toggleAllVisibleRows();
        return;
      }

      const row: T | undefined = rows.find((currentRow: T): boolean => rowKey(currentRow) === key);

      if (row) {
        toggleRowSelection(row);
      }
    },
    [rowKey, rows, toggleAllVisibleRows, toggleRowSelection],
  );

  return {
    rowKey, selectedRows, selectedRowKeys, clearSelection, selectable, hasSelectableRows,
    allVisibleRowsSelected, toggleItem, toggleAllVisibleRows, toggleRowSelection,
  };
}
