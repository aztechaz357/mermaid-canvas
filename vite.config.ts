import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  // GitHub Pages では /canvext-for-mermaid/ の下に置かれるので、相対パスで参照する
  base: './',
  plugins: [react()],
  // 同梱するライブラリの、ライセンスの文
  build: { license: { fileName: 'licenses.md' } },
  test: {
    include: ['src/**/*.test.ts', 'tests/**/*.test.ts'],
    // 乱数で多数の例を試すテストは、カバレッジを測ると 5 秒を超えることがある
    testTimeout: 30_000,
    coverage: {
      // 画面（ui）は、ブラウザと VS Code のテストで確かめる
      include: ['src/{domain,application,adapters}/**/*.ts'],
      reporter: ['text-summary', 'html', 'json-summary'],
    },
  },
});
