import { defineConfig } from 'vitest/config';
import path from 'path';

// Separate from vite.config.ts so the PWA/React plugins stay out of the tests and the build is unaffected.
export default defineConfig({
  resolve: { alias: { '@': path.resolve(__dirname, './src') } },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
});
