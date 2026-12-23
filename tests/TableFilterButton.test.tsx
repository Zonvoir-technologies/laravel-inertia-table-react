import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import TableFilterButton from '../src/components/TableFilterButton';

describe('TableFilterButton', () => {
  it('renders "Filters" when closed and "Hide filters" when open', () => {
    const { rerender } = render(<TableFilterButton open={false} />);
    expect(screen.getByRole('button', { name: 'Toggle table filters' })).toHaveTextContent('Filters');

    rerender(<TableFilterButton open={true} />);
    expect(screen.getByRole('button', { name: 'Toggle table filters' })).toHaveTextContent('Hide filters');
  });

  it('renders active count badge when activeCount > 0', () => {
    const { container } = render(<TableFilterButton open={false} activeCount={3} />);
    const badge = container.querySelector('.zt-badge');
    expect(badge).not.toBeNull();
    expect(badge).toHaveTextContent('3');
  });

  it('does not render badge when activeCount is 0 or undefined', () => {
    const { container } = render(<TableFilterButton open={false} activeCount={0} />);
    expect(container.querySelector('.zt-badge')).toBeNull();
  });

  it('calls onToggle on button click', () => {
    const onToggle = vi.fn();
    render(<TableFilterButton open={false} onToggle={onToggle} />);
    fireEvent.click(screen.getByRole('button'));
    expect(onToggle).toHaveBeenCalledTimes(1);
  });
});
