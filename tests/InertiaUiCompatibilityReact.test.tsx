import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import Table from '../src/components/Table';
import { TableConfigurationProvider, resetTableConfiguration } from '../src/config/tableConfig';
import { installTableTestHooks, makeTableColumn, makeTableDefinition } from './tableTestUtils';

describe('React Table compatibility (slots, providers, config overrides)', () => {
  installTableTestHooks();

  beforeEach(() => {
    resetTableConfiguration();
  });

  it('supports TableConfigurationProvider wrapping Table and per-table config overrides', () => {
    const table = makeTableDefinition({
      columns: [makeTableColumn({ attribute: 'name', label: 'Name' })],
      rows: [],
      emptyState: {
        title: 'Custom Empty',
        message: 'Zero items found.',
      },
    });

    render(
      <TableConfigurationProvider
        config={{
          darkMode: true,
          labels: { noSearchResults: 'No matching items from provider' },
        }}
      >
        <Table
          table={table}
          config={{
            classes: { root: 'custom-table-shell' },
          }}
        />
      </TableConfigurationProvider>,
    );

    expect(screen.getByText('Custom Empty')).toBeInTheDocument();
    const wrapper = document.querySelector('.custom-table-shell');
    expect(wrapper).not.toBeNull();
    expect(wrapper).toHaveAttribute('data-dark-mode', 'enabled');
  });

  it('renders named slots (beforeSearch, header, cell, filter)', () => {
    const table = makeTableDefinition({
      columns: [makeTableColumn({ attribute: 'name', label: 'Name' })],
      rows: [{ id: 1, name: 'Ada Lovelace' }],
      filterLayout: 'header',
      filters: [
        {
          key: 'role',
          label: 'Role',
          type: 'text',
          comparators: [{ key: 'equals', label: 'Equals' }],
        },
      ],
      state: {},
    });

    render(
      <Table
        table={table}
        slots={{
          beforeSearch: () => <div data-testid="slot-before-search">Toolbar Prefix</div>,
          header: ({ column }) => <span data-testid="slot-col-header">Col: {column.label}</span>,
          'cell(name)': ({ value }) => <strong data-testid="slot-cell">{String(value).toUpperCase()}</strong>,
          'filter(role)': () => <div data-testid="slot-filter">Role Custom Filter</div>,
        }}
      />,
    );

    expect(screen.getByTestId('slot-before-search')).toHaveTextContent('Toolbar Prefix');
    expect(screen.getByTestId('slot-col-header')).toHaveTextContent('Col: Name');
    expect(screen.getByTestId('slot-cell')).toHaveTextContent('ADA LOVELACE');

    fireEvent.click(screen.getByRole('button', { name: 'Toggle table filters' }));
    fireEvent.click(screen.getByRole('button', { name: 'Filter by Role' }));
    expect(screen.getByTestId('slot-filter')).toHaveTextContent('Role Custom Filter');
  });
});
