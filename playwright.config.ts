import { defineConfig } from '@playwright/test';

const port = 5199;

export default defineConfig({
  timeout: 15_000,
  testDir: 'tests/e2e',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  reporter: 'list',
  use: {
    baseURL: `http://localhost:${port}`,
    // 入っている Chrome を使う（GitHub の ubuntu-24.04 にも入っている）
    channel: 'chrome',
    actionTimeout: 5_000,
    viewport: { width: 1280, height: 720 },
    trace: 'retain-on-failure',
  },
  webServer: {
    command: `npx vite --port ${port} --strictPort`,
    url: `http://localhost:${port}`,
    reuseExistingServer: false,
  },
});
