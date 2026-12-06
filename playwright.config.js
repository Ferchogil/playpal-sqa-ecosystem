import { defineConfig } from '@playwright/test';

const isLocalWindows = process.platform === 'win32' && !process.env.CI;

export default defineConfig({
  testDir: './tests/e2e',
  timeout: 30_000,
  retries: process.env.CI ? 1 : 0,
  reporter: [
    ['list'],
    ['json', { outputFile: 'reports/playwright-report.json' }],
  ],
  use: {
    baseURL: process.env.BASE_URL || 'http://localhost:8080',
    headless: true,
    ...(isLocalWindows ? { channel: 'msedge' } : {}),
  },
});
