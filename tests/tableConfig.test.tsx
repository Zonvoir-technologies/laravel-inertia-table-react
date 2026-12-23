import { act, render, renderHook, screen } from '@testing-library/react';
import {
  configureTable,
  defaultTableConfiguration,
  iconFor,
  TableConfigurationProvider,
  resetTableConfiguration,
  resolveTableConfiguration,
  tableClass,
  tableLabel,
  useTableConfiguration,
  useTableDarkMode,
} from '../src/config/tableConfig';
import {
  Table,
  TableFilterHeader,
  TableFilterDrawer,
  TableFilterPanel,
  ActiveFilters,
  normalizeTable,
} from '../src';

afterEach(() => resetTableConfiguration());

describe('table configuration', () => {
  it('merges overrides, deduplicates classes, and enables the dark theme', () => {
    const configuration = configureTable({
      icons: { search: 'custom-search' },
      classes: { root: 'zt-table custom custom', toolbar: '' },
      labels: { search: 'Find rows' },
      darkMode: true,
    });

    expect(configuration.icons.search).toBe('custom-search');
    expect(configuration.labels.search).toBe('Find rows');
    expect(configuration.classes.root.split(' ').filter((token) => token === 'custom')).toHaveLength(1);
    expect(configuration.classes.rootDark).toContain('dark');
    expect(configuration.classes.toolbar).toContain('dark:bg-slate-900');
  });

  it('accepts object dark-mode settings and raw React icon components', () => {
    const Icon = () => <svg />;
    const configuration = resolveTableConfiguration({
      icons: { retry: Icon },
      darkMode: { enabled: true, class: 'theme-dark', attribute: 'data-theme' },
    });

    expect(configuration.darkMode).toMatchObject({ enabled: true, class: 'theme-dark', attribute: 'data-theme' });
    expect(configuration.icons.retry).toBe(Icon);
  });

  it('provides configuration to descendants and resolves classes and icons', () => {
    function Child() {
      const configuration = useTableConfiguration();
      return (
        <output
          data-class={tableClass('root', ['extra', false, 'extra'], configuration)}
          data-search-icon={String(iconFor('search', configuration))}
          data-fallback-icon={String(iconFor('unconfigured-icon', configuration))}
          data-label={configuration.labels.search}
        />
      );
    }

    const { container } = render(
      <TableConfigurationProvider
        config={{
          icons: { search: 'provided-search' },
          labels: { search: 'Provided search' },
        }}
      >
        <Child />
      </TableConfigurationProvider>,
    );

    const output = container.querySelector('output')!;
    expect(output.getAttribute('data-class')).toContain('extra');
    expect(output.getAttribute('data-search-icon')).toBe('provided-search');
    expect(output.getAttribute('data-fallback-icon')).toBe('unconfigured-icon');
    expect(output.getAttribute('data-label')).toBe('Provided search');
  });

  it('uses the global configuration when no provider is present', () => {
    configureTable({ labels: { search: 'Global search' }, darkMode: false });
    expect(resolveTableConfiguration().labels.search).toBe('Global search');
    expect(resolveTableConfiguration().darkMode.enabled).toBe(false);
  });

  const createTableData = (extra = {}) =>
    normalizeTable({
      name: 'Users',
      columns: [
        { attribute: 'name', label: 'Name', sortable: true },
        { attribute: 'role', label: 'Role', sortable: true },
      ],
      rows: [
        { id: 1, name: 'Alice', role: 'admin' },
        { id: 2, name: 'Bob', role: 'editor' },
      ],
      filters: [
        {
          key: 'name',
          label: 'Name',
          type: 'text',
          comparators: [
            { key: 'equals', label: 'Equals', value: 'equals' },
            { key: 'contains', label: 'Contains', value: 'contains' },
          ],
        },
      ],
      pagination: {
        currentPage: 1,
        lastPage: 1,
        perPage: 10,
        total: 2,
      },
      sorting: {},
      hasFilters: true,
      ...extra,
    });

  it('exposes default filter and reordering labels, icons, and classes', () => {
    expect(defaultTableConfiguration.labels.applyFilters).toBe('Apply Filters');
    expect(defaultTableConfiguration.labels.resetAll).toBe('Reset All');
    expect(defaultTableConfiguration.labels.noFiltersAvailable).toBe('No filters available for this table.');
    expect(defaultTableConfiguration.icons.filterChevron).toBe('heroicons:chevron-down');
    expect(defaultTableConfiguration.icons.filterClose).toBe('heroicons:x-mark');
    expect(defaultTableConfiguration.classes.filterButton).toBe('zonvoir-table-filter-btn');

    expect(defaultTableConfiguration.labels.dragToReorder).toBe('Drag to reorder');
    expect(defaultTableConfiguration.labels.resetOrder).toBe('Reset to default order');
    expect(defaultTableConfiguration.icons.dragHandle).toBe('akar-icons:drag-vertical');
    expect(defaultTableConfiguration.classes.dragHandle).toContain('pointer-events-none');
    expect(defaultTableConfiguration.classes.reorderResetButton).toContain('font-medium');
    expect(defaultTableConfiguration.classes.reorderableHeaderCell).toContain('cursor-grab');
    expect(defaultTableConfiguration.classes.reorderDropTargetLeft).toContain('border-l-4');

    expect(defaultTableConfiguration.classes.kanbanCardList).toContain('overflow-y-auto');
    expect(defaultTableConfiguration.classes.kanbanCardList).toContain('[-ms-overflow-style:none]');
    expect(defaultTableConfiguration.classes.kanbanCardList).toContain('[scrollbar-width:none]');
    expect(defaultTableConfiguration.classes.kanbanCardList).toContain('[&::-webkit-scrollbar]:hidden');

    const boardClasses = defaultTableConfiguration.classes.kanbanBoard.split(' ');
    const columnClasses = defaultTableConfiguration.classes.kanbanColumn.split(' ');
    expect(boardClasses).toContain('overflow-x-auto');
    expect(boardClasses).toContain('gap-4');
    expect(boardClasses).not.toContain('border');
    expect(boardClasses).not.toContain('rounded-lg');
    expect(boardClasses).not.toContain('bg-slate-100');
    expect(columnClasses).toContain('flex-1');
    expect(columnClasses).toContain('min-w-80');
    expect(columnClasses).toContain('bg-slate-100');
    expect(columnClasses).toContain('rounded-lg');
    expect(columnClasses).toContain('border');
    expect(columnClasses).not.toContain('w-80');

    expect(defaultTableConfiguration.classes.viewSwitcher.split(' ')).toContain('h-9');
    expect(defaultTableConfiguration.classes.viewSwitcherButton.split(' ')).toContain('h-full');
    expect(defaultTableConfiguration.classes.viewSwitcherButton.split(' ')).toContain('text-[13px]');
  });

  it('supports tableLabel helper with string and dynamic functions', () => {
    expect(tableLabel('applyFilters')).toBe('Apply Filters');
    expect(tableLabel('filterBy', 'Status')).toBe('Filter by Status');
    expect(tableLabel('nonExistentKey')).toBe('nonExistentKey');
  });

  it('allows global customization of filter labels via configureTable', () => {
    configureTable({
      labels: {
        applyFilters: 'Appliquer les filtres',
        resetAll: 'Tout réinitialiser',
        filters: 'Filtres',
      },
    });

    render(
      <TableFilterDrawer
        open={true}
        teleport={false}
        table={createTableData({ filterLayout: 'drawer' })}
      />,
    );

    expect(document.body.textContent).toContain('Filtres');
    expect(document.body.textContent).toContain('Tout réinitialiser');
    expect(document.body.textContent).toContain('Appliquer les filtres');
  });

  it('allows per-table customization of filter labels and classes via config prop', () => {
    const tableData = createTableData({ filterLayout: 'drawer' });
    const customConfig = {
      labels: {
        filters: 'Custom Filter Title',
        applyFilters: 'Save Filters',
        resetAll: 'Clear Everything',
      },
      classes: {
        filterButton: 'my-custom-filter-button',
      },
    };

    const { container } = render(<Table table={tableData} config={customConfig} />);
    const filterBtn = container.querySelector('.my-custom-filter-button');
    expect(filterBtn).not.toBeNull();
    expect(filterBtn?.textContent).toContain('Custom Filter Title');

    render(
      <TableConfigurationProvider config={customConfig}>
        <TableFilterDrawer open={true} teleport={false} table={tableData} />
      </TableConfigurationProvider>,
    );

    expect(screen.getByText('Clear Everything')).toBeTruthy();
    expect(screen.getByText('Save Filters')).toBeTruthy();
  });

  it('applies custom filter labels and icons in TableFilterHeader', () => {
    const tableData = createTableData({ filterLayout: 'header' });

    const { container } = render(
      <TableFilterHeader
        open={true}
        table={tableData}
        filters={[
          {
            key: 'name',
            label: 'Name',
            type: 'text',
            comparators: [{ key: 'equals', label: 'Equals' }],
          },
        ]}
        value={{ name: { comparator: 'equals', value: 'John' } }}
        activeCount={1}
      />,
    );

    expect(container.textContent).toContain('Clear all filters');
    expect(container.querySelector('span[aria-label="Clear filter"]')).not.toBeNull();
  });

  it('allows overriding custom icons in filter components', () => {
    configureTable({
      icons: {
        filterClose: 'lucide:x',
        filterChevron: 'lucide:chevron-down',
      },
    });

    const { container } = render(
      <TableFilterHeader
        open={true}
        filters={[
          {
            key: 'name',
            label: 'Name',
            type: 'text',
            comparators: [{ key: 'equals', label: 'Equals' }],
          },
        ]}
        value={{}}
      />,
    );

    expect(container.querySelector('button[aria-label="Filter by Name"]')).not.toBeNull();
  });

  it('renders ActiveFilters with custom classes and custom remove icon', () => {
    configureTable({
      icons: {
        filterRemove: 'custom:trash-icon',
      },
      classes: {
        activeFilterTag: 'my-active-tag-class',
      },
    });

    const { container } = render(
      <ActiveFilters
        definitions={[
          {
            key: 'name',
            label: 'Name',
            type: 'text',
            comparators: [{ key: 'equals', label: 'Equals' }],
          },
        ]}
        filters={[{ key: 'name', comparator: 'equals', value: 'Alice' }]}
      />,
    );

    expect(container.querySelector('.my-active-tag-class')).not.toBeNull();
  });

  it('renders TableFilterPanel with customized labels', () => {
    configureTable({
      labels: {
        filters: 'Side Filters',
        applyFilters: 'Run Query',
        resetAll: 'Wipe All',
      },
    });

    const { container } = render(
      <TableFilterPanel open={true} table={createTableData({ filterLayout: 'panel' })} />,
    );

    expect(container.textContent).toContain('Side Filters');
    expect(container.textContent).toContain('Wipe All');
    expect(container.textContent).toContain('Run Query');
  });

  it('correctly resolves dark mode state via useTableDarkMode', () => {
    configureTable({ darkMode: true });

    const r1 = renderHook(() => useTableDarkMode());
    expect(r1.result.current.isDark).toBe(true);
    expect(r1.result.current.darkClass).toBe('dark');

    configureTable({
      darkMode: {
        enabled: true,
        class: 'theme-dark',
      },
    });

    const r2 = renderHook(() => useTableDarkMode());
    expect(r2.result.current.isDark).toBe(true);
    expect(r2.result.current.darkClass).toBe('theme-dark');

    configureTable({ darkMode: false });

    const r3 = renderHook(() => useTableDarkMode());
    expect(r3.result.current.isDark).toBe(false);
  });

  it('uses solid dark surfaces in every filter layout', () => {
    configureTable({ darkMode: true });
    const table = createTableData();

    const { container: headerContainer } = render(<TableFilterHeader open={true} table={table} />);
    const { container: panelContainer } = render(<TableFilterPanel open={true} table={table} />);
    const { container: drawerContainer } = render(<TableFilterDrawer open={true} teleport={false} table={table} />);

    expect(headerContainer.querySelector('.zonvoir-table-filter-header')!.className.split(/\s+/)).toEqual(
      expect.arrayContaining(['dark', 'bg-slate-900', 'border-slate-800', 'text-slate-100']),
    );
    expect(panelContainer.querySelector('.zonvoir-table-filter-panel')!.className.split(/\s+/)).toEqual(
      expect.arrayContaining(['dark', 'bg-slate-900', 'border-slate-800', 'text-slate-100']),
    );
    expect(drawerContainer.querySelector('[role="dialog"]')!.className.split(/\s+/)).toEqual(
      expect.arrayContaining(['dark', 'bg-slate-900', 'border-slate-800', 'text-slate-100']),
    );
    expect(panelContainer.querySelector('[role="combobox"]')!.className).toContain('dark:bg-slate-800');
    expect(panelContainer.querySelector('input')!.className).toContain('dark:bg-slate-800');
    expect(panelContainer.querySelector('[data-filter-key] label')!.className).toContain('text-slate-200');
    expect(drawerContainer.querySelector('[role="combobox"]')!.className).toContain('dark:bg-slate-800');
    expect(drawerContainer.querySelector('input')!.className).toContain('dark:bg-slate-800');
  });

  it('keeps filter surfaces in light mode regardless of the system color scheme', () => {
    configureTable({ darkMode: false });
    const table = createTableData();

    const { container: panelContainer } = render(<TableFilterPanel open={true} table={table} />);
    const { container: drawerContainer } = render(<TableFilterDrawer open={true} teleport={false} table={table} />);

    const panelRoot = panelContainer.querySelector('.zonvoir-table-filter-panel')!;
    expect(panelRoot.getAttribute('data-dark-mode')).toBe('disabled');
    expect(panelRoot.className.split(/\s+/)).toContain('bg-white');
    expect(panelRoot.className.split(/\s+/)).not.toContain('bg-slate-900');

    const drawerDialog = drawerContainer.querySelector('[role="dialog"]')!;
    expect(drawerContainer.querySelector('.zonvoir-table-filter-drawer')!.getAttribute('data-dark-mode')).toBe('disabled');
    expect(drawerDialog.className.split(/\s+/)).toContain('bg-white');
    expect(drawerDialog.className.split(/\s+/)).not.toContain('bg-slate-900');

    for (const input of [panelContainer.querySelector('input')!, drawerContainer.querySelector('input')!]) {
      expect(input.className.split(/\s+/)).toContain('bg-white');
      expect(input.className.split(/\s+/)).not.toContain('bg-slate-800');
      expect(input.className.split(/\s+/)).not.toContain('dark:bg-slate-800');
    }
  });

  it('reacts to the operating-system preference in system mode', () => {
    let changeListener: ((event: { matches: boolean }) => void) | undefined;
    const originalMatchMedia = window.matchMedia;
    window.matchMedia = ((query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addEventListener: (_event: string, listener: (event: { matches: boolean }) => void) => {
        changeListener = listener;
      },
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    })) as unknown as typeof window.matchMedia;

    try {
      configureTable({ darkMode: 'system' });

      const SystemProbe = () => {
        const { isDark, mode } = useTableDarkMode();
        return <div data-testid="probe" data-mode={mode} data-dark={String(isDark)} />;
      };

      const { getByTestId, rerender } = render(<SystemProbe />);
      expect(getByTestId('probe').getAttribute('data-mode')).toBe('system');
      expect(getByTestId('probe').getAttribute('data-dark')).toBe('false');

      act(() => {
        changeListener?.({ matches: true });
      });
      rerender(<SystemProbe />);
      expect(getByTestId('probe').getAttribute('data-dark')).toBe('true');
    } finally {
      window.matchMedia = originalMatchMedia;
    }
  });
});
