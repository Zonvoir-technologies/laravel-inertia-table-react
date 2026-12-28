import { MAX_REORDER_CARDS } from '../helpers/kanbanLimits';
import { useTableConfiguration } from '../config/tableConfig';
import { router } from '@inertiajs/react';
import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  ImageConfig,
  KanbanCardPayload,
  KanbanColumnPagination,
  KanbanColumnPayload,
  KanbanPayload,
  TableCellValue,
  TableColumn,
  TableDefinition,
} from '../types/table';
import { jsonRequestHeaders } from '../helpers/requestHeaders';
import { sameOriginUrl } from '../helpers/safeUrl';
import { columnKey as resolveColumnKey } from '../helpers/tableHelpers';

export interface UseKanbanOptions {
  table?: TableDefinition;
  useInertia?: boolean;
  dataKey?: string;
  preferenceEndpoint?: string;
  onCardMoved?: (payload: { cardId: string | number; fromColumn: string; toColumn: string; card?: KanbanCardPayload }) => void;
  onCardReordered?: (payload: { column: string; ids: Array<string | number> }) => void;
  onColumnsReordered?: (columnKeys: string[]) => void;
  onStateCommitted?: (columns: KanbanColumnPayload[]) => void | Promise<void>;
  onLoadMore?: (payload: { column: string; page: number }) => void;
  onError?: (error: string) => void;
}

type KanbanMutationResponse = {
  ok?: boolean;
  card?: KanbanCardPayload;
};

const mutationEndpoint = (value: string): string => {
  const endpoint = sameOriginUrl(value);
  if (!endpoint) throw new Error('Mutation endpoint must use the same origin');
  return endpoint;
};

const safeCardPatch = (value: KanbanCardPayload): Partial<KanbanCardPayload> =>
  Object.fromEntries(
    Object.entries(value).filter(([key]) => !['__proto__', 'prototype', 'constructor'].includes(key)),
  ) as Partial<KanbanCardPayload>;

const arraysEqual = <T extends string | number>(left: T[], right: T[]): boolean =>
  left.length === right.length && left.every((value, index) => String(value) === String(right[index]));

const cloneCard = (card: KanbanCardPayload): KanbanCardPayload => ({
  ...card,
  values: card.values ? { ...card.values } : undefined,
  allowed: card.allowed ? { ...card.allowed, destinations: [...(card.allowed.destinations ?? [])] } : undefined,
  actions: card.actions ? [...card.actions] : undefined,
});

const cloneColumn = (column: KanbanColumnPayload): KanbanColumnPayload => ({
  ...column,
  meta: { ...(column.meta ?? {}) },
  cards: column.cards.map(cloneCard),
  pagination: { ...column.pagination },
});

const cloneColumns = (source: KanbanColumnPayload[]): KanbanColumnPayload[] => source.map(cloneColumn);

const createInitialColumns = (kanbanSource: KanbanPayload | undefined): KanbanColumnPayload[] =>
  kanbanSource?.columns ? mergeColumnsFromPayload(kanbanSource, [], true) : [];

const mergeColumnsFromPayload = (
  payload: KanbanPayload,
  existingColumns: KanbanColumnPayload[],
  sameDataSet: boolean,
): KanbanColumnPayload[] => {
  const existingMap = new Map(existingColumns.map((column) => [column.key, column]));

  const incoming = new Map(payload.columns.flatMap(column =>
    column.cards.map(card => [String(card.id), { column: column.key, card }] as const),
  ));

  return payload.columns.map((newColumn) => {
    const existing = existingMap.get(newColumn.key);
    const retained = existing?.cards.flatMap(card => {
      const update = incoming.get(String(card.id));
      if (!update) return [card];
      return update.column === newColumn.key ? [update.card] : [];
    }) ?? [];
    const isIncremental = existing
      && sameDataSet
      && newColumn.pagination.page === existing.pagination.page + 1;

    if (isIncremental) {
      const existingCardIds = new Set(existing.cards.map((card) => String(card.id)));
      return {
        ...newColumn,
        cards: [
          ...retained,
          ...newColumn.cards.filter((card) => !existingCardIds.has(String(card.id))),
        ],
        metric: newColumn.metric,
        pagination: { ...newColumn.pagination },
      };
    }

    const isOlderPage = existing
      && sameDataSet
      && newColumn.pagination.page < existing.pagination.page;

    if (isOlderPage) {
      return {
        ...newColumn,
        cards: [...newColumn.cards, ...retained.filter(card => !incoming.has(String(card.id)))],
        pagination: { ...existing.pagination },
      };
    }

    return cloneColumn(newColumn);
  });
};

const findCardIn = (
  sourceColumns: KanbanColumnPayload[],
  cardId: string | number,
): { card: KanbanCardPayload; column: KanbanColumnPayload; index: number } | null => {
  for (const column of sourceColumns) {
    const index = column.cards.findIndex((c) => String(c.id) === String(cardId));
    if (index !== -1) {
      return { card: column.cards[index], column, index };
    }
  }
  return null;
};

const applyMove = (
  currentColumns: KanbanColumnPayload[],
  cardId: string | number,
  sourceColumnKey: string,
  destinationColumnKey: string,
  movedCard: KanbanCardPayload,
  targetIndex?: number,
): KanbanColumnPayload[] => {
  const nextColumns = currentColumns.map(column =>
    column.key === sourceColumnKey || column.key === destinationColumnKey
      ? { ...column, cards: [...column.cards] } : column,
  );
  const nextSource = nextColumns.find((c) => c.key === sourceColumnKey);
  const nextDest = nextColumns.find((c) => c.key === destinationColumnKey);
  if (!nextSource || !nextDest) {
    return currentColumns;
  }

  const cardKey = String(cardId);
  const idx = nextSource.cards.findIndex((c) => String(c.id) === cardKey);
  if (idx !== -1) {
    nextSource.cards.splice(idx, 1);
  }

  if (typeof targetIndex === 'number' && targetIndex >= 0 && targetIndex <= nextDest.cards.length) {
    nextDest.cards.splice(targetIndex, 0, movedCard);
  } else {
    nextDest.cards.push(movedCard);
  }

  return nextColumns;
};

const revertMove = (
  currentColumns: KanbanColumnPayload[],
  move: {
    card: KanbanCardPayload;
    fromColumnKey: string;
    toColumnKey: string;
    fromIndex: number;
  },
): KanbanColumnPayload[] => {
  const nextColumns = currentColumns.map(column =>
    column.key === move.fromColumnKey || column.key === move.toColumnKey
      ? { ...column, cards: [...column.cards] } : column,
  );
  const currentInfo = findCardIn(nextColumns, move.card.id);
  const sourceColumn = nextColumns.find((c) => c.key === move.fromColumnKey);
  if (!sourceColumn) {
    return currentColumns;
  }

  if (currentInfo) {
    if (currentInfo.column.key !== move.toColumnKey) {
      return currentColumns;
    }
    currentInfo.column.cards.splice(currentInfo.index, 1);
  }

  const insertAt = Math.max(0, Math.min(move.fromIndex, sourceColumn.cards.length));
  sourceColumn.cards.splice(insertAt, 0, cloneCard(move.card));
  return nextColumns;
};

const reorderColumnCards = (
  currentColumns: KanbanColumnPayload[],
  columnKey: string,
  targetOrderIds: Array<string | number>,
): KanbanColumnPayload[] => {
  const nextColumns = currentColumns.map(column => column.key === columnKey ? { ...column } : column);
  const targetCol = nextColumns.find((c) => c.key === columnKey);
  if (!targetCol) {
    return currentColumns;
  }

  const cardMap = new Map(targetCol.cards.map((c) => [String(c.id), c]));
  const reordered: KanbanCardPayload[] = [];

  for (const id of targetOrderIds) {
    const card = cardMap.get(String(id));
    if (card) {
      reordered.push(card);
      cardMap.delete(String(id));
    }
  }

  for (const remaining of cardMap.values()) {
    reordered.push(remaining);
  }

  targetCol.cards = reordered;
  return nextColumns;
};

const reorderColumnList = (
  currentColumns: KanbanColumnPayload[],
  targetKeys: string[],
): KanbanColumnPayload[] => {
  const colMap = new Map(currentColumns.map((c) => [c.key, c]));
  const reordered: KanbanColumnPayload[] = [];

  for (const key of targetKeys) {
    const col = colMap.get(key);
    if (col) {
      reordered.push(col);
      colMap.delete(key);
    }
  }

  for (const remaining of colMap.values()) {
    reordered.push(remaining);
  }

  return reordered;
};

/**
 * Manages client-side Kanban board state, optimistic card/column mutations,
 * targeted rollbacks, and incremental page merging.
 *
 * When `options.useInertia` is true, card moves issue Inertia POST visits;
 * otherwise mutations use `fetch` with JSON and CSRF headers.
 */
export function useKanban(
  kanbanSource: KanbanPayload | undefined,
  options: UseKanbanOptions = {},
) {
  const [columns, setColumnsState] = useState<KanbanColumnPayload[]>(() => createInitialColumns(kanbanSource));
  const columnsRef = useRef<KanbanColumnPayload[] | null>(null);
  const committedColumnsRef = useRef<KanbanColumnPayload[] | null>(null);
  if (columnsRef.current === null) {
    columnsRef.current = columns;
  }
  if (committedColumnsRef.current === null) {
    committedColumnsRef.current = cloneColumns(columns);
  }

  const getColumns = useCallback((): KanbanColumnPayload[] => columnsRef.current ?? [], []);
  const getCommittedColumns = useCallback((): KanbanColumnPayload[] => committedColumnsRef.current ?? [], []);

  const [inFlightCardIds, setInFlightCardIds] = useState<Set<string>>(() => new Set());
  const inFlightCardIdsRef = useRef<Set<string>>(new Set());
  const [inFlightColumnKeys, setInFlightColumnKeys] = useState<Set<string>>(() => new Set());
  const inFlightColumnKeysRef = useRef<Set<string>>(new Set());
  const isReorderingColumnsRef = useRef<boolean>(false);

  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const kanbanRef = useRef(kanbanSource);
  const { labels } = useTableConfiguration();
  const optionsRef = useRef(options);
  const prevKanbanRef = useRef<KanbanPayload | undefined>(kanbanSource);
  const prevDataKeyRef = useRef<string | undefined>(options.dataKey);

  useEffect(() => {
    kanbanRef.current = kanbanSource;
  }, [kanbanSource]);

  useEffect(() => {
    optionsRef.current = options;
  }, [options]);

  const setColumns = useCallback((next: KanbanColumnPayload[]) => {
    columnsRef.current = next;
    setColumnsState(next);
  }, []);

  const syncColumnsFromPayload = useCallback((payload: KanbanPayload | undefined, dataKey = optionsRef.current.dataKey) => {
    if (!payload?.columns) {
      committedColumnsRef.current = [];
      setColumns([]);
      return;
    }

    const sameDataSet = prevDataKeyRef.current === undefined || dataKey === prevDataKeyRef.current;
    const nextCols = mergeColumnsFromPayload(payload, getColumns(), sameDataSet);
    const nextCommitted = mergeColumnsFromPayload(payload, getCommittedColumns(), sameDataSet);
    committedColumnsRef.current = nextCommitted;
    setColumns(nextCols);
    prevDataKeyRef.current = dataKey;
  }, [getColumns, getCommittedColumns, setColumns]);

  useEffect(() => {
    if (prevKanbanRef.current !== kanbanSource || prevDataKeyRef.current !== options.dataKey) {
      prevKanbanRef.current = kanbanSource;
      syncColumnsFromPayload(kanbanSource, options.dataKey);
    }
  }, [kanbanSource, options.dataKey, syncColumnsFromPayload]);

  const canMove = Boolean(kanbanSource?.capabilities?.move);
  const canReorderCards = Boolean(kanbanSource?.capabilities?.reorderCards);
  const canReorderColumns = Boolean(kanbanSource?.capabilities?.reorderColumns);

  const findColumn = useCallback((key: string): KanbanColumnPayload | undefined =>
    getColumns().find((c) => c.key === key), [getColumns]);

  const findCard = useCallback((cardId: string | number): { card: KanbanCardPayload; column: KanbanColumnPayload; index: number } | null =>
    findCardIn(getColumns(), cardId), [getColumns]);

  const commitState = useCallback(async (): Promise<void> => {
    try {
      await optionsRef.current.onStateCommitted?.(cloneColumns(getCommittedColumns()));
    } catch {
      // History synchronization must never roll back a mutation already accepted by the server.
    }
  }, [getCommittedColumns]);

  const isValidDestination = useCallback((card: KanbanCardPayload, targetColumnKey: string): boolean => {
    const currentKanban = kanbanRef.current;
    if (!currentKanban?.capabilities?.move) {
      return false;
    }

    const currentColumns = getColumns();
    const source = findCardIn(currentColumns, card.id)?.column.key;
    if (source === targetColumnKey) {
      return false;
    }

    const targetCol = currentColumns.find((c) => c.key === targetColumnKey);
    if (!targetCol) {
      return false;
    }

    if (card.allowed?.destinations) {
      return card.allowed.destinations.includes(targetColumnKey);
    }

    return true;
  }, [getColumns]);

  const updateCardIn = useCallback((
    sourceColumns: KanbanColumnPayload[],
    cardId: string | number,
    column: TableColumn,
    value: TableCellValue,
    image?: ImageConfig | null,
  ): { nextColumns: KanbanColumnPayload[]; updatedCard: KanbanCardPayload | null } => {
    const cardInfo = findCardIn(sourceColumns, cardId);
    if (!cardInfo) return { nextColumns: sourceColumns, updatedCard: null };

    const nextColumns = sourceColumns.map(item =>
      item.key === cardInfo.column.key ? { ...item, cards: [...item.cards] } : item,
    );
    const nextInfo = findCardIn(nextColumns, cardId);
    if (!nextInfo) return { nextColumns: sourceColumns, updatedCard: null };

    const { card, column: sourceColumn, index } = nextInfo;
    const attribute = resolveColumnKey(column);

    const updatedCard: KanbanCardPayload = {
      ...card,
      values: { ...(card.values ?? {}), [attribute]: value },
    };

    const currentKanban = kanbanRef.current;
    const displayAttributes = currentKanban?.displayAttributes;
    const titleColumnAttr = currentKanban?.titleColumn ? resolveColumnKey(currentKanban.titleColumn) : undefined;
    const descColumnAttr = currentKanban?.descriptionColumn ? resolveColumnKey(currentKanban.descriptionColumn) : undefined;
    const titleAttr = displayAttributes?.title ?? (typeof currentKanban?.title === 'string' ? currentKanban.title : titleColumnAttr);
    const descAttr = displayAttributes?.description ?? (typeof currentKanban?.description === 'string' ? currentKanban.description : descColumnAttr);
    const avatarAttr = displayAttributes?.avatar ?? (typeof currentKanban?.avatar === 'string' ? currentKanban.avatar : undefined);
    const avatarColumnAttr = currentKanban?.avatarColumn ? resolveColumnKey(currentKanban.avatarColumn) : undefined;

    if (attribute === titleAttr || attribute === titleColumnAttr) updatedCard.title = value == null ? null : String(value);
    if (attribute === descAttr || attribute === descColumnAttr) updatedCard.description = value == null ? null : String(value);
    if (attribute === avatarAttr || (attribute === avatarColumnAttr && image === undefined)) updatedCard.avatar = value == null ? null : String(value);
    if (attribute === avatarColumnAttr && image !== undefined) {
      updatedCard.avatar = image?.url ?? null;
      const images = { ...(updatedCard._column_images ?? {}) };
      if (image) images[attribute] = image;
      else delete images[attribute];
      updatedCard._column_images = images;
    }

    if (attribute === currentKanban?.groupBy) {
      updatedCard.group = value as KanbanCardPayload['group'];
      const destination = nextColumns.find(
        (item) => String(item.value) === String(value) || String(item.key) === String(value)
      );

      if (destination && destination !== sourceColumn) {
        sourceColumn.cards.splice(index, 1);
        destination.cards.unshift(updatedCard);
        return { nextColumns, updatedCard };
      }
    }

    sourceColumn.cards.splice(index, 1, updatedCard);
    return { nextColumns, updatedCard };
  }, []);

  const updateCard = useCallback((
    cardId: string | number,
    column: TableColumn,
    value: TableCellValue,
    image?: ImageConfig | null,
  ): KanbanCardPayload | null => {
    const result = updateCardIn(getColumns(), cardId, column, value, image);
    if (!result.updatedCard) return null;

    setColumns(result.nextColumns);
    const committedResult = updateCardIn(getCommittedColumns(), cardId, column, value, image);
    committedColumnsRef.current = committedResult.nextColumns;
    void commitState();

    return result.updatedCard;
  }, [commitState, getColumns, getCommittedColumns, setColumns, updateCardIn]);

  const moveCard = useCallback(async (
    cardId: string | number,
    destinationColumnKey: string,
    targetIndex?: number,
  ): Promise<{ success: boolean; card?: KanbanCardPayload; error?: string }> => {
    const cardKey = String(cardId);
    if (inFlightCardIdsRef.current.has(cardKey)) {
      return { success: false, error: labels.moveBusy };
    }

    const currentColumns = getColumns();
    const cardInfo = findCardIn(currentColumns, cardId);
    if (!cardInfo) {
      return { success: false, error: labels.unknownCard };
    }

    const { card, column: sourceCol, index: fromIndex } = cardInfo;

    if (!isValidDestination(card, destinationColumnKey)) {
      return { success: false, error: labels.invalidDestination };
    }

    const destCol = currentColumns.find((c) => c.key === destinationColumnKey);
    if (!destCol) {
      return { success: false, error: 'Destination column not found' };
    }

    const originalCardSnapshot = cloneCard(card);

    inFlightCardIdsRef.current.add(cardKey);
    setInFlightCardIds(new Set(inFlightCardIdsRef.current));
    setErrorMessage(null);

    const movedCard: KanbanCardPayload = {
      ...card,
      group: destCol.value,
    };

    setColumns(applyMove(currentColumns, cardId, sourceCol.key, destinationColumnKey, movedCard, targetIndex));

    setStatusMessage(`${labels.cardMoving} "${card.title || cardId}" ${labels.cardDestination} ${destCol.label}...`);

    const currentKanban = kanbanRef.current;
    const configuredEndpoint = currentKanban?.endpoints?.move ?? '/zonvoir-table/kanban/move';
    const table = optionsRef.current.table;
    const payload = {
      table: currentKanban?.table ?? table?.meta?.table ?? '',
      name: currentKanban?.name ?? table?.name ?? null,
      id: cardId,
      destination: destinationColumnKey,
    };

    try {
      const endpoint = mutationEndpoint(configuredEndpoint);
      const usesInertia = Boolean(optionsRef.current.useInertia);
      const data = usesInertia
        ? await new Promise<KanbanMutationResponse>((resolve, reject) => {
            let settled = false;
            const finish = (callback: () => void): void => {
              if (settled) return;
              settled = true;
              callback();
            };

            router.visit(endpoint, {
              method: 'post',
              data: payload,
              preserveScroll: true,
              preserveState: 'errors',
              onSuccess: (): void => finish(() => resolve({ ok: true })),
              onError: (errors: Record<string, string | string[]>): void => {
                const firstError = Object.values(errors)[0];
                const message = Array.isArray(firstError) ? firstError[0] : firstError;
                finish(() => reject(new Error(message || labels.cardMoveFailed)));
              },
              onCancel: (): void => finish(() => reject(new Error(labels.moveCancelled ?? 'Card movement was cancelled'))),
              onFinish: (): void => finish(() => reject(new Error(labels.cardMoveFailed))),
            });
          })
        : await (async (): Promise<KanbanMutationResponse> => {
            const response = await fetch(endpoint, {
              method: 'POST',
              headers: jsonRequestHeaders(),
              credentials: 'same-origin',
              body: JSON.stringify(payload),
            });

            if (!response.ok) {
              const errorData = await response.json().catch(() => null);
              const message = errorData?.message ?? `${labels.cardMoveFailed} (status ${response.status})`;
              throw new Error(message);
            }

            return response.json().catch(() => ({ ok: true }));
          })();

      let finalMovedCard = movedCard;
      if (data?.card) {
        const patch = safeCardPatch(data.card);
        finalMovedCard = { ...movedCard, ...patch };
        const refreshed = getColumns().map(column => column.key === destinationColumnKey ? { ...column, cards: [...column.cards] } : column);
        const info = findCardIn(refreshed, cardId);
        if (info) {
          info.column.cards.splice(info.index, 1, finalMovedCard);
          setColumns(refreshed);
        }
      }

      if (!usesInertia) {
        const nextCommitted = cloneColumns(getCommittedColumns());
        const committedCardInfo = findCardIn(nextCommitted, cardId);
        const committedDestination = nextCommitted.find((column) => column.key === destinationColumnKey);
        if (committedCardInfo && committedDestination) {
          committedCardInfo.column.cards.splice(committedCardInfo.index, 1);
          const committedCard = {
            ...committedCardInfo.card,
            ...(data?.card ? safeCardPatch(data.card) : {}),
            group: committedDestination.value,
          };
          if (typeof targetIndex === 'number' && targetIndex >= 0 && targetIndex <= committedDestination.cards.length) {
            committedDestination.cards.splice(targetIndex, 0, committedCard);
          } else {
            committedDestination.cards.push(committedCard);
          }
        }
        committedColumnsRef.current = nextCommitted;
        await commitState();
      }

      setStatusMessage(`${labels.cardMoved} "${card.title || cardId}" ${labels.cardMovedTo} ${destCol.label}`);
      optionsRef.current.onCardMoved?.({
        cardId,
        fromColumn: sourceCol.key,
        toColumn: destinationColumnKey,
        card: finalMovedCard,
      });

      return { success: true, card: finalMovedCard };
    } catch (err) {
      setColumns(revertMove(getColumns(), {
        card: originalCardSnapshot,
        fromColumnKey: sourceCol.key,
        toColumnKey: destinationColumnKey,
        fromIndex,
      }));

      const message = err instanceof Error ? err.message : labels.cardMoveFailed;
      setErrorMessage(message);
      setStatusMessage(`${labels.cardMoveFailed}: ${message}`);
      optionsRef.current.onError?.(message);

      return { success: false, error: message };
    } finally {
      inFlightCardIdsRef.current.delete(cardKey);
      setInFlightCardIds(new Set(inFlightCardIdsRef.current));
    }
  }, [commitState, getColumns, getCommittedColumns, isValidDestination, setColumns, labels]);

  const reorderCards = useCallback(async (
    columnKey: string,
    newCardIds: Array<string | number>,
  ): Promise<{ success: boolean; error?: string }> => {
    const currentKanban = kanbanRef.current;
    if (!currentKanban?.capabilities?.reorderCards) {
      return { success: false, error: labels.cardReorderDisabled };
    }

    const currentColumns = getColumns();
    const column = currentColumns.find((c) => c.key === columnKey);
    if (!column) {
      return { success: false, error: labels.unknownColumn };
    }

    if (inFlightColumnKeysRef.current.has(columnKey)) {
      return { success: false, error: labels.reorderBusy };
    }

    if (column.cards.length > MAX_REORDER_CARDS || newCardIds.length > MAX_REORDER_CARDS) {
      const error = labels.loadLimit ?? 'Reordering is limited to 500 loaded cards per column.';
      optionsRef.current.onError?.(error);
      return { success: false, error };
    }
    const currentIds = column.cards.map((c) => c.id);
    if (arraysEqual(currentIds, newCardIds)) {
      return { success: true };
    }

    inFlightColumnKeysRef.current.add(columnKey);
    setInFlightColumnKeys(new Set(inFlightColumnKeysRef.current));
    setErrorMessage(null);

    setColumns(reorderColumnCards(currentColumns, columnKey, newCardIds));

    setStatusMessage(`${labels.reorderStart} ${column.label}...`);

    const configuredEndpoint = currentKanban?.endpoints?.reorder ?? '/zonvoir-table/kanban/reorder';
    const table = optionsRef.current.table;
    const payload = {
      table: currentKanban?.table ?? table?.meta?.table ?? '',
      name: currentKanban?.name ?? table?.name ?? null,
      column: columnKey,
      ids: newCardIds,
    };

    try {
      const endpoint = mutationEndpoint(configuredEndpoint);
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: jsonRequestHeaders(),
        credentials: 'same-origin',
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => null);
        const message = errorData?.message ?? `${labels.cardReorderFailed} (status ${response.status})`;
        throw new Error(message);
      }

      const nextCommitted = reorderColumnCards(getCommittedColumns(), columnKey, newCardIds);
      committedColumnsRef.current = nextCommitted;
      await commitState();

      setStatusMessage(`${labels.reorderDone} ${column.label}`);
      optionsRef.current.onCardReordered?.({ column: columnKey, ids: newCardIds });

      return { success: true };
    } catch (err) {
      setColumns(reorderColumnCards(getColumns(), columnKey, currentIds));
      const message = err instanceof Error ? err.message : labels.cardReorderFailed;
      setErrorMessage(message);
      setStatusMessage(`${labels.cardReorderFailed}: ${message}`);
      optionsRef.current.onError?.(message);

      return { success: false, error: message };
    } finally {
      inFlightColumnKeysRef.current.delete(columnKey);
      setInFlightColumnKeys(new Set(inFlightColumnKeysRef.current));
    }
  }, [commitState, getColumns, getCommittedColumns, setColumns, labels]);

  const reorderColumns = useCallback(async (
    newColumnKeys: string[],
  ): Promise<{ success: boolean; error?: string }> => {
    const currentKanban = kanbanRef.current;
    if (!currentKanban?.capabilities?.reorderColumns) {
      return { success: false, error: labels.columnSaveDisabled };
    }

    if (isReorderingColumnsRef.current) {
      return { success: false, error: 'Column reordering already in progress' };
    }

    const currentColumns = getColumns();
    const currentKeys = currentColumns.map((c) => c.key);
    if (arraysEqual(currentKeys, newColumnKeys)) {
      return { success: true };
    }

    isReorderingColumnsRef.current = true;
    setErrorMessage(null);

    setColumns(reorderColumnList(currentColumns, newColumnKeys));
    setStatusMessage(labels.columnsReordered);

    const table = optionsRef.current.table;
    const configuredEndpoint = optionsRef.current.preferenceEndpoint ?? (table?.meta?.preferenceEndpoint as string | undefined) ?? '/zonvoir-table/preferences';
    const tableName = currentKanban?.name || currentKanban?.table || table?.name || (table?.meta?.table as string | undefined) || '';

    try {
      const endpoint = mutationEndpoint(configuredEndpoint);
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: jsonRequestHeaders(),
        credentials: 'same-origin',
        body: JSON.stringify({
          table: tableName,
          columns: [],
          settings: {
            kanban: {
              columns: newColumnKeys,
            },
          },
        }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => null);
        const message = errorData?.message ?? `${labels.columnOrderFailed} (status ${response.status})`;
        throw new Error(message);
      }

      committedColumnsRef.current = reorderColumnList(getCommittedColumns(), newColumnKeys);
      await commitState();

      optionsRef.current.onColumnsReordered?.(newColumnKeys);
      return { success: true };
    } catch (err) {
      setColumns(reorderColumnList(getColumns(), currentKeys));
      const message = err instanceof Error ? err.message : labels.columnOrderFailed;
      setErrorMessage(message);
      setStatusMessage(`${labels.columnOrderFailed}: ${message}`);
      optionsRef.current.onError?.(message);

      return { success: false, error: message };
    } finally {
      isReorderingColumnsRef.current = false;
    }
  }, [commitState, getColumns, getCommittedColumns, setColumns, labels]);

  const appendCards = useCallback((
    columnKey: string,
    newCards: KanbanCardPayload[],
    pagination: KanbanColumnPagination,
  ): void => {
    const nextColumns = getColumns().map(column => column.key === columnKey
      ? { ...column, cards: [...column.cards], pagination: { ...column.pagination } } : column);
    const column = nextColumns.find((c) => c.key === columnKey);
    if (!column) {
      return;
    }

    const existingIds = new Set(column.cards.map((c) => String(c.id)));
    const toAppend = newCards.filter((c) => !existingIds.has(String(c.id)));

    column.cards.push(...toAppend);
    column.pagination = { ...pagination };
    setColumns(nextColumns);
  }, [getColumns, setColumns]);

  const loadMore = useCallback((columnKey: string): void => {
    const column = getColumns().find((c) => c.key === columnKey);
    if (!column || !column.pagination.hasMore) {
      return;
    }

    const nextPage = column.pagination.page + 1;
    setStatusMessage(`${labels.loadingMore} ${column.label}...`);
    optionsRef.current.onLoadMore?.({ column: columnKey, page: nextPage });
  }, [getColumns, labels.loadingMore]);

  const clearError = useCallback((): void => {
    setErrorMessage(null);
  }, []);

  return {
    columns,
    inFlightCardIds,
    inFlightColumnKeys,
    errorMessage,
    statusMessage,
    canMove,
    canReorderCards,
    canReorderColumns,
    findColumn,
    findCard,
    isValidDestination,
    updateCard,
    moveCard,
    reorderCards,
    reorderColumns,
    appendCards,
    loadMore,
    clearError,
    syncColumnsFromPayload,
  };
}

export type UseKanbanReturn = ReturnType<typeof useKanban>;
