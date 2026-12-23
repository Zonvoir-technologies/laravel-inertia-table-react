import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import TextColumn from '../src/components/Column/TextColumn';
import NumberColumn from '../src/components/Column/NumberColumn';
import DateColumn from '../src/components/Column/DateColumn';
import DateTimeColumn from '../src/components/Column/DateTimeColumn';
import BadgeColumn from '../src/components/Column/BadgeColumn';
import BooleanColumn from '../src/components/Column/BooleanColumn';
import { makeTableColumn as createColumn } from './tableTestUtils';
import { configureTable, resetTableConfiguration } from '../src/config/tableConfig';

describe('Column components', () => {
  beforeEach(() => {
    resetTableConfiguration();
  });

  it('TextColumn renders attribute text and falls back to defaultValue', () => {
    const column = createColumn({ attribute: 'profile.title', defaultValue: 'Member' });
    const { rerender } = render(<TextColumn column={column} row={{ id: 1, 'profile.title': 'Director' }} />);
    expect(screen.getByText('Director')).toBeInTheDocument();

    rerender(<TextColumn column={column} row={{ id: 2 }} />);
    expect(screen.getByText('Member')).toBeInTheDocument();
  });

  it('NumberColumn formats precision, separators, prefix, suffix, and placeholder', () => {
    const column = createColumn({
      attribute: 'amount',
      type: 'number',
      meta: {
        precision: 2,
        thousandsSeparator: ',',
        decimalSeparator: '.',
        prefix: '$',
        suffix: ' USD',
        placeholder: 'N/A',
      },
    });

    const { rerender } = render(<NumberColumn column={column} row={{ id: 1, amount: -12345.6 }} />);
    expect(screen.getByText('$-12,345.60 USD')).toBeInTheDocument();

    rerender(<NumberColumn column={column} row={{ id: 1, amount: null }} />);
    expect(screen.getByText('N/A')).toBeInTheDocument();

    rerender(<NumberColumn column={column} row={{ id: 1, amount: 'invalid' }} />);
    expect(screen.getByText('invalid')).toBeInTheDocument();
  });

  it('DateColumn and DateTimeColumn format dates and respect config defaults', () => {
    const dateCol = createColumn({ attribute: 'born_on', type: 'date', meta: { format: 'Y-m-d' } });
    const dtCol = createColumn({ attribute: 'created_at', type: 'datetime', meta: { format: 'Y-m-d H:i' } });

    render(
      <>
        <DateColumn column={dateCol} row={{ id: 1, born_on: '2025-06-05T14:30:00Z' }} />
        <DateTimeColumn column={dtCol} row={{ id: 1, created_at: '2025-06-05 14:30:00' }} />
      </>,
    );

    expect(screen.getByText('2025-06-05')).toBeInTheDocument();
    expect(screen.getByText('2025-06-05 14:30')).toBeInTheDocument();
  });

  it('BadgeColumn maps colors, icons, and variants from column meta', () => {
    configureTable({
      icons: {
        'heroicons:check': (props) => <svg data-testid="check-svg" {...props} />,
      },
    });
    const column = createColumn({
      attribute: 'status',
      type: 'badge',
      meta: {
        variant: 'solid',
        colors: { Active: 'green' },
        icons: { Active: 'heroicons:check' },
      },
    });

    render(<BadgeColumn column={column} row={{ id: 1, status: 'Active' }} />);
    const badge = screen.getByText('Active').closest('span');
    expect(badge).toHaveAttribute('data-variant', 'solid');
    expect(badge).toHaveAttribute('data-color', 'green');
    expect(badge?.querySelector('[data-icon="heroicons:check"]')).not.toBeNull();
  });

  it('BooleanColumn renders label mode and icon mode with darkMode support', () => {
    configureTable({ darkMode: true });
    const textCol = createColumn({
      attribute: 'enabled',
      type: 'boolean',
      meta: { trueLabel: 'Enabled', falseLabel: 'Disabled' },
    });
    const iconCol = createColumn({
      attribute: 'enabled',
      type: 'boolean',
      meta: { displayAs: 'icon', trueIcon: 'heroicons:check-circle', falseIcon: 'heroicons:x-circle' },
    });

    const { container } = render(
      <>
        <BooleanColumn column={textCol} row={{ id: 1, enabled: 'yes' }} />
        <BooleanColumn column={textCol} row={{ id: 2, enabled: 0 }} />
        <BooleanColumn column={iconCol} row={{ id: 3, enabled: true }} />
        <BooleanColumn column={iconCol} row={{ id: 4, enabled: false }} />
      </>,
    );

    expect(screen.getByText('Enabled')).toBeInTheDocument();
    expect(screen.getByText('Disabled')).toBeInTheDocument();
    expect(container.querySelector('.dark\\:bg-green-950')).not.toBeNull();
    expect(container.querySelector('.dark\\:bg-red-950')).not.toBeNull();
  });
});
