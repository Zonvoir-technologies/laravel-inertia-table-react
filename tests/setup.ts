import '@testing-library/jest-dom/vitest';
import React from 'react';
import { vi } from 'vitest';

vi.mock('@iconify/react', () => ({
  Icon: ({
    icon,
    className,
    ssr: _ssr,
    ...rest
  }: {
    icon?: string;
    className?: string;
    ssr?: boolean;
    [key: string]: string | boolean | undefined;
  }) => {
    void _ssr;
    return React.createElement('svg', {
      'data-icon': icon,
      className,
      ...rest,
    });
  },
}));

