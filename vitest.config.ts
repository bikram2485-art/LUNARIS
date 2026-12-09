import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import path from 'path';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, '.'),
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./tests/setupTests.ts'],
    include: ['tests/ui/**/*.test.tsx', 'tests/api/**/*.test.ts'],
    coverage: {
      provider: 'v8',
      include: ['src/server/**/*.ts', 'src/utils/**/*.ts'],
      exclude: ['src/server/app.ts'],
      thresholds: {
        lines: 80,
      },
    },
  },
});
