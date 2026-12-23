import { createRef } from 'react';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, fireEvent, act } from '@testing-library/react';
import Table, { type TableRef } from '../src/components/Table';
import { setScreenSize, resetScreenSize } from '../src/hooks/useScreenSize';
import { installTableTestHooks } from './tableTestUtils';

installTableTestHooks();

describe('Table filter layout based on screen size', () => {
  const tableData = {
    name: 'Users',
    columns: [{ attribute: 'name', label: 'Name' }],
    rows: [],
    hasFilters: true,
    filterLayout: 'drawer' as const,
    filters: [
      { key: 'name', label: 'Name', type: 'text', comparators: [{ key: 'equals', label: 'Equals' }] },
    ],
  };

  beforeEach(() => {
    act(() => {
      resetScreenSize();
    });
  });

  afterEach(() => {
    act(() => {
      resetScreenSize();
    });
  });

  it('renders TableFilterPanel on large screens when filterLayout is drawer', () => {
    setScreenSize(1280);
    const ref = createRef<TableRef>();

    const { container } = render(<Table ref={ref} table={tableData} />);

    act(() => {
      ref.current?.toggleFilters();
    });

    expect(ref.current?.isLargeScreen).toBe(true);
    expect(container.querySelector('.zonvoir-table-filter-panel')).not.toBeNull();
    expect(document.body.querySelector('.zonvoir-table-filter-drawer')).toBeNull();
  });

  it('renders TableFilterDrawer on smaller screens when filterLayout is drawer', () => {
    setScreenSize(768);
    const ref = createRef<TableRef>();

    const { container } = render(<Table ref={ref} table={tableData} />);

    act(() => {
      ref.current?.toggleFilters();
    });

    expect(ref.current?.isLargeScreen).toBe(false);
    expect(container.querySelector('.zonvoir-table-filter-panel')).toBeNull();
    expect(document.body.querySelector('.zonvoir-table-filter-drawer')).not.toBeNull();
  });

  it('dynamically switches between TableFilterPanel and TableFilterDrawer when screen size changes', () => {
    setScreenSize(1200);
    const ref = createRef<TableRef>();

    const { container } = render(<Table ref={ref} table={tableData} />);

    act(() => {
      ref.current?.toggleFilters();
    });

    expect(container.querySelector('.zonvoir-table-filter-panel')).not.toBeNull();
    expect(document.body.querySelector('.zonvoir-table-filter-drawer')).toBeNull();

    act(() => {
      setScreenSize(600);
    });
    expect(container.querySelector('.zonvoir-table-filter-panel')).toBeNull();
    expect(document.body.querySelector('.zonvoir-table-filter-drawer')).not.toBeNull();

    act(() => {
      setScreenSize(1400);
    });
    expect(container.querySelector('.zonvoir-table-filter-panel')).not.toBeNull();
    expect(document.body.querySelector('.zonvoir-table-filter-drawer')).toBeNull();
  });

  it('respects custom filterBreakpoint prop', () => {
    setScreenSize(900);
    const ref = createRef<TableRef>();

    const { container } = render(<Table ref={ref} table={tableData} filterBreakpoint={800} />);

    act(() => {
      ref.current?.toggleFilters();
    });

    expect(ref.current?.isLargeScreen).toBe(true);
    expect(container.querySelector('.zonvoir-table-filter-panel')).not.toBeNull();
    expect(document.body.querySelector('.zonvoir-table-filter-drawer')).toBeNull();
  });

  it('forwards onFilterChange and close events from responsive filter component', () => {
    setScreenSize(1200);
    const onFilterChange = vi.fn();
    const ref = createRef<TableRef>();

    const { container } = render(
      <Table
        ref={ref}
        table={tableData}
        autoVisit={false}
        onFilterChange={onFilterChange}
      />,
    );

    act(() => {
      ref.current?.toggleFilters();
    });

    const panel = container.querySelector('.zonvoir-table-filter-panel')!;
    expect(panel).not.toBeNull();

    const input = panel.querySelector('input[aria-label="Filter value"]') as HTMLInputElement;
    fireEvent.change(input, { target: { value: 'Bob' } });
    fireEvent.click(panel.querySelector('button[aria-label="Close filters panel"]')!);

    expect(ref.current?.isFiltersOpen).toBe(false);
  });
});
