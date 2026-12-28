import type { MouseEvent } from 'react';
import type { TableColumn, TableDefinition, TableResource, TableRow } from '../types/table';

/**
 * Returns true when the given value is already a normalized {@link TableDefinition}.
 */
export const isTableDefinition = <T extends TableRow>(
  table: TableResource<T> | TableDefinition<T> | undefined,
): table is TableDefinition<T> => {
  return (
    Boolean(table) &&
    Array.isArray((table as TableDefinition<T>).rows) &&
    Array.isArray((table as TableDefinition<T>).columns) &&
    typeof (table as TableDefinition<T>).pagination === 'object' &&
    typeof (table as TableDefinition<T>).sorting === 'object'
  );
};

/**
 * Resolves the canonical key for a column definition.
 */
export const columnKey = (column: TableColumn | string): string =>
  typeof column === 'string' ? column : column.attribute || column.key || column.name || '';

/**
 * Returns true when a click event has modifier keys or uses a non-primary mouse button
 * (meaning the browser should handle it natively, e.g. open in a new tab).
 */
export const isModifiedClick = (event: Pick<MouseEvent, 'ctrlKey' | 'metaKey' | 'shiftKey' | 'altKey' | 'button'>): boolean =>
  event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button !== 0;
