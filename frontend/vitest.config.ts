import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import path from 'path';

export default defineConfig({
  plugins: [react()],
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./tests/setup.ts', './tests/setup-vitest-compat.ts'],
    include: ['tests/**/*.{test,spec}.{ts,tsx}', 'src/**/*.test.{ts,tsx}'],
    pool: 'forks',
    maxWorkers: 1,
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html', 'lcov'],
      exclude: ['node_modules/', 'tests/', '**/*.config.*', '**/*.d.ts', 'src/main.tsx'],
      thresholds: {
        lines: 15,
        statements: 15,
        functions: 16,
        // Vitest 5 remaps V8 branches to the source and measures main at 45.97%.
        branches: 45.9,
      },
    },
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
});
