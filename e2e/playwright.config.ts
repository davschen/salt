import { defineConfig, devices } from '@playwright/test';

/**
 * Visual tests run against the web export (npm run test:e2e builds it). Every test runs in light
 * and dark. Set CHROME_PATH to use an installed Chrome instead of Playwright's Chromium.
 */
const launch = process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {};

export default defineConfig({
  testDir: '.',
  outputDir: './results',
  timeout: 60_000,
  use: {
    ...devices['iPhone 13'],
    browserName: 'chromium',
    baseURL: 'http://localhost:4321',
    launchOptions: launch,
  },
  projects: [
    { name: 'light', use: { colorScheme: 'light' } },
    { name: 'dark', use: { colorScheme: 'dark' } },
  ],
  webServer: { command: 'node serve.mjs', port: 4321, reuseExistingServer: true },
});
