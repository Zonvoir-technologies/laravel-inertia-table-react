<div align="center">

# @zonvoir/inertia-table-react

**React 18 / 19 adapter for [Zonvoir Table](https://zonvoir-table.com)**

Expressive, server-driven tables for Laravel & Inertia — with sorting, search, typed filters, bulk actions, exports, Kanban boards, inline editing, and full dark-mode support.

[![License](https://img.shields.io/badge/license-Apache%202.0-blue.svg)](LICENSE)
[![React](https://img.shields.io/badge/react-18%20%7C%2019-61DAFB?logo=react&logoColor=white)](https://react.dev)
[![Inertia.js](https://img.shields.io/badge/inertia-v2%20%7C%20v3-9553E9)](https://inertiajs.com)
[![Tailwind CSS](https://img.shields.io/badge/tailwindcss-v3.4%20%7C%20v4-38BDF8?logo=tailwindcss&logoColor=white)](https://tailwindcss.com)
[![Docs](https://img.shields.io/badge/docs-zonvoir--table.com-0f172a)](https://zonvoir-table.com)

[Documentation](https://zonvoir-table.com) · [Laravel Package](https://packagist.org/packages/zonvoir/laravel-inertia-table) · [Vue Adapter](https://github.com/Zonvoir-technologies/laravel-inertia-table) · [Svelte Adapter](https://github.com/Zonvoir-technologies/laravel-inertia-table-svelte) · [Report Issue](https://github.com/Zonvoir-technologies/laravel-inertia-table-react/issues)

</div>

---

## Features

- **Server-driven state** — Automatic URL query synchronization for pagination, sorting, search, and filters via Inertia.
- **Typed filter UI** — Header pill bar, side panel, and slide-over drawer layouts for text, numeric, date, boolean, and set filters.
- **Columns & selection** — Column visibility toggling, sticky columns, drag-to-reorder columns, row selection, and bulk actions.
- **Exports & actions** — Row actions, custom frontend action handlers, confirmation dialogs, and export menus.
- **Kanban & inline editing** — Switch between table and board views with optimistic drag-and-drop and in-place cell/card editing (with Pro backend support).
- **Dark mode built in** — Supports `'light'`, `'dark'`, and `'system'` color modes, custom dark class names, and scoped configuration.
- **Headless hooks** — Build completely custom layouts with `useTable`, `useActions`, `useTableFilters`, and `useKanban`.
- **SSR-safe overlays** — Floating dropdowns, tooltips, datepickers, and dialogs rendered via React portals.

---

## Requirements

| Dependency | Version |
| :--- | :--- |
| `react` / `react-dom` | `^18.0.0 \|\| ^19.0.0` |
| `@inertiajs/react` | `^2.0.0 \|\| ^3.0.0` |
| `tailwindcss` | `^3.4.0 \|\| ^4.0.0` |
| `zonvoir/laravel-inertia-table` | Laravel companion package |

---

## Installation

Install the companion Laravel package via Composer:

```bash
composer require zonvoir/laravel-inertia-table
```

Install the React adapter via npm:

```bash
npm install @zonvoir/inertia-table-react
```

---

## Tailwind CSS Setup

Configure Tailwind CSS to scan the package so all component utility classes are included in your build.

### Tailwind CSS 4

Add `@source` to your main stylesheet (e.g. `resources/css/app.css`):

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

Render a fully interactive table with query synchronization, pagination, sorting, search, and selection using a single component:

```tsx
import { ZonvoirTable, type TableResource } from '@zonvoir/inertia-table-react';

interface UsersPageProps {
  users: TableResource;
}

export default function UsersIndex({ users }: UsersPageProps) {
  return <ZonvoirTable table={users} />;
}
```

> **Tip:** `Table` and `InertiaTable` are also exported as aliases for `ZonvoirTable`.

---

## Customization

### Slots & Render Props

Pass a `slots` map (or individual render props such as `renderToolbar`, `renderHeader`, `renderCells`, and `renderEmptyState`) to customize regions while keeping all built-in behavior intact:

```tsx
import { ZonvoirTable, type TableResource } from '@zonvoir/inertia-table-react';

export default function UsersIndex({ users }: { users: TableResource }) {
  return (
    <ZonvoirTable
      table={users}
      slots={{
        toolbar: ({ tableApi }) => <UserTableToolbar tableApi={tableApi} />,

        header: ({ column }) => (
          <span className="font-bold uppercase tracking-wider">{column.label}</span>
        ),

        'cell(email)': ({ row }) => (
          <a href={`mailto:${String(row.email)}`} className="text-indigo-600 hover:underline">
            {String(row.email)}
          </a>
        ),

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

<details>
<summary><strong>View all supported slots</strong></summary>

- **Toolbar & chrome:** `toolbar`, `beforeSearch`, `afterSearch`, `beforeActions`, `afterActions`, `view-switcher`, `column-toggle`, `exports`, `actions`
- **Filters:** `filter-button`, `filter-header`, `filters`, `filter-panel`, `filter(key)`
- **Table:** `header`, `header(attribute)`, `table`, `thead`, `tbody`, `row`, `cell(attribute)`
- **Kanban:** `kanban`, `kanban-column`, `kanban-header`, `kanban-card`, `kanban-empty`, `kanban-footer`
- **States & footer:** `emptyState`, `loadingState`, `pagination`

</details>

### Per-Table & Scoped Configuration

Pass `config` to an individual table or wrap a subtree in `TableConfigurationProvider`:

```tsx
import { TableConfigurationProvider, ZonvoirTable, type TableConfiguration } from '@zonvoir/inertia-table-react';

// Define config outside the component (or memoize it) to avoid re-merging on every render.
const providerConfig: TableConfiguration = { darkMode: 'system' };
const tableConfig: TableConfiguration = {
  labels: { rowsPerPage: 'Rows' },
  classes: { root: 'embedded-table shadow-sm' },
};

export function UsersSection({ users }: { users: TableResource }) {
  return (
    <TableConfigurationProvider config={providerConfig}>
      <ZonvoirTable table={users} config={tableConfig} />
    </TableConfigurationProvider>
  );
}
```

### Global Configuration (`configureTable`)

Set application-wide defaults once during startup (e.g. in `app.tsx`):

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
  darkMode: 'system', // 'light' | 'dark' | 'system' | boolean | { enabled, mode, class, attribute }
});
```

### Dark Mode

The adapter uses Tailwind's `dark:` utilities:

- **Tailwind CSS 4:** Add `@custom-variant dark (&:is(.dark *));` to your CSS.
- **Tailwind CSS 3.4:** Add `darkMode: 'class'` to `tailwind.config.js`.

Pass `darkMode: 'light' | 'dark' | 'system'` (or `true` / `false` / `{ enabled, mode, class }`) via `configureTable`, `TableConfigurationProvider`, or the `config` prop. In `'system'` mode, surfaces automatically react to `prefers-color-scheme: dark`.

### Custom Dynamic Colors

If you use custom theme colors for badges, buttons, or highlights, ensure Tailwind generates those utility classes:

**Tailwind CSS 4:**

```css
@theme {
  --color-olive-500: #8f9948;
  --color-olive-600: #707a38;
}

@source inline("{,hover:,focus-visible:,disabled:}{bg,border,text,ring}-{olive}-{50,100,200,300,400,500,600,700,800,900}");
```

**Tailwind CSS 3.4:**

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

## Runtime Behaviour

### Partial Reloads (`only`)

By default, sorting, searching, pagination, filter, and Kanban load-more visits reload all Inertia page props because the table cannot infer your prop name. Pass the `only` prop to restrict visits to specific prop keys:

```tsx
<ZonvoirTable table={users} only={['users']} />
```

### Icons & Content Security Policy

Default icon names (for example `heroicons:*`, `fontisto:*`, and `akar-icons:*`) are resolved at runtime by Iconify (`https://api.iconify.design`). If your application runs offline or enforces a strict Content Security Policy:

- Allow `https://api.iconify.design` in `connect-src`, **or**
- Replace string icon names with local React components via `configureTable({ icons: { search: SearchIcon, ... } })`.

### Actions, Exports, and Inline Editing Callbacks

- **Custom actions (`useActions` / `performAction`):** Sync handlers must invoke the supplied `onFinish()` callback to clear loading state. Handlers that return a Promise settle automatically: `onExecuted` fires only on fulfillment, and rejections invoke `onError` instead.
- **Exports (`TableExports`):** Export download endpoints are checked against the current origin. Failed downloads display an alert and invoke `onError(message, exportAction)`.
- **Inline edits (`EditableValue`):** Server validation errors are rendered next to the input with `role="alert"` and linked via `aria-describedby` where supported. By default (`autoVisit: true`), edits submit through Inertia and rely on refreshed page props; `onUpdated` fires only when `autoVisit` is `false` (fetch mode).

---

### Validation, navigation and preferences

- Inertia validation failures keep the editor or board mounted. A successful edit or move refreshes page props. Use `onEditError` and `onKanbanError` for application-level feedback.
- `onActionError` receives rejected custom actions and server validation errors. Standalone action components and `useActions` accept `onError`. Cancellation clears loading without emitting a success event.
- `onPersistError` reports a failed save or reset of the column order. The header and column chooser share a pending save. A failed reset leaves the current order visible.
- `putState({ filters, sort, direction })`, pagination and built-in filters compose with pending query changes. Standalone `useTable` follows incoming search resets. The table protects typed search text through a pending visit.
- Column URLs list hidden attributes. The adapter keeps local visibility overrides across unrelated server updates. Restoring a column hidden by default from a shared URL requires explicit visibility support in the backend.
- Kanban loads run asynchronously, one column request at a time. Failed loads offer manual retry. When a column exceeds 500 loaded cards, the adapter disables same-column ordering because the endpoint requires a complete list of IDs. Moving a card to another allowed column remains available.
- Table selection applies to the current page. Row links respect their target and modified clicks. Disabled, confirmed and non-GET actions have no native navigation URL.

## Advanced Usage

### Component Refs (`TableRef`)

Attach a `ref` to drive table state and actions from external buttons, keyboard shortcuts, or sibling components:

```tsx
import { useRef } from 'react';
import { ZonvoirTable, type TableRef, type TableResource } from '@zonvoir/inertia-table-react';

export default function UsersIndex({ users }: { users: TableResource }) {
  const tableRef = useRef<TableRef>(null);

  return (
    <>
      <div className="mb-4 flex gap-2">
        <button type="button" onClick={() => tableRef.current?.setSearch('Ada')}>
          Find Ada
        </button>
        <button type="button" onClick={() => tableRef.current?.toggleColumn('email')}>
          Toggle Email
        </button>
      </div>

      <ZonvoirTable ref={tableRef} table={users} />
    </>
  );
}
```

<details>
<summary><strong>View exposed <code>TableRef</code> properties &amp; methods</strong></summary>

`tableApi`, `actionsApi`, `state`, `rows`, `columns`, `visibleColumns`, `hideableColumns`, `pagination`, `sorting`, `search`, `activeView`, `switchView`, `availableViews`, `hasBulkActions`, `hasFilters`, `isFiltersOpen`, `isLargeScreen`, `toggleFilters`, `closeFilters`, `hasSelectableRows`, `selectedItems`, `selectedRows`, `allItemsAreSelected`, `isNavigating`, `isPerformingAction`, `setSearch`, `setPerPage`, `setSort`, `toggleColumn`, `toggleColumnVisibility`, `setColumnSticky`, `makeSticky`, `removeSticky`, `reorderColumns`, `putState`, `toggleItem`, `clearSelection`, `performAction`

</details>

### Headless Hooks (`useTable`, `useActions`)

Build fully custom layouts (cards, grids, or mobile lists) using the headless hooks directly:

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

| Category | Exports |
| :--- | :--- |
| **Main Components** | `ZonvoirTable`, `Table` (alias), `InertiaTable` (alias), `TableConfigurationProvider` |
| **Kanban & Editing** | `KanbanBoard`, `KanbanColumn`, `KanbanCard`, `KanbanViewSwitcher`, `KanbanCardList`, `KanbanEmptyState`, `KanbanCardMovementMenu`, `EditableValue` |
| **Filters & UI** | `TableFilterButton`, `TableFilterHeader`, `TableFilterPanel`, `TableFilterDrawer`, `ActiveFilters`, `FilterEditor`, `FilterInput`, `FilterWrapper`, `TextFilter`, `BooleanFilter`, `DateFilter`, `NumericFilter`, `SetFilter`, `CommonButton`, `CommonBadge`, `CommonSelect`, `CommonDatepicker`, `CommonDateRangePicker`, `CommonDropdown`, `CommonCheckbox`, `CommonTooltip`, `CommonAlert`, `Switch` |
| **Hooks** | `useTable`, `useActions`, `useKanban`, `useTableFilters`, `useColumnPersistence`, `useScreenSize`, `useTableConfiguration`, `useTableDarkMode`, `useFloatingPopover`, `useFloatingPosition`, `usePageScrollLock`, `useScrollContainerLock` |
| **Helpers** | `configureTable`, `resetTableConfiguration`, `resolveTableConfiguration`, `normalizeTable`, `visitUrl`, `tableClass`, `tableLabel`, `iconFor` |
| **Key Types** | `TableResource`, `TableDefinition`, `TableColumn`, `TableRow`, `TableRef`, `TableProps`, `TableSlots`, `TableApi`, `UseActionsApi`, `UseKanbanReturn`, `KanbanPayload`, `TableConfiguration`, `ResolvedTableConfiguration`, `TableColorMode`, `TableDarkMode`, `ResolvedTableDarkMode` |

---

## Development

```bash
npm install
npm run typecheck   # tsc --noEmit
npm run lint        # eslint .
npm test            # vitest run
npm run build       # vite build
```

---

## Documentation

Full guides, interactive examples, and API references are available at **[zonvoir-table.com](https://zonvoir-table.com)**.

## License

`@zonvoir/inertia-table-react` is open-sourced software licensed under the [Apache License, Version 2.0](LICENSE).
