import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  // GitHub Pages では /mermaid-canvas/ の下に置かれるので、相対パスで参照する
  base: './',
  plugins: [react()],
  test: { include: ['src/**/*.test.ts', 'tests/**/*.test.ts'] },
});
