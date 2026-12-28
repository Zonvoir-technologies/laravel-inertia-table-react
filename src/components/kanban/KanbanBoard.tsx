import { MAX_REORDER_CARDS } from '../../helpers/kanbanLimits';
import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  type DragEvent,
  type ReactNode,
} from 'react';
import { useTableConfiguration } from '../../config/tableConfig';
import { useKanban, type UseKanbanReturn } from '../../hooks/useKanban';
import { normalizeTable } from '../../helpers/normalizeTable';
import { syncKanbanHistory } from '../../helpers/syncKanbanHistory';
import { openExternalUrl, safeNavigationUrl } from '../../helpers/safeUrl';
import { visitUrl } from '../../helpers/visitUrl';
import type {
  CardColumnUpdatedPayload,
  KanbanCardClickPayload,
  KanbanCardColumnClickPayload,
  KanbanCardPayload,
  KanbanColumnPayload,
  KanbanPayload,
  TableDefinition,
  TableEmptyState,
} from '../../types/table';
import KanbanColumn from './KanbanColumn';
import type { KanbanCardSlotProps } from './KanbanCardList';
import CommonIcon from '../Common/CommonIcon';

export interface KanbanBoardProps {
  kanban: KanbanPayload;
  table?: TableDefinition;
  autoVisit?: boolean;
  /** Optional Inertia partial reload prop keys passed to board visits. */
  only?: string[];
  renderColumn?: (props: { column: KanbanColumnPayload }) => ReactNode;
  renderHeader?: (props: { column: KanbanColumnPayload }) => ReactNode;
  renderCard?: (props: KanbanCardSlotProps) => ReactNode;
  renderEmpty?: (props: { column: KanbanColumnPayload; emptyState: TableEmptyState }) => ReactNode;
  renderFooter?: (props: { column: KanbanColumnPayload }) => ReactNode;
  onCardMove?: (payload: { cardId: string | number; fromColumn: string; toColumn: string; card?: KanbanCardPayload }) => void;
  onCardReorder?: (payload: { column: string; ids: Array<string | number> }) => void;
  onCardClick?: (payload: KanbanCardClickPayload) => void;
  onCardColumnClick?: (payload: KanbanCardColumnClickPayload) => void;
  onCardColumnUpdated?: (payload: CardColumnUpdatedPayload) => void;
  onColumnReorder?: (columnKeys: string[]) => void;
  onLoadMore?: (payload: { column: string; page: number }) => void;
  onEditError?: (message: string) => void;
  onError?: (error: string) => void;
}

export type KanbanBoardRef = Pick<
  UseKanbanReturn,
  | 'columns'
  | 'moveCard'
  | 'reorderCards'
  | 'reorderColumns'
  | 'updateCard'
  | 'loadMore'
  | 'appendCards'
  | 'clearError'
>;

function currentUrl(): string {
  return typeof window === 'undefined' ? '/' : `${window.location.pathname}${window.location.search}`;
}

const KanbanBoard = forwardRef<KanbanBoardRef, KanbanBoardProps>(function KanbanBoard(
  {
    kanban,
    table,
    autoVisit = true,
    only,
    renderColumn,
    renderHeader,
    renderCard,
    renderEmpty,
    renderFooter,
    onCardMove,
    onCardReorder,
    onCardClick,
    onCardColumnClick,
    onCardColumnUpdated,
    onColumnReorder,
    onLoadMore,
    onEditError,
    onError,
  },
  ref,
) {
  const tableConfig = useTableConfiguration();
  const historySyncRef = useRef<Promise<void>>(Promise.resolve());

  const resolvedTable = useMemo((): TableDefinition => {
    if (table) return table;
    return normalizeTable({
      name: kanban.name ?? '',
      columns: kanban.cardColumns ?? [],
      kanban,
      meta: { table: kanban.table },
    });
  }, [kanban, table]);

  const kanbanDatasetKey = ((): string => {
    const url = new URL(currentUrl(), typeof window === 'undefined' ? 'http://localhost' : window.location.origin);
    const columnsQueryBase = kanban.queryString?.columns ?? 'kanban[columns]';
    for (const key of [...url.searchParams.keys()]) {
      if (key.startsWith(`${columnsQueryBase}[`)) url.searchParams.delete(key);
    }
    return url.pathname + '?' + url.searchParams.toString();
  })();

  const [loadingColumns, setLoadingColumns] = useState<Set<string>>(() => new Set());
  const [failedColumns, setFailedColumns] = useState<Set<string>>(() => new Set());
  const loadQueueRef = useRef<Array<{ column: string; page: number }>>([]);
  const cancelActiveLoad = useRef<(() => void) | null>(null);
  const activeLoadRef = useRef<{ column: string; page: number } | null>(null);
  const columnsQueryBaseRef = useRef<string>(kanban.queryString?.columns ?? 'kanban[columns]');
  const onlyRef = useRef<string[] | undefined>(only);
  const [activeDragCardId, setActiveDragCardId] = useState<string | number | null>(null);
  const [activeDragSourceColumn, setActiveDragSourceColumn] = useState<string | null>(null);
  const [activeDragCard, setActiveDragCard] = useState<KanbanCardPayload | null>(null);
  const [activeDragColumnKey, setActiveDragColumnKey] = useState<string | null>(null);

  useEffect(() => {
    columnsQueryBaseRef.current = kanban.queryString?.columns ?? 'kanban[columns]';
  }, [kanban.queryString?.columns]);

  useEffect(() => {
    onlyRef.current = only;
  }, [only]);

  const loadNextRef = useRef<() => void>(() => undefined);

  useEffect(() => {
    loadQueueRef.current = [];
    activeLoadRef.current = null;
    setLoadingColumns(new Set());
    setFailedColumns(new Set());
    return () => {
      activeLoadRef.current = null;
      loadQueueRef.current = [];
      cancelActiveLoad.current?.();
      cancelActiveLoad.current = null;
    };
  }, [kanbanDatasetKey]);

  const loadNext = useCallback((): void => {
    if (activeLoadRef.current) {
      return;
    }

    const request = loadQueueRef.current.shift();
    if (!request) {
      return;
    }

    activeLoadRef.current = request;
    let succeeded = false;

    const url = new URL(currentUrl(), typeof window === 'undefined' ? 'http://localhost' : window.location.origin);
    url.searchParams.set(`${columnsQueryBaseRef.current}[${request.column}][page]`, String(request.page));

    visitUrl(`${url.pathname}${url.search}`, {
      preserveState: true,
      preserveScroll: true,
      preserveUrl: true,
      async: true,
      onCancelToken: token => {
        cancelActiveLoad.current = () => token.cancel();
      },
      onCancel: () => {
        if (activeLoadRef.current !== request) return;
        loadQueueRef.current = [];
        activeLoadRef.current = null;
        cancelActiveLoad.current = null;
        setLoadingColumns(new Set());
      },
      ...(onlyRef.current?.length ? { only: onlyRef.current } : {}),
      onSuccess: () => {
        succeeded = true;
      },
      onFinish: () => {
        if (activeLoadRef.current !== request) return;
        activeLoadRef.current = null;
        cancelActiveLoad.current = null;
        setLoadingColumns((prev) => {
          if (!prev.has(request.column)) return prev;
          const next = new Set(prev);
          next.delete(request.column);
          return next;
        });
        if (!succeeded) {
          setFailedColumns((prev) => {
            const next = new Set(prev);
            next.add(request.column);
            return next;
          });
        }
        loadNextRef.current();
      },
    });
  }, []);

  useEffect(() => {
    loadNextRef.current = loadNext;
  }, [loadNext]);

  const queueHistorySync = useCallback(
    (nextColumns: KanbanColumnPayload[]): Promise<void> => {
      historySyncRef.current = historySyncRef.current
        .catch(() => undefined)
        .then(() => syncKanbanHistory(kanban, resolvedTable, nextColumns))
        .catch(() => undefined);
      return historySyncRef.current;
    },
    [kanban, resolvedTable],
  );

  const handleLoadMore = useCallback(
    (payload: { column: string; page: number }): void => {
      onLoadMore?.(payload);

      if (!autoVisit) {
        return;
      }

      setFailedColumns((prev) => {
        if (!prev.has(payload.column)) return prev;
        const next = new Set(prev);
        next.delete(payload.column);
        return next;
      });

      const alreadyActive = activeLoadRef.current?.column === payload.column
        && activeLoadRef.current?.page === payload.page;
      const alreadyQueued = loadQueueRef.current.some(
        (item) => item.column === payload.column && item.page === payload.page,
      );

      if (alreadyActive || alreadyQueued) {
        return;
      }

      setLoadingColumns((prev) => {
        const next = new Set(prev);
        next.add(payload.column);
        return next;
      });

      loadQueueRef.current.push(payload);
      loadNext();
    },
    [autoVisit, loadNext, onLoadMore],
  );

  useEffect(() => {
    setLoadingColumns(() => {
      const next = new Set<string>();
      if (activeLoadRef.current) {
        next.add(activeLoadRef.current.column);
      }
      for (const item of loadQueueRef.current) {
        next.add(item.column);
      }
      return next;
    });
  }, [kanban]);

  const kanbanApi = useKanban(kanban, {
    table: resolvedTable,
    useInertia: autoVisit,
    dataKey: kanbanDatasetKey,
    onCardMoved: (payload) => onCardMove?.(payload),
    onCardReordered: (payload) => onCardReorder?.(payload),
    onColumnsReordered: (columnKeys) => onColumnReorder?.(columnKeys),
    onStateCommitted: (committedColumns) => queueHistorySync(committedColumns),
    onLoadMore: (payload) => handleLoadMore(payload),
    onError: (error) => onError?.(error),
  });

  const {
    columns,
    inFlightCardIds,
    errorMessage,
    statusMessage,
    canMove,
    canReorderCards,
    canReorderColumns,
    isValidDestination,
    updateCard,
    moveCard,
    reorderCards,
    reorderColumns,
    appendCards,
    loadMore,
    clearError,
  } = kanbanApi;

  const isColumnValidDropTarget = (column: KanbanColumnPayload): boolean => {
    if (!activeDragCard) {
      return false;
    }

    if (activeDragSourceColumn === column.key) {
      return column.cards.length <= MAX_REORDER_CARDS && canReorderCards && activeDragCard.allowed?.reorder !== false;
    }

    return canMove && isValidDestination(activeDragCard, column.key);
  };

  const handleCardDragStart = (card: KanbanCardPayload, sourceColumnKey: string): void => {
    setActiveDragCardId(card.id);
    setActiveDragSourceColumn(sourceColumnKey);
    setActiveDragCard(card);
  };

  const handleCardDragEnd = (): void => {
    setActiveDragCardId(null);
    setActiveDragSourceColumn(null);
    setActiveDragCard(null);
  };

  const handleCardClick = async (payload: KanbanCardClickPayload): Promise<void> => {
    onCardClick?.(payload);

    if (payload.event.defaultPrevented || !autoVisit) {
      return;
    }

    const configuredUrl = typeof payload.url === 'string'
      ? { url: payload.url }
      : payload.url;

    const safeUrl = safeNavigationUrl(configuredUrl?.url);
    if (!configuredUrl || !safeUrl || configuredUrl.disabled || configuredUrl.hidden) {
      return;
    }

    if (configuredUrl.target) {
      openExternalUrl(safeUrl, configuredUrl.target);
      return;
    }

    await historySyncRef.current;

    visitUrl(safeUrl, {
      method: configuredUrl.method ?? 'get',
      preserveScroll: configuredUrl.preserveScroll ?? false,
      preserveState: configuredUrl.preserveState ?? false,
    });
  };

  const handleCardColumnUpdated = (payload: CardColumnUpdatedPayload): void => {
    const card = updateCard(payload.card.id, payload.column, payload.value, payload.image);
    if (card) onCardColumnUpdated?.({ ...payload, card });
  };

  const handleCardMove = async (
    cardId: string | number,
    destinationColumnKey: string,
    targetIndex?: number,
  ): Promise<void> => {
    await moveCard(cardId, destinationColumnKey, targetIndex);
    handleCardDragEnd();
  };

  const handleCardReorder = async (
    columnKey: string,
    newOrderIds: Array<string | number>,
  ): Promise<void> => {
    await reorderCards(columnKey, newOrderIds);
    handleCardDragEnd();
  };

  const handleColumnDragStart = (_event: DragEvent<HTMLDivElement>, columnKey: string): void => {
    setActiveDragColumnKey(columnKey);
  };

  const handleColumnDragEnd = (): void => {
    setActiveDragColumnKey(null);
  };

  const handleColumnDrop = async (
    targetColumnKey: string,
    position: 'left' | 'right',
  ): Promise<void> => {
    const sourceKey = activeDragColumnKey;
    setActiveDragColumnKey(null);

    if (!sourceKey || sourceKey === targetColumnKey) {
      return;
    }

    const currentKeys = columns.map((c) => c.key);
    const fromIndex = currentKeys.indexOf(sourceKey);
    let toIndex = currentKeys.indexOf(targetColumnKey);

    if (fromIndex === -1 || toIndex === -1) {
      return;
    }

    if (position === 'right' && fromIndex < toIndex) {
      // toIndex stays
    } else if (position === 'right' && fromIndex > toIndex) {
      toIndex += 1;
    } else if (position === 'left' && fromIndex < toIndex) {
      toIndex -= 1;
    }

    const newKeys = [...currentKeys];
    const [removed] = newKeys.splice(fromIndex, 1);
    newKeys.splice(toIndex, 0, removed);

    await reorderColumns(newKeys);
  };

  useImperativeHandle(
    ref,
    () => ({
      columns,
      moveCard,
      reorderCards,
      reorderColumns,
      updateCard,
      loadMore,
      appendCards,
      clearError,
    }),
    [appendCards, clearError, columns, loadMore, moveCard, reorderCards, reorderColumns, updateCard],
  );

  return (
    <div className="relative w-full" data-test="kanban-board">
      <div
        role="status"
        aria-live="polite"
        aria-atomic="true"
        className="sr-only"
      >
        {statusMessage}
      </div>

      {errorMessage ? (
        <div
          className="mb-3 flex items-center justify-between rounded-md bg-rose-50 p-3 text-xs text-rose-700 border border-rose-200 dark:bg-rose-950/40 dark:border-rose-900/60 dark:text-rose-300"
          data-test="kanban-error-banner"
          role="alert"
        >
          <div className="flex items-center gap-2">
            <CommonIcon icon="heroicons:exclamation-circle" className="h-4 w-4 flex-shrink-0" />
            <span>{errorMessage}</span>
          </div>
          <button
            type="button"
            className="ml-2 font-semibold hover:underline cursor-pointer"
            aria-label="Dismiss error"
            onClick={clearError}
          >
            Dismiss
          </button>
        </div>
      ) : null}

      <div
        className={tableConfig.classes.kanbanBoard}
        role="region"
        aria-label="Kanban board"
        data-test="kanban-board-columns"
      >
        {columns.map((column) =>
          renderColumn ? (
            <div key={column.key}>{renderColumn({ column })}</div>
          ) : (
            <KanbanColumn
              key={JSON.stringify([kanbanDatasetKey, column.key])}
              column={column}
              allColumns={columns}
              table={resolvedTable}
              emptyState={kanban.emptyState}
              canMove={canMove}
              canReorderCards={canReorderCards}
              canReorderColumns={canReorderColumns}
              isValidDropTarget={isColumnValidDropTarget(column)}
              activeDragCardId={activeDragCardId}
              inFlightCardIds={inFlightCardIds}
              isDraggingColumn={activeDragColumnKey === column.key}
              isLoadingMore={loadingColumns.has(column.key)}
              isLoadMoreFailed={failedColumns.has(column.key)}
              paginationMode={kanban.paginationMode ?? 'infinite'}
              autoVisit={autoVisit}
              renderHeader={renderHeader}
              renderCard={renderCard}
              renderEmpty={renderEmpty}
              renderFooter={renderFooter}
              onCardMove={(cardId, destKey, targetIdx) => {
                void handleCardMove(cardId, destKey, targetIdx);
              }}
              onCardReorder={(ids) => {
                void handleCardReorder(column.key, ids);
              }}
              onCardDragStart={handleCardDragStart}
              onCardDragEnd={handleCardDragEnd}
              onCardClick={(payload) => {
                void handleCardClick(payload);
              }}
              onCardColumnClick={onCardColumnClick}
              onCardColumnUpdated={handleCardColumnUpdated}
              onEditError={onEditError}
              onColumnDrop={(targetKey, pos) => {
                void handleColumnDrop(targetKey, pos);
              }}
              onColumnDragStart={handleColumnDragStart}
              onColumnDragEnd={handleColumnDragEnd}
              onLoadMore={() => loadMore(column.key)}
            />
          ),
        )}
      </div>
    </div>
  );
});

export default KanbanBoard;
