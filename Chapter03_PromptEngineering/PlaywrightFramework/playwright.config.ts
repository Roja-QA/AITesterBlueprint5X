import { defineConfig, devices } from '@playwright/test';

/**
 * Playwright Configuration for Wingify (VWO) Login Automation
 * VWO Login URL: https://app.vwo.com/#/login
 */
export default defineConfig({
  testDir: './src/tests',
  timeout: 120_000,
  expect: {
    timeout: 15_000,
  },
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 1,
  workers: 1,
  reporter: [
    ['list'],
    ['html', { outputFolder: 'playwright-report', open: 'never' }],
    ['junit', { outputFile: 'test-results/results.xml' }],
  ],

  use: {
    baseURL: 'https://app.vwo.com',
    headless: false,
    launchOptions: {
      slowMo: 800,          // 800ms delay between each action — easy to follow on screen
    },
    viewport: { width: 1280, height: 720 },
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
    trace: 'retain-on-failure',
    actionTimeout: 30_000,
    navigationTimeout: 60_000,
  },

  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
    {
      name: 'firefox',
      use: { ...devices['Desktop Firefox'] },
    },
  ],

  outputDir: 'test-results/',
});

