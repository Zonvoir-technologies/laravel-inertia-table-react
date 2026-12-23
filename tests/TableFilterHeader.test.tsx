import { createRef } from 'react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import TableFilterHeader, { type TableFilterHeaderRef } from '../src/components/TableFilterHeader';
import type { CustomFilterSlotProps } from '../src/hooks/useTableContext';
import type { FilterDefinition } from '../src/hooks/useTableFilters';
import { installTableTestHooks } from './tableTestUtils';

describe('TableFilterHeader', () => {
  installTableTestHooks();

  afterEach(() => {
    vi.useRealTimers();
  });

  const filters: FilterDefinition[] = [
    {
      key: 'name',
      label: 'Name',
      type: 'text',
      comparators: [
        { key: 'equals', label: 'Equals' },
        { key: 'contains', label: 'Contains' },
      ],
    },
    {
      key: 'email',
      label: 'Email',
      type: 'text',
      comparators: [{ key: 'contains', label: 'Contains' }],
    },
  ];

  it('renders header section with filter pills when open is true', () => {
    const { container } = render(
      <TableFilterHeader
        open={true}
        filters={filters}
        value={{}}
        activeCount={0}
      />,
    );

    const section = container.querySelector('section');
    expect(section).not.toBeNull();
    expect(section).toHaveAttribute('aria-label', 'Table filters');
    expect(screen.getByText('Name')).toBeInTheDocument();
    expect(screen.getByText('Email')).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: /^Filter by / })).toHaveLength(2);
  });

  it('does not render when open is false', () => {
    const { container } = render(
      <TableFilterHeader
        open={false}
        filters={filters}
        value={{}}
        activeCount={0}
      />,
    );

    expect(container.querySelector('section')).toBeNull();
  });

  it('displays active comparator and value on active pill and clears on x click', () => {
    const onChange = vi.fn();
    const onApply = vi.fn();

    render(
      <TableFilterHeader
        open={true}
        filters={filters}
        value={{ name: { comparator: 'equals', value: 'John' } }}
        activeCount={1}
        onChange={onChange}
        onApply={onApply}
      />,
    );

    const pill = screen.getByRole('button', { name: 'Filter by Name' });
    expect(pill).toHaveTextContent('Equals');
    expect(pill).toHaveTextContent('John');

    const clearBtn = screen.getByRole('button', { name: 'Clear filter' });
    fireEvent.click(clearBtn);

    expect(onChange).toHaveBeenCalledWith({});
    expect(onApply).toHaveBeenCalledTimes(1);
  });

  it('emits onClear through the exposed handleClearAll ref method', () => {
    const ref = createRef<TableFilterHeaderRef>();
    const onClear = vi.fn();

    render(
      <TableFilterHeader
        ref={ref}
        open={true}
        filters={filters}
        value={{ name: { comparator: 'equals', value: 'John' } }}
        activeCount={1}
        onClear={onClear}
      />,
    );

    act(() => {
      ref.current?.handleClearAll();
    });

    expect(onClear).toHaveBeenCalledTimes(1);
  });

  it('calls onApply when value is typed and debounced', () => {
    vi.useFakeTimers();
    const onApply = vi.fn();

    render(
      <TableFilterHeader
        open={true}
        filters={filters}
        value={{}}
        activeCount={0}
        onApply={onApply}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Filter by Name' }));
    const input = document.body.querySelector('input[aria-label="Filter value"]') as HTMLInputElement;
    expect(input).not.toBeNull();

    fireEvent.change(input, { target: { value: 'ray' } });
    expect(onApply).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(450);
    });
    expect(onApply).toHaveBeenCalledTimes(1);
  });

  it('calls onApply when pressing Enter in input', () => {
    const onApply = vi.fn();
    render(
      <TableFilterHeader
        open={true}
        filters={filters}
        value={{}}
        activeCount={0}
        onApply={onApply}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Filter by Name' }));
    const input = document.body.querySelector('input[aria-label="Filter value"]') as HTMLInputElement;
    expect(input).not.toBeNull();

    fireEvent.change(input, { target: { value: 'john' } });
    fireEvent.keyDown(input, { key: 'Enter' });

    expect(onApply).toHaveBeenCalledTimes(1);
  });

  it('preserves comparator selection when value is empty and uses it when typing', () => {
    render(
      <TableFilterHeader
        open={true}
        filters={filters}
        activeCount={0}
      />,
    );

    const trigger = screen.getByRole('button', { name: 'Filter by Name' });
    expect(trigger).toHaveTextContent('Equals');

    fireEvent.click(trigger);

    const select = document.body.querySelector('select[aria-label="Filter comparator"]') as HTMLSelectElement;
    expect(select).not.toBeNull();

    fireEvent.change(select, { target: { value: 'contains' } });
    expect(trigger).toHaveTextContent('Contains');
    expect(select.value).toBe('contains');

    const input = document.body.querySelector('input[aria-label="Filter value"]') as HTMLInputElement;
    fireEvent.change(input, { target: { value: 'foo' } });

    expect(trigger).toHaveTextContent('Contains');
    expect(trigger).toHaveTextContent('foo');
  });

  it('renders custom filter slot filter(key) with slot props', () => {
    let capturedProps: CustomFilterSlotProps | null = null;

    render(
      <TableFilterHeader
        open={true}
        filters={[
          {
            key: 'role',
            label: 'Role',
            type: 'text',
            comparators: [{ key: 'equals', label: 'Equals' }],
          },
        ]}
        value={{ role: { comparator: 'equals', value: 'admin' } }}
        activeCount={1}
        filterSlots={{
          'filter(role)': (props) => {
            capturedProps = props;
            return <div data-testid="custom-header-slot">Custom Role Popover</div>;
          },
        }}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Filter by Role' }));

    expect(screen.getByTestId('custom-header-slot')).toHaveTextContent('Custom Role Popover');
    expect(capturedProps).not.toBeNull();
    expect(capturedProps!.filter.key).toBe('role');
    expect(capturedProps!.value).toBe('admin');
    expect(typeof capturedProps!.update).toBe('function');
    expect(typeof capturedProps!.setDisplayValue).toBe('function');
  });
});
