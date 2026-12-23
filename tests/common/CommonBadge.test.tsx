import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import CommonBadge from '../../src/components/Common/CommonBadge';
import { resetTableConfiguration, configureTable } from '../../src/config/tableConfig';

describe('CommonBadge', () => {
  beforeEach(() => {
    resetTableConfiguration();
  });

  it('renders default outline badge with text and normalized attributes', () => {
    render(<CommonBadge>Active</CommonBadge>);
    const badge = screen.getByText('Active').closest('span');
    expect(badge).not.toBeNull();
    expect(badge).toHaveAttribute('data-variant', 'outline');
    expect(badge).toHaveAttribute('data-color', 'primary');
    expect(badge?.className).toContain('bg-[var(--zt-primary-50');
  });

  it('supports color aliases, variants, sizes, rounded pill, and icon', () => {
    configureTable({
      icons: {
        'heroicons:star': (props) => <svg data-testid="star-svg" {...props} />,
      },
    });
    render(
      <CommonBadge variant="solid" color="destructive" size="sm" round icon="heroicons:star">
        Banned
      </CommonBadge>,
    );
    const badge = screen.getByText('Banned').closest('span');
    expect(badge).toHaveAttribute('data-variant', 'solid');
    expect(badge).toHaveAttribute('data-color', 'red');
    expect(badge?.className).toContain('rounded-full');
    expect(badge?.className).toContain('bg-red-500');
    expect(badge?.querySelector('[data-icon="heroicons:star"]')).not.toBeNull();
  });

  it('falls back invalid variant to outline and renders primary & dynamic colors with darkMode', () => {
    configureTable({ darkMode: true });

    const { rerender } = render(
      <CommonBadge variant="unknown" color="primary" size="xs">
        Primary
      </CommonBadge>,
    );
    let badge = screen.getByText('Primary').closest('span');
    expect(badge).toHaveAttribute('data-variant', 'outline');
    expect(badge).toHaveAttribute('data-color', 'primary');
    expect(badge?.className).toContain('dark:border-[var(--zt-primary,#f8fafc)]');

    rerender(
      <CommonBadge variant="ghost" color="indigo">
        Custom
      </CommonBadge>,
    );
    badge = screen.getByText('Custom').closest('span');
    expect(badge).toHaveAttribute('data-variant', 'ghost');
    expect(badge?.className).toContain('bg-transparent');
  });
});
