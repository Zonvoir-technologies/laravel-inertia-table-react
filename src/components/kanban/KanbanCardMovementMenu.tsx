import { useTableConfiguration } from '../../config/tableConfig';
import type { KanbanColumnPayload } from '../../types/table';
import CommonIcon from '../Common/CommonIcon';

export interface KanbanCardMovementMenuProps {
  destinations: KanbanColumnPayload[];
  canReorder: boolean;
  onMoveTo?: (destinationKey: string) => void;
  onMoveUp?: () => void;
  onMoveDown?: () => void;
}

export default function KanbanCardMovementMenu({
  destinations,
  canReorder,
  onMoveTo,
  onMoveUp,
  onMoveDown,
}: KanbanCardMovementMenuProps) {
  const tableConfig = useTableConfiguration();

  return (
    <div className="py-1 min-w-[140px]" onClick={(e) => e.stopPropagation()}>
      {destinations.length > 0 ? (
        <>
          <div className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
            {tableConfig.labels.moveCard ?? 'Move to'}
          </div>
          {destinations.map((destination) => (
            <button
              key={destination.key}
              type="button"
              className="flex w-full items-center px-3 py-1.5 text-xs text-left text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              data-test={`move-to-${destination.key}`}
              onClick={() => onMoveTo?.(destination.key)}
            >
              {destination.label}
            </button>
          ))}
        </>
      ) : null}

      {canReorder ? (
        <>
          {destinations.length > 0 ? (
            <div className="my-1 border-t border-slate-100 dark:border-slate-800" />
          ) : null}
          <button
            type="button"
            className="flex w-full items-center px-3 py-1.5 text-xs text-left text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            data-test="move-card-up"
            onClick={() => onMoveUp?.()}
          >
            <CommonIcon icon="heroicons:arrow-up" className="mr-1.5 h-3 w-3" />
            {tableConfig.labels.moveCardUp}
          </button>
          <button
            type="button"
            className="flex w-full items-center px-3 py-1.5 text-xs text-left text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            data-test="move-card-down"
            onClick={() => onMoveDown?.()}
          >
            <CommonIcon icon="heroicons:arrow-down" className="mr-1.5 h-3 w-3" />
            {tableConfig.labels.moveCardDown}
          </button>
        </>
      ) : null}
    </div>
  );
}
