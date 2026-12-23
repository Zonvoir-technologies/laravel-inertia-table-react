import { describe, it, expect, vi } from 'vitest';
import { render, fireEvent, screen } from '@testing-library/react';
import ToggleColumnsDropdown from '../src/components/ToggleColumnsDropdown';
import type { TableColumn } from '../src/types/table';
import { installTableTestHooks } from './tableTestUtils';

installTableTestHooks();

const sampleColumns: TableColumn[] = [
  {
    attribute: 'id',
    label: 'ID',
    sortable: true,
    toggleable: true,
    visible: true,
    alignment: 'left',
    meta: {},
  },
  {
    attribute: 'name',
    label: 'Name',
    sortable: true,
    toggleable: true,
    visible: true,
    alignment: 'left',
    meta: {},
  },
  {
    attribute: 'status',
    label: 'Status',
    sortable: true,
    toggleable: true,
    visible: true,
    alignment: 'left',
    meta: {},
  },
];

describe('ToggleColumnsDropdown column reordering', () => {
  it('renders without drag handles or draggable attributes when reorderable is false', () => {
    render(
      <ToggleColumnsDropdown
        columns={sampleColumns}
        isColumnVisible={(attr: string) => attr !== 'status'}
        reorderable={false}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: /Columns/ }));

    const items = document.body.querySelectorAll('[role="menuitemcheckbox"]');
    expect(items).toHaveLength(3);
    expect(items[0].getAttribute('draggable')).toBeNull();
    expect(document.body.querySelector('button.w-full')).toBeNull();
  });

  it('renders all columns with drag items when reorderable is true', () => {
    render(
      <ToggleColumnsDropdown
        columns={sampleColumns}
        isColumnVisible={(attr: string) => attr !== 'status'}
        reorderable={true}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: /Columns/ }));

    const items = document.body.querySelectorAll('[role="menuitemcheckbox"]');
    expect(items).toHaveLength(3);
    expect(items[0].textContent).toContain('ID');
    expect(items[1].textContent).toContain('Name');
    expect(items[2].textContent).toContain('Status');
    expect(items[0].getAttribute('draggable')).toBe('true');
  });

  it('reorders columns on drag and drop', () => {
    const reorderMock = vi.fn();
    const onReorder = vi.fn();

    render(
      <ToggleColumnsDropdown
        columns={sampleColumns}
        isColumnVisible={() => true}
        reorderable={true}
        tableApi={{ reorderColumns: reorderMock }}
        table={{ name: 'test-table', meta: {} }}
        onReorder={onReorder}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: /Columns/ }));

    const items = document.body.querySelectorAll<HTMLElement>('[role="menuitemcheckbox"]');
    fireEvent.dragStart(items[0], {
      dataTransfer: { effectAllowed: '', setData: vi.fn() },
    });
    fireEvent.drop(items[2]);

    expect(onReorder).toHaveBeenCalledWith(['name', 'status', 'id']);
    expect(reorderMock).toHaveBeenCalledWith(['name', 'status', 'id']);
  });
});
