import { defineConfig, devices } from '@playwright/test';

const chromeLaunch =
  process.env.PLAYWRIGHT_USE_CHROME === '1'
    ? { channel: 'chrome' as const }
    : {};

export default defineConfig({
  testDir: './tests/e2e',
  timeout: 90_000,
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: 1,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: process.env.PLAYWRIGHT_BASE_URL || 'http://127.0.0.1:3000',
    trace: 'on-first-retry',
    locale: 'ar-YE',
    timezoneId: 'Asia/Aden',
    ...chromeLaunch,
  },
  projects: [
    {
      name: 'desktop-chromium',
      use: { ...devices['Desktop Chrome'], ...chromeLaunch },
    },
    {
      name: 'mobile-360',
      use: {
        ...devices['Pixel 5'],
        viewport: { width: 360, height: 800 },
        ...chromeLaunch,
      },
    },
  ],
});
