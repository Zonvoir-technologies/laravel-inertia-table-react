import { useEffect, useMemo, useRef, useState, type DragEvent, type KeyboardEvent, type MouseEvent, type ReactNode } from 'react';
import { useTableConfiguration } from '../../config/tableConfig';
import type {
  CardColumnUpdatedPayload,
  ImageConfig,
  KanbanCardColumnClickPayload,
  KanbanCardPayload,
  KanbanColumnPayload,
  TableCellValue,
  TableColumn,
  TableDefinition,
  TableRow,
} from '../../types/table';
import CommonIcon from '../Common/CommonIcon';
import CommonDropdown from '../Common/CommonDropdown';
import TableActions from '../TableActions';
import CellValue from '../CellValue';
import EditableValue from '../EditableValue';
import KanbanCardMovementMenu from './KanbanCardMovementMenu';
import { safeImageUrl } from '../../helpers/safeUrl';
import { columnKey } from '../../helpers/tableHelpers';

export interface KanbanCardProps {
  card: KanbanCardPayload;
  column: KanbanColumnPayload;
  allColumns?: KanbanColumnPayload[];
  table?: TableDefinition;
  draggable?: boolean;
  isDragging?: boolean;
  isDropTop?: boolean;
  isDropBottom?: boolean;
  canReorder?: boolean;
  isInFlight?: boolean;
  autoVisit?: boolean;
  onMoveTo?: (destinationKey: string) => void;
  onMoveUp?: () => void;
  onMoveDown?: () => void;
  onDragStart?: (event: DragEvent<HTMLDivElement>) => void;
  onDragEnd?: (event: DragEvent<HTMLDivElement>) => void;
  onDragOver?: (event: DragEvent<HTMLDivElement>) => void;
  onDragLeave?: (event: DragEvent<HTMLDivElement>) => void;
  onDrop?: (event: DragEvent<HTMLDivElement>) => void;
  onClick?: (event: MouseEvent<HTMLDivElement> | KeyboardEvent<HTMLDivElement>) => void;
  onColumnClick?: (payload: KanbanCardColumnClickPayload) => void;
  onColumnUpdated?: (payload: CardColumnUpdatedPayload) => void;
  onEditError?: (message: string) => void;
  children?: ReactNode;
}

const unsafeRowKeys = new Set([
  '__proto__',
  'prototype',
  'constructor',
  '_edit_key',
  '_primary_key',
  '_column_editing',
  '_column_images',
  '_actions',
]);

const safeAttribute = (value: string): string | null => (value && !unsafeRowKeys.has(value) ? value : null);

const fallbackColumn = (key: string): TableColumn => ({
  attribute: key,
  label: key.replace(/[_-]+/g, ' ').replace(/\b\w/g, (char) => char.toUpperCase()),
  type: 'text',
  sortable: false,
  toggleable: false,
  visible: true,
  alignment: 'left',
  meta: {},
});

const fieldIcon = (column: TableColumn): string | null => {
  if (column.type === 'date' || column.type === 'date-time') return 'heroicons:calendar-days';
  if (column.type === 'boolean') return 'heroicons:check-circle';
  if (column.type === 'numeric') return 'heroicons:chart-bar';
  return typeof column.meta?.icon === 'string' ? column.meta.icon : null;
};

const isInteractiveTarget = (event: { target: EventTarget | null }): boolean =>
  event.target instanceof Element && Boolean(
    event.target.closest('a, button, input, select, textarea, [role="menuitem"]'),
  );

export default function KanbanCard({
  card,
  column,
  allColumns = [],
  table,
  draggable = false,
  isDragging = false,
  isDropTop = false,
  isDropBottom = false,
  canReorder = false,
  isInFlight = false,
  autoVisit = true,
  onMoveTo,
  onMoveUp,
  onMoveDown,
  onDragStart,
  onDragEnd,
  onDragOver,
  onDragLeave,
  onDrop,
  onClick,
  onColumnClick,
  onColumnUpdated,
  onEditError,
  children,
}: KanbanCardProps) {
  const tableConfig = useTableConfiguration();
  const [failedAvatarUrl, setFailedAvatarUrl] = useState<string | null>(null);
  const wasDraggedRef = useRef(false);
  const dragResetTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (dragResetTimerRef.current !== null) {
        window.clearTimeout(dragResetTimerRef.current);
      }
    };
  }, []);

  const safeAvatarUrl = useMemo(
    (): string | null => safeImageUrl(card.avatar == null ? null : String(card.avatar)),
    [card.avatar],
  );
  const avatarFailed = Boolean(safeAvatarUrl && failedAvatarUrl === safeAvatarUrl);

  const displayTitle = useMemo((): string => {
    const title = String(card.title ?? '').trim();
    return title || `Card ${card.id}`;
  }, [card.id, card.title]);

  const avatarInitials = useMemo(
    () =>
      displayTitle
        .split(/\s+/)
        .slice(0, 2)
        .map((part) => part.charAt(0))
        .join('')
        .toUpperCase(),
    [displayTitle],
  );

  const clickable = Boolean(card._url);
  const titleColumn = table?.kanban?.titleColumn ?? null;
  const descriptionColumn = table?.kanban?.descriptionColumn ?? null;
  const avatarColumn = table?.kanban?.avatarColumn ?? null;
  const titleAttribute = titleColumn ? safeAttribute(columnKey(titleColumn)) : null;
  const descriptionAttribute = descriptionColumn ? safeAttribute(columnKey(descriptionColumn)) : null;
  const avatarAttribute = avatarColumn ? safeAttribute(columnKey(avatarColumn)) : null;

  const cardValues = useMemo(
    (): Record<string, TableCellValue> =>
      Object.fromEntries(
        Object.entries(card.values ?? {}).filter(([key]) => !unsafeRowKeys.has(key)),
      ),
    [card.values],
  );

  const cardAsRow = useMemo((): TableRow => {
    const row: TableRow = {
      id: card.id,
      _edit_key: card._edit_key ?? card.id,
      ...cardValues,
      title: card.title,
      description: card.description,
      avatar: card.avatar,
      group: card.group,
      _primary_key: card._edit_key ?? card.id,
      _url: card._url,
      _column_images: card._column_images ?? {},
      _column_editing: card._column_editing ?? {},
      _actions: card.actions ?? [],
    };
    if (titleAttribute && !Object.prototype.hasOwnProperty.call(cardValues, titleAttribute)) {
      row[titleAttribute] = card.title ?? null;
    }
    if (descriptionAttribute && !Object.prototype.hasOwnProperty.call(cardValues, descriptionAttribute)) {
      row[descriptionAttribute] = card.description ?? null;
    }
    if (avatarAttribute && !Object.prototype.hasOwnProperty.call(cardValues, avatarAttribute)) {
      row[avatarAttribute] = card.avatar ?? null;
    }
    return row;
  }, [avatarAttribute, card, cardValues, descriptionAttribute, titleAttribute]);

  const availableDestinations = useMemo((): KanbanColumnPayload[] => {
    const allowed = card.allowed?.destinations;
    const currentKey = column.key;

    return (allColumns || []).filter((col) => {
      if (col.key === currentKey) {
        return false;
      }
      if (allowed) {
        return allowed.includes(col.key);
      }
      return true;
    });
  }, [allColumns, card.allowed?.destinations, column.key]);

  const hasMovementOptions =
    availableDestinations.length > 0 || (canReorder && card.allowed?.reorder !== false);
  const hasRowActions = Boolean(card.actions && card.actions.length > 0);

  const cardFields = useMemo(() => {
    const configured = table?.kanban?.cardColumns ?? [];
    const columns = configured.length > 0
      ? configured
      : Object.keys(cardValues).map(
          (key) => table?.columns.find((col) => columnKey(col) === key) ?? fallbackColumn(key),
        );

    return columns
      .map((col) => ({ key: columnKey(col), column: col }))
      .filter(({ key }) =>
        key !== ''
        && key !== titleAttribute
        && key !== descriptionAttribute
        && key !== avatarAttribute
        && cardValues[key] !== null
        && cardValues[key] !== undefined
        && cardValues[key] !== '',
      );
  }, [avatarAttribute, cardValues, descriptionAttribute, table?.columns, table?.kanban?.cardColumns, titleAttribute]);

  const tableClass = table?.kanban?.table ?? (typeof table?.meta?.table === 'string' ? table.meta.table : null);

  const handleDragStart = (event: DragEvent<HTMLDivElement>): void => {
    if (!draggable || isInFlight) {
      event.preventDefault();
      return;
    }

    wasDraggedRef.current = true;

    if (event.dataTransfer) {
      event.dataTransfer.effectAllowed = 'move';
      event.dataTransfer.setData('text/plain', String(card.id));
      event.dataTransfer.setData(
        'application/x-zonvoir-kanban-card',
        JSON.stringify({
          id: card.id,
          sourceColumn: column.key,
        }),
      );
    }

    onDragStart?.(event);
  };

  const handleDragEnd = (event: DragEvent<HTMLDivElement>): void => {
    onDragEnd?.(event);
    if (dragResetTimerRef.current !== null) {
      window.clearTimeout(dragResetTimerRef.current);
    }
    dragResetTimerRef.current = window.setTimeout(() => {
      dragResetTimerRef.current = null;
      wasDraggedRef.current = false;
    }, 0);
  };

  const handleClick = (event: MouseEvent<HTMLDivElement>): void => {
    if (wasDraggedRef.current) {
      wasDraggedRef.current = false;
      event.preventDefault();
      return;
    }

    if (!isInteractiveTarget(event)) {
      onClick?.(event);
    }
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    if ((event.key === 'Enter' || event.key === ' ') && !isInteractiveTarget(event)) {
      event.preventDefault();
      onClick?.(event);
    }
  };

  const handleDisplayColumnInteraction = (
    targetColumn: TableColumn | null,
    event: MouseEvent | KeyboardEvent,
    fallbackValue: TableCellValue,
  ): void => {
    if (!targetColumn) return;
    const attribute = columnKey(targetColumn);
    onColumnClick?.({
      name: card._column_editing?.[attribute]?.emit ?? targetColumn.editor?.emit ?? 'column-click',
      row: card,
      cardId: card.id,
      columnId: column.key,
      attribute,
      value: cardValues[attribute] ?? fallbackValue,
      column: targetColumn,
      event,
    });
  };

  const handleDisplayColumnUpdated = (
    targetColumn: TableColumn | null,
    payload: { value: TableCellValue; previousValue: TableCellValue; image?: ImageConfig | null },
  ): void => {
    if (targetColumn) onColumnUpdated?.({ card, column: targetColumn, ...payload });
  };

  return (
    <div
      className={[
        tableConfig.classes.kanbanCard,
        draggable && !isInFlight ? 'cursor-grab active:cursor-grabbing' : '',
        clickable && !draggable ? 'cursor-pointer' : '',
        isDragging ? tableConfig.classes.kanbanCardDragging : '',
        isDropTop ? tableConfig.classes.kanbanCardDropTop : '',
        isDropBottom ? tableConfig.classes.kanbanCardDropBottom : '',
        isInFlight ? 'opacity-60 pointer-events-none' : '',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--zt-primary,#475569)]',
      ]
        .filter(Boolean)
        .join(' ')}
      draggable={draggable && !isInFlight}
      data-card-id={card.id}
      data-test={`kanban-card-${card.id}`}
      role="article"
      tabIndex={0}
      aria-label={displayTitle}
      aria-disabled={isInFlight}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
      onClick={handleClick}
      onKeyDown={handleKeyDown}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            {draggable && tableConfig.icons.cardDragHandle ? (
              <CommonIcon
                icon={tableConfig.icons.cardDragHandle}
                className="h-3.5 w-3.5 flex-shrink-0 text-slate-400 dark:text-slate-500 cursor-grab"
                aria-hidden="true"
              />
            ) : null}

            {titleColumn ? (
              <EditableValue
                column={titleColumn}
                row={cardAsRow}
                tableClass={tableClass}
                tableName={table?.name}
                source="kanban"
                autoVisit={autoVisit}
                inlineInputClass="text-sm font-medium leading-5"
                onInteraction={(event) => handleDisplayColumnInteraction(titleColumn, event, card.title)}
                onUpdated={(payload) => handleDisplayColumnUpdated(titleColumn, payload)}
                onError={(message) => onEditError?.(message)}
              >
                <h4 className="truncate text-sm font-medium leading-5 text-slate-800 dark:text-slate-100">
                  {displayTitle}
                </h4>
              </EditableValue>
            ) : (
              <h4 className="truncate text-sm font-medium leading-5 text-slate-800 dark:text-slate-100">
                {displayTitle}
              </h4>
            )}
          </div>
        </div>

        {card.avatar || avatarColumn ? (
          <EditableValue
            column={avatarColumn ?? fallbackColumn('avatar')}
            row={cardAsRow}
            tableClass={tableClass}
            tableName={table?.name}
            source="kanban"
            autoVisit={autoVisit}
            onInteraction={(event) =>
              avatarColumn &&
              onColumnClick?.({
                name: card._column_editing?.[columnKey(avatarColumn)]?.emit ?? avatarColumn.editor?.emit ?? 'column-click',
                row: card,
                cardId: card.id,
                columnId: column.key,
                attribute: columnKey(avatarColumn),
                value: card.avatar,
                column: avatarColumn,
                event,
              })
            }
            onUpdated={(payload) =>
              onColumnUpdated?.({ card, column: avatarColumn ?? fallbackColumn('avatar'), ...payload })
            }
            onError={(message) => onEditError?.(message)}
          >
            <div className="flex size-6 shrink-0 items-center justify-center overflow-hidden rounded-full bg-slate-100 text-[10px] font-semibold text-slate-600 ring-1 ring-slate-200 dark:bg-slate-700 dark:text-slate-200 dark:ring-slate-600">
              {safeAvatarUrl && !avatarFailed ? (
                <img
                  src={safeAvatarUrl}
                  alt={`${displayTitle} avatar`}
                  className="size-full object-cover"
                  onError={() => setFailedAvatarUrl(safeAvatarUrl)}
                />
              ) : (
                <span aria-hidden="true">{avatarInitials}</span>
              )}
            </div>
          </EditableValue>
        ) : null}

        {hasMovementOptions || hasRowActions ? (
          <div
            className="flex items-center gap-1 flex-shrink-0"
            onClick={(e) => e.stopPropagation()}
            onKeyDown={(e) => e.stopPropagation()}
          >
            {hasRowActions ? (
              <TableActions
                actions={card.actions!}
                table={table}
                row={cardAsRow}
                dropdown
                triggerDataTest="card-move-trigger"
                scrollLockSelector=".zt-kanban-card-list"
                renderAfter={({ close }) =>
                  hasMovementOptions ? (
                    <>
                      <div className="my-1 border-t border-slate-100 dark:border-slate-800" />
                      <KanbanCardMovementMenu
                        destinations={availableDestinations}
                        canReorder={canReorder && card.allowed?.reorder !== false}
                        onMoveTo={(dest) => {
                          onMoveTo?.(dest);
                          close();
                        }}
                        onMoveUp={() => {
                          onMoveUp?.();
                          close();
                        }}
                        onMoveDown={() => {
                          onMoveDown?.();
                          close();
                        }}
                      />
                    </>
                  ) : null
                }
              />
            ) : hasMovementOptions ? (
              <CommonDropdown
                ariaLabel={tableConfig.labels.moveCard ?? 'Move card'}
                scrollLockSelector=".zt-kanban-card-list"
                renderTrigger={({ toggle }) => (
                  <button
                    type="button"
                    className="inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-700/60 dark:hover:text-slate-200 cursor-pointer"
                    aria-label={tableConfig.labels.moveCard ?? 'Move card'}
                    title={tableConfig.labels.moveCard ?? 'Move card'}
                    data-test="card-move-trigger"
                    onClick={(e) => {
                      e.stopPropagation();
                      toggle();
                    }}
                  >
                    <CommonIcon
                      icon={tableConfig.icons.cardActionMenu ?? 'heroicons:ellipsis-vertical'}
                      className="h-3.5 w-3.5"
                      aria-hidden="true"
                    />
                  </button>
                )}
              >
                {({ close }) => (
                  <KanbanCardMovementMenu
                    destinations={availableDestinations}
                    canReorder={canReorder && card.allowed?.reorder !== false}
                    onMoveTo={(dest) => {
                      onMoveTo?.(dest);
                      close();
                    }}
                    onMoveUp={() => {
                      onMoveUp?.();
                      close();
                    }}
                    onMoveDown={() => {
                      onMoveDown?.();
                      close();
                    }}
                  />
                )}
              </CommonDropdown>
            ) : null}
          </div>
        ) : null}
      </div>

      {descriptionColumn ? (
        <EditableValue
          column={descriptionColumn}
          row={cardAsRow}
          tableClass={tableClass}
          tableName={table?.name}
          source="kanban"
          autoVisit={autoVisit}
          onInteraction={(event) => handleDisplayColumnInteraction(descriptionColumn, event, card.description)}
          onUpdated={(payload) => handleDisplayColumnUpdated(descriptionColumn, payload)}
          onError={(message) => onEditError?.(message)}
        >
          <p
            className={[
              'mt-0.5 line-clamp-2 text-xs leading-[1.125rem] text-slate-500 dark:text-slate-400',
              card.description ? '' : 'italic opacity-70',
            ]
              .filter(Boolean)
              .join(' ')}
          >
            {card.description || 'Add description'}
          </p>
        </EditableValue>
      ) : card.description ? (
        <p className="mt-0.5 line-clamp-2 text-xs leading-[1.125rem] text-slate-500 dark:text-slate-400">
          {card.description}
        </p>
      ) : null}

      {children ?? (
        cardFields.length > 0 ? (
          <div className="mt-2.5">
            <dl className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
              {cardFields.map((field) => {
                const icon = fieldIcon(field.column);
                return (
                  <div
                    key={field.key}
                    data-test={`card-meta-${field.key}`}
                    className="flex min-w-0 items-center gap-1 text-[11px] leading-4 text-slate-500 dark:text-slate-400"
                    title={field.column.label}
                  >
                    <dt className="sr-only">{field.column.label}</dt>
                    {icon ? (
                      <CommonIcon
                        icon={icon}
                        className="size-3.5 shrink-0"
                        aria-hidden="true"
                      />
                    ) : null}
                    <dd className="min-w-0 break-words">
                      <EditableValue
                        column={field.column}
                        row={cardAsRow}
                        tableClass={tableClass}
                        tableName={table?.name}
                        source="kanban"
                        autoVisit={autoVisit}
                        onInteraction={(event) =>
                          onColumnClick?.({
                            name: card._column_editing?.[field.key]?.emit ?? field.column.editor?.emit ?? 'column-click',
                            row: card,
                            cardId: card.id,
                            columnId: column.key,
                            attribute: field.key,
                            value: cardValues[field.key],
                            column: field.column,
                            event,
                          })
                        }
                        onUpdated={(payload) =>
                          onColumnUpdated?.({ card, column: field.column, ...payload })
                        }
                        onError={(message) => onEditError?.(message)}
                      >
                        {({ row: editedRow }) => (
                          <CellValue column={field.column} row={editedRow} />
                        )}
                      </EditableValue>
                    </dd>
                  </div>
                );
              })}
            </dl>
          </div>
        ) : null
      )}
    </div>
  );
}
