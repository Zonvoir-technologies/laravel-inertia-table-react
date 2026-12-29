import { useCallback, useEffect, useState, type RefObject } from 'react';
import type { TableColumn } from '../types/table';

const isStickyColumn = (column: TableColumn): boolean =>
  Boolean(column.sticky ?? column.meta.defaultToSticky);

const columnSelector = (attribute: string): string => {
  const escapedAttribute: string =
    typeof CSS !== 'undefined' && typeof CSS.escape === 'function'
      ? CSS.escape(attribute)
      : attribute.replace(/"/g, '\\"');

  return `th[data-column="${escapedAttribute}"]`;
};

export function useStickyColumns(
  tableElementRef: RefObject<HTMLTableElement | null>,
  visibleColumns: TableColumn[],
) {
  const [stickyOffsets, setStickyOffsets] = useState<Record<string, number>>({});
  const [stickySides, setStickySides] = useState<Record<string, 'left' | 'right'>>({});

  const stickySideFor = useCallback(
    (column: TableColumn): 'left' | 'right' => {
      const index: number = visibleColumns.findIndex(
        (visibleColumn: TableColumn): boolean => visibleColumn.attribute === column.attribute,
      );
      return index >= visibleColumns.length / 2 ? 'right' : 'left';
    },
    [visibleColumns],
  );

  const measureStickyOffsets = useCallback(async (): Promise<void> => {
    const table = tableElementRef.current;

    if (!table) {
      setStickyOffsets({});
      setStickySides({});
      return;
    }

    const offsets: Record<string, number> = {};
    const sides: Record<string, 'left' | 'right'> = {};
    let leftOffset = 0;
    let rightOffset = 0;

    for (const column of visibleColumns) {
      if (!isStickyColumn(column) || stickySideFor(column) !== 'left') {
        continue;
      }

      offsets[column.attribute] = leftOffset;
      sides[column.attribute] = 'left';

      const headerCell = table.querySelector<HTMLElement>(columnSelector(column.attribute));
      leftOffset += headerCell?.offsetWidth ?? 0;
    }

    for (const column of [...visibleColumns].reverse()) {
      if (!isStickyColumn(column) || stickySideFor(column) !== 'right') {
        continue;
      }

      offsets[column.attribute] = rightOffset;
      sides[column.attribute] = 'right';

      const headerCell = table.querySelector<HTMLElement>(columnSelector(column.attribute));
      rightOffset += headerCell?.offsetWidth ?? 0;
    }

    setStickyOffsets(offsets);
    setStickySides(sides);
  }, [stickySideFor, tableElementRef, visibleColumns]);

  useEffect(() => {
    void measureStickyOffsets();

    if (typeof ResizeObserver === 'undefined' || !tableElementRef.current) {
      return;
    }

    const observer = new ResizeObserver((): void => {
      void measureStickyOffsets();
    });
    observer.observe(tableElementRef.current);

    return () => {
      observer.disconnect();
    };
  }, [measureStickyOffsets, tableElementRef]);

  return { stickyOffsets, stickySides, measureStickyOffsets };
}
