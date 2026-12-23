import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import TableFilterPanel from '../src/components/TableFilterPanel';
import type { FilterDefinition } from '../src/hooks/useTableFilters';

describe('TableFilterPanel', () => {
  const filters: FilterDefinition[] = [
    {
      key: 'name',
      label: 'Name',
      type: 'text',
      comparators: [{ key: 'equals', label: 'Equals' }],
    },
  ];

  it('renders inline panel when open is true', () => {
    const { container } = render(
      <TableFilterPanel
        open={true}
        filters={filters}
        value={{}}
        activeCount={0}
      />,
    );

    expect(container.querySelector('aside')).not.toBeNull();
    expect(screen.getByText('Filters')).toBeInTheDocument();
    expect(screen.getByText('Name')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Close filters panel' })).toBeInTheDocument();
  });

  it('calls onClear when Reset All is clicked', () => {
    const onClear = vi.fn();
    render(
      <TableFilterPanel
        open={true}
        filters={filters}
        value={{}}
        activeCount={1}
        onClear={onClear}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Reset All' }));
    expect(onClear).toHaveBeenCalledTimes(1);
  });

  it('calls onApply when Apply Filters is clicked', () => {
    const onApply = vi.fn();
    render(
      <TableFilterPanel
        open={true}
        filters={filters}
        value={{ name: { comparator: 'equals', value: 'John' } }}
        activeCount={1}
        onApply={onApply}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Apply Filters' }));
    expect(onApply).toHaveBeenCalledTimes(1);
  });

  it('reconciles draft when server filter state updates while open', () => {
    const table = {
      name: 'users',
      filters,
      state: {
        filters: [{ key: 'name', comparator: 'equals', value: 'John' }],
      },
    };

    const { rerender } = render(<TableFilterPanel open={true} table={table} />);

    expect((screen.getByRole('textbox') as HTMLInputElement).value).toBe('John');

    rerender(
      <TableFilterPanel
        open={true}
        table={{
          name: 'users',
          filters,
          state: {
            filters: [{ key: 'name', comparator: 'equals', value: 'Jane' }],
          },
        }}
      />,
    );

    expect((screen.getByRole('textbox') as HTMLInputElement).value).toBe('Jane');
  });

  it('submits controlled value when provided alongside table prop', () => {
    const onApply = vi.fn();
    const onFilterChange = vi.fn();
    const table = {
      name: 'users',
      filters,
      state: {
        filters: [{ key: 'name', comparator: 'equals', value: 'John' }],
      },
    };

    render(
      <TableFilterPanel
        open={true}
        table={table}
        autoVisit={false}
        value={{
          name: { comparator: 'equals', value: 'Jane' },
        }}
        onApply={onApply}
        onFilterChange={onFilterChange}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Apply Filters' }));

    expect(onApply).toHaveBeenCalledTimes(1);
    expect(onFilterChange).toHaveBeenCalledWith([
      { key: 'name', comparator: 'equals', value: 'Jane' },
    ]);
  });

  it('renders a sticky inner container with scrollable body and pinned footer', () => {
    const { container } = render(
      <TableFilterPanel
        open={true}
        filters={filters}
        value={{}}
        activeCount={0}
      />,
    );

    const stickyContainer = container.querySelector('.zonvoir-table-filter-panel-sticky') as HTMLElement;
    expect(stickyContainer).not.toBeNull();
    expect(stickyContainer.className).toContain('sticky');
    expect(stickyContainer.className).toContain('top-0');

    const body = stickyContainer.querySelector('.overflow-y-auto') as HTMLElement;
    expect(body).not.toBeNull();
    expect(body.className).toContain('flex-1');
    expect(body.className).toContain('min-h-0');

    const footer = Array.from(stickyContainer.querySelectorAll('div')).find((d) =>
      d.className.includes('border-t'),
    );
    expect(footer).toBeDefined();
    expect(footer?.className).toContain('shrink-0');
    expect(footer?.className).toContain('mt-auto');
    expect(footer).toHaveTextContent('Reset All');
    expect(footer).toHaveTextContent('Apply Filters');
  });
});
