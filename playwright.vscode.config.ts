import { defineConfig } from '@playwright/test';

// 実際の VS Code を起動し、拡張機能を操作する
export default defineConfig({
  testDir: 'tests/vscode',
  testMatch: process.env.npm_lifecycle_event === 'images' ? '*.capture.ts' : '*.spec.ts',
  outputDir: 'test-results/vscode',
  globalSetup: './tests/vscode/get-vscode.ts',
  timeout: 60_000,
  expect: { timeout: 10_000 },
  // VS Code は重いので、同時に開く数を抑える
  fullyParallel: true,
  workers: process.env.CI ? 2 : 4,
  forbidOnly: Boolean(process.env.CI),
  reporter: 'list',
  use: { actionTimeout: 10_000 },
});
