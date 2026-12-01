import { defineConfig } from 'vitest/config';
import { fileURLToPath } from 'node:url';

const src = f => fileURLToPath(new URL(`./src/${f}`, import.meta.url));

export default defineConfig({
  esbuild: { jsx: 'automatic' },
  // Let examples import the package by name, resolved to the source.
  resolve: {
    alias: [
      { find: /^@oblique-code\/form-guard\/react$/, replacement: src('react.js') },
      { find: /^@oblique-code\/form-guard\/vue$/,   replacement: src('vue.js') },
      { find: /^@oblique-code\/form-guard$/,        replacement: src('index.js') },
    ],
  },
  test: {
    environment: 'jsdom',
    include: ['tests/**/*.test.{js,jsx}'],
    restoreMocks: true,
    coverage: {
      provider: 'v8',
      include: ['src/**/*.js'],
      reporter: ['text', 'html'],
    },
  },
});
