import { describe, it, expect, vi } from 'vitest';
import { render, fireEvent } from '@testing-library/react';
import TableHeaderDropdown from '../src/components/TableHeaderDropdown';
import type { TableColumn } from '../src/types/table';
import { installTableTestHooks } from './tableTestUtils';

installTableTestHooks();

const column: TableColumn = {
  attribute: 'name',
  label: 'Name',
  sortable: true,
  toggleable: true,
  visible: true,
  alignment: 'left',
  meta: {},
};

describe('TableHeaderDropdown', () => {
  it('emits sorting, sticking and hiding actions', () => {
    const onSort = vi.fn();
    const onStick = vi.fn();
    const onHide = vi.fn();

    const { container } = render(
      <TableHeaderDropdown
        column={column}
        canStick={true}
        isSticky={false}
        onSort={onSort}
        onStick={onStick}
        onHide={onHide}
      />,
    );

    const trigger = container.querySelector('[role="button"]')!;

    fireEvent.click(trigger);
    fireEvent.click(document.body.querySelectorAll<HTMLElement>('[role="menuitem"]')[0]);
    expect(onSort).toHaveBeenCalledWith('asc');

    fireEvent.click(trigger);
    fireEvent.click(document.body.querySelectorAll<HTMLElement>('[role="menuitem"]')[2]);
    expect(onStick).toHaveBeenCalledTimes(1);

    fireEvent.click(trigger);
    fireEvent.click(document.body.querySelectorAll<HTMLElement>('[role="menuitem"]')[3]);
    expect(onHide).toHaveBeenCalledTimes(1);
  });
});
