import {
  memo,
  useEffect,
  useRef,
  useState,
  type DragEvent,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
} from 'react';
import { useTableConfiguration } from '../../config/tableConfig';
import type {
  CardColumnUpdatedPayload,
  KanbanCardClickPayload,
  KanbanCardColumnClickPayload,
  KanbanCardPayload,
  KanbanColumnPayload,
  KanbanPaginationMode,
  TableDefinition,
  TableEmptyState,
} from '../../types/table';
import { MAX_REORDER_CARDS } from '../../helpers/kanbanLimits';
import KanbanCard, { type KanbanCardProps } from './KanbanCard';
import KanbanEmptyState from './KanbanEmptyState';
import CommonIcon from '../Common/CommonIcon';

// The menu reads destination keys and labels. Event handlers always use the latest list order.
const CardContent = memo(KanbanCard, (before, after) => {
  const destinations = before.allColumns ?? [];
  return before.card === after.card && before.column.key === after.column.key &&
    before.table === after.table && before.autoVisit === after.autoVisit &&
    before.draggable === after.draggable && before.isDragging === after.isDragging &&
    before.isDropTop === after.isDropTop && before.isDropBottom === after.isDropBottom &&
    before.canReorder === after.canReorder && before.isInFlight === after.isInFlight &&
    destinations.length === after.allColumns?.length &&
    destinations.every((item, index) => item.key === after.allColumns?.[index]?.key &&
      item.label === after.allColumns[index]?.label);
});

function ListCard(props: KanbanCardProps) {
  const latest = useRef(props);
  useEffect(() => { latest.current = props; });
  const handlers = {
    onDragStart: event => latest.current.onDragStart?.(event),
    onDragEnd: event => latest.current.onDragEnd?.(event),
    onDragOver: event => latest.current.onDragOver?.(event),
    onDragLeave: event => latest.current.onDragLeave?.(event),
    onMoveTo: key => latest.current.onMoveTo?.(key),
    onMoveUp: () => latest.current.onMoveUp?.(),
    onMoveDown: () => latest.current.onMoveDown?.(),
    onClick: event => latest.current.onClick?.(event),
    onColumnClick: payload => latest.current.onColumnClick?.(payload),
    onColumnUpdated: payload => latest.current.onColumnUpdated?.(payload),
    onEditError: message => latest.current.onEditError?.(message),
  } satisfies Partial<KanbanCardProps>;
  return <CardContent {...props} {...handlers} />;
}


export type KanbanCardSlotProps = {
  card: KanbanCardPayload;
  column: KanbanColumnPayload;
  allColumns: KanbanColumnPayload[];
  table?: TableDefinition;
  draggable: boolean;
  isDragging: boolean;
  isInFlight: boolean;
  onDragStart: (event: DragEvent<HTMLDivElement>) => void;
  onDragEnd: () => void;
  onDragOver: (event: DragEvent<HTMLDivElement>) => void;
  onDragLeave: (event: DragEvent<HTMLDivElement>) => void;
  dragProps: {
    draggable: boolean;
    onDragStart: (event: DragEvent<HTMLDivElement>) => void;
    onDragEnd: () => void;
  };
  onClick: (event: MouseEvent<HTMLDivElement> | KeyboardEvent<HTMLDivElement>) => void;
};

export interface KanbanCardListProps {
  column: KanbanColumnPayload;
  allColumns?: KanbanColumnPayload[];
  table?: TableDefinition;
  emptyState?: false | TableEmptyState;
  canMove?: boolean;
  canReorder?: boolean;
  isValidDropTarget?: boolean;
  activeDragCardId?: string | number | null;
  inFlightCardIds?: Set<string>;
  isLoadingMore?: boolean;
  isLoadMoreFailed?: boolean;
  paginationMode?: KanbanPaginationMode;
  autoVisit?: boolean;
  renderCard?: (props: KanbanCardSlotProps) => ReactNode;
  renderEmpty?: (props: { column: KanbanColumnPayload; emptyState: TableEmptyState }) => ReactNode;
  onCardMove?: (cardId: string | number, destinationKey: string, targetIndex?: number) => void;
  onCardReorder?: (cardIds: Array<string | number>) => void;
  onCardDragStart?: (card: KanbanCardPayload, columnKey: string) => void;
  onCardDragEnd?: () => void;
  onCardClick?: (payload: KanbanCardClickPayload) => void;
  onCardColumnClick?: (payload: KanbanCardColumnClickPayload) => void;
  onCardColumnUpdated?: (payload: CardColumnUpdatedPayload) => void;
  onEditError?: (message: string) => void;
  onLoadMore?: () => void;
}

export default function KanbanCardList({
  column,
  allColumns = [],
  table,
  emptyState = false,
  canMove = true,
  canReorder: reorderEnabled = false,
  isValidDropTarget = false,
  activeDragCardId = null,
  inFlightCardIds = new Set<string>(),
  isLoadingMore = false,
  isLoadMoreFailed = false,
  paginationMode = 'infinite',
  autoVisit = true,
  renderCard,
  renderEmpty,
  onCardMove,
  onCardReorder,
  onCardDragStart,
  onCardDragEnd,
  onCardClick,
  onCardColumnClick,
  onCardColumnUpdated,
  onEditError,
  onLoadMore,
}: KanbanCardListProps) {
  const tableConfig = useTableConfiguration();
  const [isDragOverList, setIsDragOverList] = useState(false);
  const [dropTargetCardId, setDropTargetCardId] = useState<string | number | null>(null);
  const [dropPosition, setDropPosition] = useState<'top' | 'bottom' | null>(null);

  const cardListElementRef = useRef<HTMLDivElement | null>(null);
  const infiniteScrollSentinelRef = useRef<HTMLDivElement | null>(null);
  const infiniteLoadRequestedRef = useRef(false);
  const prevPageRef = useRef<number | undefined>(column.pagination?.page);
  const onLoadMoreRef = useRef(onLoadMore);
  const isLoadingMoreRef = useRef(isLoadingMore);
  const isLoadMoreFailedRef = useRef(isLoadMoreFailed);

  useEffect(() => {
    onLoadMoreRef.current = onLoadMore;
  }, [onLoadMore]);

  useEffect(() => {
    isLoadingMoreRef.current = isLoadingMore;
  }, [isLoadingMore]);

  useEffect(() => {
    if (isLoadMoreFailedRef.current && !isLoadMoreFailed) {
      infiniteLoadRequestedRef.current = false;
    }
    isLoadMoreFailedRef.current = isLoadMoreFailed;
  }, [isLoadMoreFailed]);

  const cards = column.cards || [];
  const canReorder = reorderEnabled && cards.length <= MAX_REORDER_CARDS;
  const hasCards = cards.length > 0;
  const configuredEmptyState: TableEmptyState = emptyState || {};
  const currentPage = column.pagination?.page;
  const hasMore = Boolean(column.pagination?.hasMore);

  useEffect(() => {
    if (currentPage !== prevPageRef.current) {
      prevPageRef.current = currentPage;
      infiniteLoadRequestedRef.current = false;
    }
  }, [currentPage]);

  useEffect(() => {
    const sentinel = infiniteScrollSentinelRef.current;
    if (
      paginationMode !== 'infinite'
      || !hasMore
      || !sentinel
      || typeof IntersectionObserver === 'undefined'
    ) {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const isVisible = entries.some((entry) => entry.isIntersecting);
        if (!isVisible) {
          if (!isLoadingMoreRef.current) {
            infiniteLoadRequestedRef.current = false;
          }
          return;
        }

        if (
          !isLoadingMoreRef.current
          && !isLoadMoreFailedRef.current
          && !infiniteLoadRequestedRef.current
        ) {
          infiniteLoadRequestedRef.current = true;
          onLoadMoreRef.current?.();
        }
      },
      {
        root: cardListElementRef.current,
        rootMargin: '0px 0px 200px 0px',
        threshold: 0.01,
      },
    );

    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [currentPage, hasMore, isLoadingMore, isLoadMoreFailed, paginationMode]);

  const canDragCard = (card: KanbanCardPayload): boolean => {
    if (inFlightCardIds.has(String(card.id))) {
      return false;
    }
    const canReorderThisCard = canReorder && card.allowed?.reorder !== false;
    const allowedDestinations = card.allowed?.destinations;
    const hasDestination = allowedDestinations
      ? allowedDestinations.some((dest) => dest !== column.key)
      : allColumns.length > 1 || allColumns.length === 0;
    const canMoveThisCard = canMove && hasDestination;
    return canReorderThisCard || canMoveThisCard;
  };

  const handleListDragOver = (event: DragEvent<HTMLDivElement>): void => {
    if (!isValidDropTarget) {
      return;
    }
    event.preventDefault();
    if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';
    setIsDragOverList(true);
  };

  const handleListDragLeave = (event: DragEvent<HTMLDivElement>): void => {
    const currentTarget = event.currentTarget;
    const relatedTarget = event.relatedTarget as Node | null;
    if (!currentTarget || (relatedTarget && currentTarget.contains(relatedTarget))) {
      return;
    }
    setIsDragOverList(false);
    setDropTargetCardId(null);
    setDropPosition(null);
  };

  const handleCardDragOver = (event: DragEvent<HTMLDivElement>, targetCard: KanbanCardPayload): void => {
    if (!isValidDropTarget) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';

    setDropTargetCardId(targetCard.id);

    const cardElement = event.currentTarget;
    if (cardElement) {
      const rect = cardElement.getBoundingClientRect();
      const midY = rect.top + rect.height / 2;
      setDropPosition(event.clientY < midY ? 'top' : 'bottom');
    }
  };

  const handleCardDragLeave = (_event: DragEvent<HTMLDivElement>, targetCard: KanbanCardPayload): void => {
    if (dropTargetCardId === targetCard.id) {
      setDropTargetCardId(null);
      setDropPosition(null);
    }
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>): void => {
    event.preventDefault();
    event.stopPropagation();
    setIsDragOverList(false);

    const cardId = event.dataTransfer?.getData('text/plain') || activeDragCardId;
    if (!cardId) {
      return;
    }

    const rawCardMeta = event.dataTransfer?.getData('application/x-zonvoir-kanban-card');
    let sourceColumn = column.key;
    if (rawCardMeta) {
      try {
        const parsed = JSON.parse(rawCardMeta);
        sourceColumn = parsed.sourceColumn || sourceColumn;
      } catch {
        // ignore
      }
    }

    const isSameColumn = sourceColumn === column.key;

    if (isSameColumn) {
      if (canReorder && dropTargetCardId && String(dropTargetCardId) !== String(cardId)) {
        const currentIds = cards.map((c) => c.id);
        const fromIndex = currentIds.findIndex((id) => String(id) === String(cardId));
        let toIndex = currentIds.findIndex((id) => String(id) === String(dropTargetCardId));

        if (fromIndex !== -1 && toIndex !== -1) {
          if (dropPosition === 'bottom' && fromIndex < toIndex) {
            // toIndex stays
          } else if (dropPosition === 'bottom' && fromIndex > toIndex) {
            toIndex += 1;
          } else if (dropPosition === 'top' && fromIndex < toIndex) {
            toIndex -= 1;
          }

          const newOrder = [...currentIds];
          const [removed] = newOrder.splice(fromIndex, 1);
          newOrder.splice(toIndex, 0, removed);

          onCardReorder?.(newOrder);
        }
      }
    } else {
      let targetIndex: number | undefined;
      if (dropTargetCardId) {
        const idx = cards.findIndex((c) => String(c.id) === String(dropTargetCardId));
        if (idx !== -1) {
          targetIndex = dropPosition === 'bottom' ? idx + 1 : idx;
        }
      }

      onCardMove?.(cardId, column.key, targetIndex);
    }

    setDropTargetCardId(null);
    setDropPosition(null);
  };

  const handleMoveCardUp = (cardIndex: number): void => {
    if (cardIndex <= 0) return;
    const currentIds = cards.map((c) => c.id);
    const newOrder = [...currentIds];
    const [card] = newOrder.splice(cardIndex, 1);
    newOrder.splice(cardIndex - 1, 0, card);
    onCardReorder?.(newOrder);
  };

  const handleMoveCardDown = (cardIndex: number): void => {
    if (cardIndex >= cards.length - 1) return;
    const currentIds = cards.map((c) => c.id);
    const newOrder = [...currentIds];
    const [card] = newOrder.splice(cardIndex, 1);
    newOrder.splice(cardIndex + 1, 0, card);
    onCardReorder?.(newOrder);
  };

  const handleCardDragStart = (event: DragEvent<HTMLDivElement>, card: KanbanCardPayload): void => {
    if (inFlightCardIds.has(String(card.id))) {
      event.preventDefault();
      return;
    }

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

    onCardDragStart?.(card, column.key);
  };

  const handleCardDragEnd = (): void => {
    setDropTargetCardId(null);
    setDropPosition(null);
    onCardDragEnd?.();
  };

  return (
    <div
      ref={cardListElementRef}
      className={[
        tableConfig.classes.kanbanCardList,
        isDragOverList && isValidDropTarget ? tableConfig.classes.kanbanCardListDropTarget : '',
      ]
        .filter(Boolean)
        .join(' ')}
      data-test="kanban-card-list"
      onDragOver={handleListDragOver}
      onDragLeave={handleListDragLeave}
      onDrop={handleDrop}
    >
      {hasCards ? (
        cards.map((card, index) => {
          const cardInFlight = inFlightCardIds.has(String(card.id));
          const cardDraggable = canDragCard(card);
          const isCardDragging = String(activeDragCardId) === String(card.id);

          if (renderCard) {
            return (
              <div key={String(card.id)}>
                {renderCard({
                  card,
                  column,
                  allColumns,
                  table,
                  draggable: cardDraggable,
                  isDragging: isCardDragging,
                  isInFlight: cardInFlight,
                  onDragStart: (event) => handleCardDragStart(event, card),
                  onDragEnd: handleCardDragEnd,
                  onDragOver: (event) => handleCardDragOver(event, card),
                  onDragLeave: (event) => handleCardDragLeave(event, card),
                  dragProps: {
                    draggable: cardDraggable,
                    onDragStart: (event) => handleCardDragStart(event, card),
                    onDragEnd: handleCardDragEnd,
                  },
                  onClick: (event) =>
                    onCardClick?.({
                      row: card,
                      cardId: card.id,
                      columnId: column.key,
                      url: card._url ?? null,
                      event,
                    }),
                })}
              </div>
            );
          }

          return (
            <ListCard
              key={String(card.id)}
              card={card}
              column={column}
              allColumns={allColumns}
              table={table}
              autoVisit={autoVisit}
              draggable={cardDraggable}
              isDragging={isCardDragging}
              isDropTop={String(dropTargetCardId) === String(card.id) && dropPosition === 'top'}
              isDropBottom={String(dropTargetCardId) === String(card.id) && dropPosition === 'bottom'}
              canReorder={canReorder}
              isInFlight={cardInFlight}
              onDragStart={(event) => handleCardDragStart(event, card)}
              onDragEnd={handleCardDragEnd}
              onDragOver={(event) => handleCardDragOver(event, card)}
              onDragLeave={(event) => handleCardDragLeave(event, card)}
              onMoveTo={(destKey) => onCardMove?.(card.id, destKey, undefined)}
              onMoveUp={() => handleMoveCardUp(index)}
              onMoveDown={() => handleMoveCardDown(index)}
              onClick={(event) =>
                onCardClick?.({
                  row: card,
                  cardId: card.id,
                  columnId: column.key,
                  url: card._url ?? null,
                  event,
                })
              }
              onColumnClick={onCardColumnClick}
              onColumnUpdated={onCardColumnUpdated}
              onEditError={onEditError}
            />
          );
        })
      ) : renderEmpty ? (
        renderEmpty({ column, emptyState: configuredEmptyState })
      ) : (
        <KanbanEmptyState
          title={configuredEmptyState.title}
          message={configuredEmptyState.message}
          icon={configuredEmptyState.icon}
          action={configuredEmptyState.action}
          table={table}
        />
      )}

      {reorderEnabled && !canReorder && (
        <p role="status">{tableConfig.labels.loadLimit}</p>
      )}
      {paginationMode === 'infinite' && hasMore ? (
        <div
          ref={infiniteScrollSentinelRef}
          className="flex min-h-8 items-center justify-center py-2 text-xs text-slate-500 dark:text-slate-400"
          data-test="kanban-infinite-scroll-sentinel"
          aria-live="polite"
        >
          {isLoadingMore ? (
            <span className="inline-flex items-center gap-1.5">
              <CommonIcon icon="heroicons:arrow-path" className="h-3 w-3 animate-spin" />
              {tableConfig.labels.loadingCards ?? 'Loading cards...'}
            </span>
          ) : isLoadMoreFailed ? (
            <button
              type="button"
              className="inline-flex items-center gap-1.5 rounded border border-slate-300 bg-white px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
              data-test="kanban-load-more-retry"
              onClick={() => {
                infiniteLoadRequestedRef.current = true;
                onLoadMore?.();
              }}
            >
              <CommonIcon icon="heroicons:arrow-path" className="h-3 w-3" />
              {tableConfig.labels.tryAgain ?? 'Try again'}
            </button>
          ) : null}
        </div>
      ) : null}

      {paginationMode === 'load-more' && hasMore ? (
        <button
          type="button"
          className={tableConfig.classes.kanbanLoadMoreButton}
          disabled={isLoadingMore}
          data-test="kanban-load-more"
          onClick={() => onLoadMore?.()}
        >
          {isLoadingMore ? (
            <span className="inline-flex items-center gap-1.5">
              <CommonIcon icon="heroicons:arrow-path" className="h-3 w-3 animate-spin" />
              {tableConfig.labels.loadingCards ?? 'Loading cards...'}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5">
              <CommonIcon icon="heroicons:arrow-down" className="h-3 w-3" />
              {tableConfig.labels.loadMore ?? 'Load more'}
            </span>
          )}
        </button>
      ) : null}
    </div>
  );
}
