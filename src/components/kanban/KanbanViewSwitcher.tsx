import type { KeyboardEvent } from 'react';
import { useTableConfiguration } from '../../config/tableConfig';
import CommonIcon from '../Common/CommonIcon';

export interface KanbanViewSwitcherProps {
  activeView?: string;
  availableViews?: string[];
  onUpdateActiveView?: (view: string) => void;
  onChange?: (view: string) => void;
}

export default function KanbanViewSwitcher({
  activeView = 'table',
  availableViews = ['table', 'kanban'],
  onUpdateActiveView,
  onChange,
}: KanbanViewSwitcherProps) {
  const tableConfig = useTableConfiguration();

  const isAvailable = Array.isArray(availableViews) && availableViews.length > 1;
  if (!isAvailable) {
    return null;
  }

  const selectView = (view: string): void => {
    if (view === activeView) {
      return;
    }
    onUpdateActiveView?.(view);
    onChange?.(view);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>, currentIndex: number): void => {
    if (!availableViews || availableViews.length <= 1) {
      return;
    }

    let nextIndex = currentIndex;
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
      event.preventDefault();
      nextIndex = (currentIndex + 1) % availableViews.length;
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
      event.preventDefault();
      nextIndex = (currentIndex - 1 + availableViews.length) % availableViews.length;
    } else if (event.key === 'Home') {
      event.preventDefault();
      nextIndex = 0;
    } else if (event.key === 'End') {
      event.preventDefault();
      nextIndex = availableViews.length - 1;
    } else {
      return;
    }

    const nextView = availableViews[nextIndex];
    if (nextView) {
      selectView(nextView);
    }
  };

  const viewLabel = (view: string): string => {
    if (view === 'table') {
      return tableConfig.labels.viewTable ?? 'Table';
    }
    if (view === 'kanban') {
      return tableConfig.labels.viewKanban ?? 'Kanban';
    }
    return view.charAt(0).toUpperCase() + view.slice(1);
  };

  const viewIcon = (view: string) => {
    if (view === 'table') {
      return tableConfig.icons.viewTable ?? 'heroicons:table-cells';
    }
    if (view === 'kanban') {
      return tableConfig.icons.viewKanban ?? 'heroicons:view-columns';
    }
    return null;
  };

  return (
    <div
      className={tableConfig.classes.viewSwitcher}
      role="tablist"
      aria-label={tableConfig.labels.viewSwitcher ?? 'View switcher'}
      data-test="kanban-view-switcher"
    >
      {availableViews.map((view, index) => {
        const icon = viewIcon(view);
        const isActive = activeView === view;
        return (
          <button
            key={view}
            type="button"
            role="tab"
            aria-selected={isActive}
            tabIndex={isActive ? 0 : -1}
            className={[
              tableConfig.classes.viewSwitcherButton,
              isActive
                ? tableConfig.classes.viewSwitcherButtonActive
                : tableConfig.classes.viewSwitcherButtonInactive,
            ].join(' ')}
            data-test={`view-switcher-${view}`}
            onClick={() => selectView(view)}
            onKeyDown={(event) => handleKeyDown(event, index)}
          >
            {icon ? <CommonIcon icon={icon} className="h-3.5 w-3.5" aria-hidden="true" /> : null}
            <span>{viewLabel(view)}</span>
          </button>
        );
      })}
    </div>
  );
}
