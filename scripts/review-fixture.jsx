import { useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { router } from '@inertiajs/react';
import EditableValue from '../src/components/EditableValue';
import KanbanBoard from '../src/components/kanban/KanbanBoard';
import { QueryVisitContext, useTableQueryVisit } from '../src/hooks/useTableQueryVisit';
import { useTableFilters } from '../src/hooks/useTableFilters';

const root = createRoot(document.getElementById('root'));
const initialPage = {
  component: 'Review', props: { errors: {}, pageNumber: 1 }, url: '/review-board', version: '1',
};
const column = {
  attribute: 'status', label: 'Status',
  editor: { enabled: true, authorized: true, persisted: true, type: 'text', endpoint: '/review-board?edit' },
};
const queryKey = key => key;
const queryKeyAliases = key => [key];

function Filters() {
  const { applyFilters } = useTableFilters(null);
  return <button onClick={() => applyFilters([{ key: 'name', value: 'Ada' }])}>Filter</button>;
}

function Review({ pageNumber }) {
  const board = useRef(null);
  const [started, setStarted] = useState(false);
  const [error, setError] = useState('');
  const { visitWithQuery } = useTableQueryVisit({ queryKey, queryKeyAliases });
  const kanban = {
    name: 'tasks', table: 'Tasks', groupBy: 'status',
    capabilities: { move: true }, endpoints: { move: '/review-board?move' },
    columns: ['todo', 'done'].map(key => ({
      key, label: key, value: key, metric: 6, meta: {},
      cards: key === 'todo' ? [{ id: pageNumber, title: 'Task ' + pageNumber, group: key }] : [],
      pagination: { page: pageNumber, lastPage: 6, perPage: 1, hasMore: started && key === 'todo' && pageNumber < 6 },
    })),
  };
  return <>
    <EditableValue column={column} row={{ id: 1, status: 'Draft' }} tableClass="Tasks">Draft</EditableValue>
    <button onClick={() => {
      void board.current.moveCard(1, 'done');
      setStarted(true);
    }}>Move and load</button>
    <output>{error}</output>
    <QueryVisitContext.Provider value={visitWithQuery}>
      <button onClick={() => {
        visitWithQuery({ sort: 'name' });
        document.getElementById('filters').querySelector('button').click();
      }}>Sort and filter</button>
      <div id="filters"><Filters /></div>
    </QueryVisitContext.Provider>
    <KanbanBoard ref={board} kanban={kanban} onError={setError} />
  </>;
}

let key = 0;
router.init({
  initialPage,
  resolveComponent: () => Review,
  swapComponent: async ({ page, preserveState }) => {
    if (!preserveState) key++;
    root.render(<Review key={key} {...page.props} />);
  },
});
root.render(<Review key={key} {...initialPage.props} />);
