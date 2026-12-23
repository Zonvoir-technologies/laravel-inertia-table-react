import { describe, it, expect, vi } from 'vitest';
import { render, fireEvent } from '@testing-library/react';
import TableHeader from '../src/components/TableHeader';
import type { TableColumn, TableSorting } from '../src/types/table';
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

const sampleSorting: TableSorting = {
  column: null,
  direction: null,
};

describe('TableHeader column reordering', () => {
  it('does not make headers draggable when reordering is disabled', () => {
    const { container } = render(
      <table>
        <TableHeader
          columns={sampleColumns}
          sorting={sampleSorting}
          stickyOffsets={{}}
          stickySides={{}}
          isColumnSticky={() => false}
        />
      </table>,
    );

    const ths = container.querySelectorAll('th');
    expect(ths).toHaveLength(3);
    expect(ths[0].getAttribute('draggable')).toBeNull();
    expect(ths[1].getAttribute('draggable')).toBeNull();
    expect(ths[2].getAttribute('draggable')).toBeNull();
  });

  it('renders table headers with draggable attribute when reorderable is true', () => {
    const { container } = render(
      <table>
        <TableHeader
          columns={sampleColumns}
          sorting={sampleSorting}
          stickyOffsets={{}}
          stickySides={{}}
          isColumnSticky={() => false}
          reorderable={true}
        />
      </table>,
    );

    const ths = container.querySelectorAll('th');
    expect(ths).toHaveLength(3);
    expect(ths[0].getAttribute('draggable')).toBe('true');
    expect(ths[1].getAttribute('draggable')).toBe('true');
    expect(ths[2].getAttribute('draggable')).toBe('true');
  });

  it('renders table headers with draggable when table has reorderable meta', () => {
    const { container } = render(
      <table>
        <TableHeader
          columns={sampleColumns}
          sorting={sampleSorting}
          stickyOffsets={{}}
          stickySides={{}}
          isColumnSticky={() => false}
          table={{
            name: 'users',
            meta: { reorderable: true },
          }}
        />
      </table>,
    );

    const ths = container.querySelectorAll('th');
    expect(ths[0].getAttribute('draggable')).toBe('true');
  });

  it('reorders columns when dragging a header over another and dropping', () => {
    const reorderMock = vi.fn();
    const onReorder = vi.fn();

    const { container } = render(
      <table>
        <TableHeader
          columns={sampleColumns}
          sorting={sampleSorting}
          stickyOffsets={{}}
          stickySides={{}}
          isColumnSticky={() => false}
          reorderable={true}
          tableApi={{ reorderColumns: reorderMock }}
          table={{ name: 'test-table', meta: {} }}
          onReorder={onReorder}
        />
      </table>,
    );

    const ths = container.querySelectorAll('th');

    fireEvent.dragStart(ths[0], {
      dataTransfer: { effectAllowed: '', setData: vi.fn() },
    });
    fireEvent.drop(ths[2]);

    expect(onReorder).toHaveBeenCalledWith(['name', 'status', 'id']);
    expect(reorderMock).toHaveBeenCalledWith(['name', 'status', 'id']);
  });
});
