import type { CSSProperties, DragEvent, MouseEvent, ReactNode } from 'react';
import { twMerge } from 'tailwind-merge';
import { visitUrl } from '../helpers/visitUrl';
import { isModifiedClick } from '../helpers/tableHelpers';
import { safeNavigationUrl } from '../helpers/safeUrl';
import type { TableCellValue, TableColumn, TableRow, TableUrl, TableUrlValue } from '../types/table';
import { useTableConfiguration } from '../config/tableConfig';

export type CellClickPayload<T extends TableRow = TableRow> = {
  name?: string;
  row: T;
  column: TableColumn;
  value: TableCellValue;
  event: MouseEvent;
};

export type TableCellProps = {
  as?: 'td' | 'th';
  column: TableColumn;
  row?: TableRow;
  value?: TableCellValue;
  stickyOffset?: number;
  stickySide?: 'left' | 'right';
  ariaSort?: 'ascending' | 'descending' | 'none';
  clickable?: boolean;
  autoVisit?: boolean;
  hasClickListener?: boolean;
  className?: string;
  draggable?: boolean;
  children?: ReactNode;
  onClick?: (payload: CellClickPayload) => void;
  onDragStart?: (event: DragEvent<HTMLTableCellElement>) => void;
  onDragOver?: (event: DragEvent<HTMLTableCellElement>) => void;
  onDragLeave?: (event: DragEvent<HTMLTableCellElement>) => void;
  onDrop?: (event: DragEvent<HTMLTableCellElement>) => void;
  onDragEnd?: (event: DragEvent<HTMLTableCellElement>) => void;
};

const alignmentClasses: Record<string, string> = {
  center: 'text-center',
  left: 'text-left',
  right: 'text-right',
};

const cssSize = (value: string | number | null | undefined): string | undefined => {
  if (value === null || value === undefined) {
    return undefined;
  }

  return typeof value === 'number' ? `${value}px` : value;
};

export default function TableCell({
  as = 'td',
  column,
  row,
  value,
  stickyOffset,
  stickySide = 'left',
  ariaSort,
  clickable = false,
  autoVisit = true,
  hasClickListener = false,
  className,
  draggable,
  children,
  onClick,
  onDragStart,
  onDragOver,
  onDragLeave,
  onDrop,
  onDragEnd,
}: TableCellProps) {
  const tableConfig = useTableConfiguration();

  const isSticky = Boolean(column.sticky ?? column.meta.defaultToSticky);

  const columnUrl: TableUrlValue = row?._column_urls?.[column.attribute] ?? null;

  const cellValue: TableCellValue =
    value !== undefined ? value : ((row?.[column.attribute] ?? '') as TableCellValue);

  const normalizedUrl: TableUrl | null = (() => {
    if (!columnUrl) {
      return null;
    }

    const normalized = typeof columnUrl === 'string' ? { url: columnUrl, target: null } : columnUrl;
    const url = safeNavigationUrl(normalized.url);
    return url ? { ...normalized, url } : null;
  })();

  const isLinked = Boolean(normalizedUrl?.url);

  const emitClick = (event: MouseEvent): void => {
    if (!row) {
      return;
    }

    onClick?.({
      row,
      column,
      value: cellValue,
      event,
    });
  };

  const handleCellClick = (event: MouseEvent): void => {
    emitClick(event);
  };

  const handleLinkClick = (event: MouseEvent<HTMLAnchorElement>): void => {
    if (isModifiedClick(event)) {
      return;
    }

    event.stopPropagation();
    emitClick(event);

    const link: TableUrl | null = normalizedUrl;

    if (!link?.url || link.target || !autoVisit || hasClickListener || event.defaultPrevented) {
      return;
    }

    event.preventDefault();
    visitUrl(link.url, {
      preserveScroll: link.preserveScroll ?? false,
      preserveState: link.preserveState ?? false,
    });
  };

  const cellClasses = twMerge([
    as === 'th' ? tableConfig.classes.headerCell : tableConfig.classes.bodyCell,
    alignmentClasses[column.alignment] ?? alignmentClasses.left,
    isSticky ? `${tableConfig.classes.stickyCell} ${as === 'th' ? 'z-40' : 'z-10'}` : '',
    clickable || isLinked ? 'cursor-pointer' : '',
    as === 'td' ? column.cellClass : column.headerClass,
    className,
  ].filter(Boolean).join(' '));

  const cellStyle: CSSProperties = {
    left: isSticky && stickySide === 'left' ? `${stickyOffset ?? 0}px` : undefined,
    right: isSticky && stickySide === 'right' ? `${stickyOffset ?? 0}px` : undefined,
    width: cssSize(column.width),
    minWidth: cssSize(column.minWidth ?? column.width),
    maxWidth: cssSize(column.maxWidth),
  };

  const displayFallback =
    cellValue === null || cellValue === undefined
      ? ''
      : cellValue instanceof Date
        ? cellValue.toString()
        : String(cellValue);

  const content =
    isLinked && normalizedUrl?.url ? (
      <a
        href={normalizedUrl.url}
        target={normalizedUrl.target ?? undefined}
        rel={normalizedUrl.target === '_blank' ? 'noopener noreferrer' : undefined}
        className={tableConfig.classes.cellLink}
        onClick={handleLinkClick}
      >
        {children !== undefined ? children : displayFallback}
      </a>
    ) : children !== undefined ? (
      children
    ) : (
      displayFallback
    );

  const Component = as;

  return (
    <Component
      className={cellClasses}
      style={cellStyle}
      data-column={column.attribute}
      aria-sort={as === 'th' ? ariaSort : undefined}
      draggable={draggable}
      onClick={handleCellClick}
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
      onDragEnd={onDragEnd}
    >
      {content}
    </Component>
  );
}
