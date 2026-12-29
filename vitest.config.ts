import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { resolve } from 'node:path';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@inertiajs/react': resolve(__dirname, 'tests/stubs/inertia.ts')
    }
  },
  test: {
    environment: 'jsdom',
    globals: true,
    coverage: {
      thresholds: { statements: 87, branches: 75, functions: 76, lines: 87 },
    },
    setupFiles: ['tests/setup.ts'],
    include: ['tests/**/*.test.{ts,tsx}']
  }
});
