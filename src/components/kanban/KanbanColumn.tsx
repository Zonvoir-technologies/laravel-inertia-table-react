import { useMemo, useState, type DragEvent, type ReactNode } from 'react';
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
import KanbanCardList, { type KanbanCardSlotProps } from './KanbanCardList';
import CommonIcon from '../Common/CommonIcon';
import CommonBadge from '../Common/CommonBadge';

export interface KanbanColumnProps {
  column: KanbanColumnPayload;
  allColumns?: KanbanColumnPayload[];
  table?: TableDefinition;
  emptyState?: false | TableEmptyState;
  canMove?: boolean;
  canReorderCards?: boolean;
  canReorderColumns?: boolean;
  isValidDropTarget?: boolean;
  activeDragCardId?: string | number | null;
  inFlightCardIds?: Set<string>;
  isDraggingColumn?: boolean;
  isLoadingMore?: boolean;
  isLoadMoreFailed?: boolean;
  paginationMode?: KanbanPaginationMode;
  autoVisit?: boolean;
  renderHeader?: (props: { column: KanbanColumnPayload }) => ReactNode;
  renderCard?: (props: KanbanCardSlotProps) => ReactNode;
  renderEmpty?: (props: { column: KanbanColumnPayload; emptyState: TableEmptyState }) => ReactNode;
  renderFooter?: (props: { column: KanbanColumnPayload }) => ReactNode;
  onCardMove?: (cardId: string | number, destinationKey: string, targetIndex?: number) => void;
  onCardReorder?: (cardIds: Array<string | number>) => void;
  onCardDragStart?: (card: KanbanCardPayload, columnKey: string) => void;
  onCardDragEnd?: () => void;
  onCardClick?: (payload: KanbanCardClickPayload) => void;
  onCardColumnClick?: (payload: KanbanCardColumnClickPayload) => void;
  onCardColumnUpdated?: (payload: CardColumnUpdatedPayload) => void;
  onEditError?: (message: string) => void;
  onColumnDrop?: (targetColumnKey: string, position: 'left' | 'right') => void;
  onColumnDragStart?: (event: DragEvent<HTMLDivElement>, columnKey: string) => void;
  onColumnDragEnd?: (event: DragEvent<HTMLDivElement>) => void;
  onLoadMore?: () => void;
}

export default function KanbanColumn({
  column,
  allColumns = [],
  table,
  emptyState = false,
  canMove = true,
  canReorderCards = false,
  canReorderColumns = false,
  isValidDropTarget = false,
  activeDragCardId = null,
  inFlightCardIds = new Set<string>(),
  isDraggingColumn = false,
  isLoadingMore = false,
  isLoadMoreFailed = false,
  paginationMode = 'infinite',
  autoVisit = true,
  renderHeader,
  renderCard,
  renderEmpty,
  renderFooter,
  onCardMove,
  onCardReorder,
  onCardDragStart,
  onCardDragEnd,
  onCardClick,
  onCardColumnClick,
  onCardColumnUpdated,
  onEditError,
  onColumnDrop,
  onColumnDragStart,
  onColumnDragEnd,
  onLoadMore,
}: KanbanColumnProps) {
  const tableConfig = useTableConfiguration();
  const [columnDropPosition, setColumnDropPosition] = useState<'left' | 'right' | null>(null);

  const metaBadges = useMemo(() => {
    if (!column.meta || typeof column.meta !== 'object') {
      return [];
    }
    return Object.entries(column.meta)
      .filter(([, val]) => val !== null && val !== undefined && val !== '')
      .map(([key, value]) => ({
        key,
        value: typeof value === 'object' ? JSON.stringify(value) : String(value),
      }));
  }, [column.meta]);

  const handleHeaderDragStart = (event: DragEvent<HTMLDivElement>): void => {
    if (!canReorderColumns) {
      event.preventDefault();
      return;
    }
    event.stopPropagation();
    if (event.dataTransfer) {
      event.dataTransfer.effectAllowed = 'move';
      event.dataTransfer.setData('application/x-zonvoir-kanban-column', column.key);
    }
    onColumnDragStart?.(event, column.key);
  };

  const handleHeaderDragEnd = (event: DragEvent<HTMLDivElement>): void => {
    onColumnDragEnd?.(event);
  };

  const handleColumnDragOver = (event: DragEvent<HTMLDivElement>): void => {
    if (!canReorderColumns) {
      return;
    }

    const isColumnDrag = event.dataTransfer?.types.includes('application/x-zonvoir-kanban-column');
    if (!isColumnDrag) {
      return;
    }

    event.preventDefault();
    event.stopPropagation();
    if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';

    const colElement = event.currentTarget;
    if (colElement) {
      const rect = colElement.getBoundingClientRect();
      const midX = rect.left + rect.width / 2;
      setColumnDropPosition(event.clientX < midX ? 'left' : 'right');
    }
  };

  const handleColumnDragLeave = (event: DragEvent<HTMLDivElement>): void => {
    const currentTarget = event.currentTarget;
    const relatedTarget = event.relatedTarget as Node | null;
    if (!currentTarget || (relatedTarget && currentTarget.contains(relatedTarget))) {
      return;
    }
    setColumnDropPosition(null);
  };

  const handleColumnDrop = (event: DragEvent<HTMLDivElement>): void => {
    const sourceColumnKey = event.dataTransfer?.getData('application/x-zonvoir-kanban-column');
    if (!sourceColumnKey || sourceColumnKey === column.key) {
      setColumnDropPosition(null);
      return;
    }

    event.preventDefault();
    event.stopPropagation();
    const position = columnDropPosition || 'right';
    setColumnDropPosition(null);

    onColumnDrop?.(column.key, position);
  };

  return (
    <div
      className={[
        tableConfig.classes.kanbanColumn,
        isDraggingColumn ? tableConfig.classes.kanbanColumnDragging : '',
        columnDropPosition === 'left' ? 'border-l-4 border-l-[var(--zt-primary,#475569)]' : '',
        columnDropPosition === 'right' ? 'border-r-4 border-r-[var(--zt-primary,#475569)]' : '',
      ]
        .filter(Boolean)
        .join(' ')}
      data-column-key={column.key}
      data-test={`kanban-column-${column.key}`}
      role="region"
      aria-label={`${column.label} column, metric ${column.metric}`}
      onDragOver={handleColumnDragOver}
      onDragLeave={handleColumnDragLeave}
      onDrop={handleColumnDrop}
    >
      {renderHeader ? (
        renderHeader({ column })
      ) : (
        <div
          className={tableConfig.classes.kanbanColumnHeader}
          draggable={canReorderColumns}
          data-test="kanban-column-header"
          onDragStart={handleHeaderDragStart}
          onDragEnd={handleHeaderDragEnd}
        >
          <div className={tableConfig.classes.kanbanColumnTitle}>
            {canReorderColumns && tableConfig.icons.columnDragHandle ? (
              <CommonIcon
                icon={tableConfig.icons.columnDragHandle}
                className="h-4 w-4 cursor-grab text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                data-test="column-drag-handle"
                aria-hidden="true"
              />
            ) : null}
            <span className="truncate">{column.label}</span>
            <span
              className={tableConfig.classes.kanbanColumnCount}
              data-test="column-metric"
            >
              {column.metric}
            </span>
          </div>

          {metaBadges.length > 0 ? (
            <div className="flex items-center gap-1">
              {metaBadges.map((meta) => (
                <CommonBadge
                  key={meta.key}
                  size="xs"
                  variant="outline"
                  data-test={`col-meta-${meta.key}`}
                >
                  {meta.value}
                </CommonBadge>
              ))}
            </div>
          ) : null}
        </div>
      )}

      <KanbanCardList
        column={column}
        allColumns={allColumns}
        table={table}
        emptyState={emptyState}
        canMove={canMove}
        canReorder={canReorderCards}
        isValidDropTarget={isValidDropTarget}
        activeDragCardId={activeDragCardId}
        inFlightCardIds={inFlightCardIds}
        isLoadingMore={isLoadingMore}
        isLoadMoreFailed={isLoadMoreFailed}
        paginationMode={paginationMode}
        autoVisit={autoVisit}
        renderCard={renderCard}
        renderEmpty={renderEmpty}
        onCardMove={onCardMove}
        onCardReorder={onCardReorder}
        onCardDragStart={onCardDragStart}
        onCardDragEnd={onCardDragEnd}
        onCardClick={onCardClick}
        onCardColumnClick={onCardColumnClick}
        onCardColumnUpdated={onCardColumnUpdated}
        onEditError={onEditError}
        onLoadMore={onLoadMore}
      />

      {renderFooter?.({ column })}
    </div>
  );
}
