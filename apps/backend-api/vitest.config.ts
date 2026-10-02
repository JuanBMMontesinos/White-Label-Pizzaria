import { defineConfig } from 'vitest/config';
import path from 'node:path';

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    testTimeout: 60000,
    hookTimeout: 60000,
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html', 'lcov'],
      include: [
        'src/modules/orders/**',
        'src/modules/payments/**',
        'src/modules/catalog/domain/**',
      ],
      exclude: [
        '**/*.d.ts',
        '**/*.schemas.ts',
        'src/modules/**/index.ts',
        'src/modules/**/types.ts',
        'src/modules/**/payment-types.ts',
        'src/modules/**/pizza.types.ts',
        'src/modules/**/repositories/**',
        'src/modules/**/gateways/**',
      ],
      thresholds: {
        lines: 85,
        functions: 85,
        branches: 75,
        statements: 85,
      },
    },
  },
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, './src'),
    },
  },
});
