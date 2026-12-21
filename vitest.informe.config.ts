import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: { include: ['informe/**/*.test.ts'], environment: 'node' },
});
