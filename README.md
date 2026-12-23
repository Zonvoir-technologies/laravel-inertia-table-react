# @zonvoir/inertia-table-react

React 18/19 adapter package for [Zonvoir Table](https://zonvoir-table.com).

Zonvoir Table is an expressive Laravel and Inertia table system that tightly integrates backend query orchestration with frontend presentation. This package provides the React component, headless hooks, and styling utilities.

- **Documentation**: [https://zonvoir-table.com](https://zonvoir-table.com)
- **Laravel Companion Package**: [`zonvoir/laravel-inertia-table`](https://packagist.org/packages/zonvoir/laravel-inertia-table)

---

## Installation

Install the companion Laravel package via Composer:

```bash
composer require zonvoir/laravel-inertia-table
```

Install the React adapter package via npm:

```bash
npm install @zonvoir/inertia-table-react
```

---

## Tailwind CSS Setup

Configure Tailwind CSS to scan the package so that all component utility classes are generated.

### Tailwind CSS 4

Add the `@source` directive to your main stylesheet (e.g. `resources/css/app.css`):

```css
@import "tailwindcss";

@source "../../node_modules/@zonvoir/inertia-table-react/**/*.{js,jsx,ts,tsx}";
```

### Tailwind CSS 3.4

Add the package path to `content` in `tailwind.config.js`:

```js
/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './resources/**/*.{blade.php,js,jsx,ts,tsx}',
    './node_modules/@zonvoir/inertia-table-react/**/*.{js,jsx,ts,tsx}',
  ],
};
```

---

## Basic Usage

Render a fully interactive table with query synchronization, pagination, sorting, search, and selection with a single component.

### In your Inertia React Page

```tsx
import { ZonvoirTable, type TableResource } from '@zonvoir/inertia-table-react';

interface UsersPageProps {
  users: TableResource;
}

export default function UsersIndex({ users }: UsersPageProps) {
  return <ZonvoirTable table={users} />;
}
```

> **Note**: `Table` and `InertiaTable` are also exported as aliases for `ZonvoirTable`.

---

## Customization

The React adapter ships with clean, accessible defaults. Use it as-is, customize presentation details, set global or provider-scoped options, or override regions with slots and render props.

### Slots & Render Props

Pass a `slots` map (or individual render props like `renderToolbar`, `renderHeader`, `renderCells`, `renderEmptyState`) to replace or augment parts of the table while retaining built-in state, sorting, search, and pagination logic:

```tsx
import { ZonvoirTable, type TableResource } from '@zonvoir/inertia-table-react';

export default function UsersIndex({ users }: { users: TableResource }) {
  return (
    <ZonvoirTable
      table={users}
      slots={{
        // Custom Toolbar
        toolbar: ({ tableApi }) => <UserTableToolbar tableApi={tableApi} />,

        // Custom Column Header
        header: ({ column }) => (
          <span className="font-bold uppercase tracking-wider">{column.label}</span>
        ),

        // Custom Cell Rendering (scoped by column attribute)
        'cell(email)': ({ row }) => (
          <a href={`mailto:${String(row.email)}`} className="text-indigo-600 hover:underline">
            {String(row.email)}
          </a>
        ),

        // Custom Empty State
        emptyState: () => (
          <div className="py-12 text-center text-gray-500">
            No matching users found.
          </div>
        ),
      }}
    />
  );
}
```

Supported slots:
- `toolbar`, `beforeSearch`, `afterSearch`, `beforeActions`, `afterActions`, `view-switcher`, `column-toggle`, `exports`, `actions`
- `filter-button`, `filter-header`, `filters`, `filter-panel`, `filter(key)`
- `header`, `header(attribute)`, `table`, `thead`, `tbody`, `row`, `cell(attribute)`
- `kanban`, `kanban-column`, `kanban-header`, `kanban-card`, `kanban-empty`, `kanban-footer`
- `emptyState`, `loadingState`, `pagination`

### Per-Table Configuration (`config` prop & `TableConfigurationProvider`)

Pass a `config` object to an individual table or wrap a subtree with `TableConfigurationProvider` to customize labels, classes, icons, or dark mode:

```tsx
<ZonvoirTable
  table={users}
  config={{
    labels: { rowsPerPage: 'Rows' },
    classes: { root: 'embedded-table shadow-sm' },
    darkMode: true,
  }}
/>
```

### Global Configuration (`configureTable`)

Configure application-wide defaults once during app initialization (e.g. in `app.tsx`):

```tsx
import { configureTable } from '@zonvoir/inertia-table-react';
import SearchIcon from './icons/SearchIcon';

configureTable({
  icons: {
    search: SearchIcon,
    actions: 'app:more',
  },
  labels: {
    search: 'Find records...',
    noResults: 'No records match this view.',
    selectedRows: (count) => `${count} selected`,
  },
  classes: {
    root: 'my-table rounded border bg-panel',
    headerCell: 'my-table-head px-3 py-2 font-semibold',
    bodyCell: 'my-table-cell px-3 py-2',
    pagination: 'my-table-footer flex items-center justify-between',
  },
  darkMode: true,
});
```

### Dark Mode

The adapter uses Tailwind's `dark:` utilities.

- **Tailwind CSS 4**: Add `@custom-variant dark (&:is(.dark *));` to your CSS.
- **Tailwind CSS 3.4**: Add `darkMode: 'class'` to your `tailwind.config.js`.

Then add the `dark` class to an ancestor element of the table (or set `darkMode: true` in your table configuration).

### Custom Dynamic Colors

If you use custom theme colors for badges, buttons, or highlights, ensure Tailwind includes those dynamic utility classes:

**Tailwind CSS 4:**
```css
@theme {
  --color-olive-500: #8f9948;
  --color-olive-600: #707a38;
}

@source inline("{,hover:,focus-visible:,disabled:}{bg,border,text,ring}-{olive}-{50,100,200,300,400,500,600,700,800,900}");
```

**Tailwind CSS 3.4:**
Add the pattern to `safelist` in `tailwind.config.js`:
```js
module.exports = {
  safelist: [
    {
      pattern: /^(bg|border|text|ring)-(olive)-(50|100|200|300|400|500|600|700|800|900)$/,
      variants: ['hover', 'focus-visible', 'disabled'],
    },
  ],
};
```

---

## Advanced Usage

### Component Refs (`TableRef`)

Attach a `ref` to the table component to trigger actions from external buttons, keyboard shortcuts, or sibling components:

```tsx
import { useRef } from 'react';
import { ZonvoirTable, type TableRef, type TableResource } from '@zonvoir/inertia-table-react';

export default function UsersIndex({ users }: { users: TableResource }) {
  const tableRef = useRef<TableRef>(null);

  const searchAda = () => tableRef.current?.setSearch('Ada');
  const showEmail = () => tableRef.current?.toggleColumn('email');

  return (
    <>
      <div className="mb-4 flex gap-2">
        <button type="button" onClick={searchAda}>Find Ada</button>
        <button type="button" onClick={showEmail}>Toggle Email</button>
      </div>

      <ZonvoirTable ref={tableRef} table={users} />
    </>
  );
}
```

Exposed methods and properties on `tableRef.current`:
`tableApi`, `actionsApi`, `state`, `rows`, `columns`, `visibleColumns`, `hideableColumns`, `pagination`, `sorting`, `search`, `activeView`, `switchView`, `availableViews`, `hasBulkActions`, `hasFilters`, `isFiltersOpen`, `isLargeScreen`, `toggleFilters`, `closeFilters`, `hasSelectableRows`, `selectedItems`, `selectedRows`, `allItemsAreSelected`, `isNavigating`, `isPerformingAction`, `setSearch`, `setPerPage`, `setSort`, `toggleColumn`, `toggleColumnVisibility`, `setColumnSticky`, `makeSticky`, `removeSticky`, `reorderColumns`, `putState`, `toggleItem`, `clearSelection`, `performAction`.

### Headless Usage (`useTable`, `useActions`)

For completely custom layouts (cards, grids, or mobile lists), you can consume the hooks directly without using the packaged table template:

```tsx
import { useActions, useTable, type TableResource } from '@zonvoir/inertia-table-react';

export default function UsersGrid({ users }: { users: TableResource }) {
  const table = useTable(users);
  const actions = useActions(users);

  return (
    <section>
      <input
        value={table.search}
        placeholder="Search..."
        onChange={(e) => table.setSearch(e.target.value)}
      />

      <button type="button" onClick={() => actions.toggleItem('*')}>
        Toggle all rows
      </button>

      <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
        {table.rows.map((row) => (
          <article key={String(row.id)} className="rounded border p-4 shadow-sm">
            <strong>{String(row.name)}</strong>
            <p>{String(row.email)}</p>
          </article>
        ))}
      </div>
    </section>
  );
}
```

---

## Exports Reference

### Components
- `ZonvoirTable` (main table component)
- `Table` (alias for `ZonvoirTable`)
- `InertiaTable` (alias for `ZonvoirTable`)
- `TableConfigurationProvider` (context provider for scoped configuration)
- Kanban & inline editing components (`KanbanBoard`, `KanbanColumn`, `KanbanCard`, `KanbanViewSwitcher`, `KanbanCardList`, `KanbanEmptyState`, `KanbanCardMovementMenu`, `EditableValue`)
- Filter & UI building blocks (`TableFilterButton`, `TableFilterHeader`, `TableFilterPanel`, `TableFilterDrawer`, `FilterEditor`, `FilterInput`, `CommonButton`, `CommonBadge`, `CommonSelect`, `CommonDatepicker`, `CommonDateRangePicker`, `CommonDropdown`, `CommonCheckbox`, `CommonTooltip`, `CommonAlert`, `Switch`, etc.)

### Hooks & Helpers
- `useTable` (table state, pagination, sorting, search, column visibility & stickiness)
- `useActions` (row selection and action dispatch)
- `useKanban` (Kanban board state, optimistic card movement/reordering, column reordering, pagination)
- `useTableFilters` (filter drafts, validation, URL query synchronization)
- `useTableConfiguration`, `useTableDarkMode` (resolved configuration hooks)
- `normalizeTable` (payload normalization helper)
- `configureTable` (global table configuration)
- `visitUrl` (Inertia visit wrapper)

### TypeScript Types
- `TableResource`, `TableDefinition`, `TableColumn`, `TableRow`, `TableRef`, `TableProps`, `TableSlots`
- `KanbanPayload`, `KanbanColumnPayload`, `KanbanCardPayload`, `TableViewsConfig`, `ColumnEditor`, `CellUpdatedPayload`, `CardColumnUpdatedPayload`
- `TableApi`, `UseActionsApi`, `UseKanbanReturn`
- `TableConfiguration`, `ResolvedTableConfiguration`, `TableClasses`, `TableLabels`, `TableIcons`

---

## Documentation

Comprehensive documentation, interactive examples, and API guides are available at:
[https://zonvoir-table.com](https://zonvoir-table.com)

---

## License

`@zonvoir/inertia-table-react` is open-sourced software licensed under the [Apache License, Version 2.0](LICENSE).
