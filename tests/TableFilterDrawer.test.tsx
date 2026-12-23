import { useState } from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import TableFilterDrawer from '../src/components/TableFilterDrawer';
import type { CustomFilterSlotProps } from '../src/hooks/useTableContext';
import type { FilterDefinition } from '../src/hooks/useTableFilters';

describe('TableFilterDrawer', () => {
  const filters: FilterDefinition[] = [
    {
      key: 'name',
      label: 'Name',
      type: 'text',
      comparators: [{ key: 'equals', label: 'Equals' }],
    },
  ];

  it('renders drawer when open is true', () => {
    render(
      <TableFilterDrawer
        open={true}
        teleport={false}
        filters={filters}
        value={{}}
        activeCount={0}
      />,
    );

    expect(screen.getByText('Filters')).toBeInTheDocument();
    expect(screen.getByText('Name')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Close filters drawer' })).toBeInTheDocument();
  });

  it('emits onClear and onOpenChange(false) when Reset All is clicked', () => {
    const onClear = vi.fn();
    const onOpenChange = vi.fn();

    render(
      <TableFilterDrawer
        open={true}
        teleport={false}
        filters={filters}
        value={{}}
        activeCount={1}
        onClear={onClear}
        onOpenChange={onOpenChange}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Reset All' }));
    expect(onClear).toHaveBeenCalledTimes(1);
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('emits onApply and onOpenChange(false) when Apply Filters is clicked', () => {
    const onApply = vi.fn();
    const onOpenChange = vi.fn();

    render(
      <TableFilterDrawer
        open={true}
        teleport={false}
        filters={filters}
        value={{ name: { comparator: 'equals', value: 'John' } }}
        activeCount={1}
        onApply={onApply}
        onOpenChange={onOpenChange}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Apply Filters' }));
    expect(onApply).toHaveBeenCalledTimes(1);
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('supports table prop integration with useTableFilters', () => {
    const table = {
      name: 'users',
      filters,
      state: {
        filters: [{ key: 'name', comparator: 'equals', value: 'Jane' }],
      },
    };

    render(<TableFilterDrawer open={true} teleport={false} table={table} />);

    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    const input = screen.getByDisplayValue('Jane') as HTMLInputElement;
    expect(input.value).toBe('Jane');
  });

  it('renders custom filter slot filter(key) with slot props in drawer', () => {
    let capturedProps: CustomFilterSlotProps | null = null;

    render(
      <TableFilterDrawer
        open={true}
        teleport={false}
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
            return <div data-testid="custom-drawer-slot">Custom Role Drawer</div>;
          },
        }}
      />,
    );

    expect(screen.getByTestId('custom-drawer-slot')).toHaveTextContent('Custom Role Drawer');
    expect(capturedProps).not.toBeNull();
    expect(capturedProps!.filter.key).toBe('role');
    expect(capturedProps!.value).toBe('admin');
    expect(typeof capturedProps!.update).toBe('function');
  });

  it('supports controlled open state transitions via parent wrapper', () => {
    function Parent() {
      const [open, setOpen] = useState(true);
      return (
        <TableFilterDrawer
          open={open}
          teleport={false}
          filters={[
            {
              key: 'status',
              label: 'Status',
              type: 'text',
              comparators: [{ key: 'equals', label: 'Equals' }],
            },
          ]}
          onOpenChange={setOpen}
          filterSlots={{
            'filter(status)': () => <div className="custom-status-drawer">Custom Status Drawer Slot Content</div>,
          }}
        />
      );
    }

    render(<Parent />);
    expect(screen.getByText('Custom Status Drawer Slot Content')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Close filters drawer' }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});
