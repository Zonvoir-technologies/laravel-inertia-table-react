import { describe, it, expect, vi } from 'vitest';
import { render, fireEvent } from '@testing-library/react';
import TableHeader from '../src/components/TableHeader';
import type { TableColumn } from '../src/types/table';
import { installTableTestHooks } from './tableTestUtils';

installTableTestHooks();

const columns: TableColumn[] = [
  { attribute: 'name', label: 'Name', sortable: true, toggleable: false, stickable: true, visible: true, alignment: 'right', meta: {}, tooltip: 'Person name' },
  { attribute: 'email', label: 'Email', sortable: false, toggleable: true, visible: true, alignment: 'center', meta: {} },
  { attribute: 'role', label: 'Role', sortable: false, toggleable: false, visible: true, alignment: 'left', meta: {}, tooltip: 'Access role' },
];

describe('TableHeader guards', () => {
  it('forwards only supported sort, stick, and hide actions and renders tooltips', () => {
    const onSort = vi.fn();
    const onStick = vi.fn();
    const onHide = vi.fn();

    const { container } = render(
      <table>
        <TableHeader
          columns={columns}
          sorting={{ column: null, direction: null }}
          sticky={false}
          stickyOffsets={{}}
          stickySides={{}}
          isColumnSticky={() => false}
          onSort={onSort}
          onStick={onStick}
          onHide={onHide}
        />
      </table>,
    );

    expect(container.querySelector('thead')?.className).toContain('relative');

    // Column 0 (name): sortable & stickable & not toggleable -> click trigger opens menu
    const nameBtn = container.querySelectorAll('th')[0].querySelector('[role="button"]')!;
    fireEvent.click(nameBtn);
    const nameItems = document.body.querySelectorAll<HTMLElement>('[role="menuitem"]');
    fireEvent.click(nameItems[0]); // sort asc
    expect(onSort).toHaveBeenCalledWith({ column: columns[0], direction: 'asc' });

    fireEvent.click(nameBtn);
    const nameItems2 = document.body.querySelectorAll<HTMLElement>('[role="menuitem"]');
    fireEvent.click(nameItems2[2]); // stick
    expect(onStick).toHaveBeenCalledWith(columns[0]);

    // Column 1 (email): toggleable only -> click opens menu with hide
    const emailBtn = container.querySelectorAll('th')[1].querySelector('[role="button"]')!;
    fireEvent.click(emailBtn);
    const emailItems = document.body.querySelectorAll<HTMLElement>('[role="menuitem"]');
    fireEvent.click(emailItems[0]); // hide
    expect(onHide).toHaveBeenCalledWith(columns[1]);

    // Column 2 (role): neither sortable nor toggleable nor stickable -> shows tooltip on pointer enter
    const roleSpan = container.querySelectorAll('th')[2].querySelector('span.inline-flex')!;
    fireEvent.pointerEnter(roleSpan);
    expect(document.body.querySelector('[role="tooltip"]')?.textContent).toContain('Access role');
  });
});
