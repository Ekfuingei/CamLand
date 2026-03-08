import { defineConfig, devices } from '@playwright/test';

const API_URL = process.env.API_URL ?? 'http://localhost:4000';
const PORTAL_URL = process.env.PORTAL_URL ?? 'http://localhost:5173';

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: 'html',
  use: {
    baseURL: API_URL,
    trace: 'on-first-retry',
  },
  projects: [
    { name: 'api', testDir: './e2e/api' },
    { name: 'portal', testDir: './e2e/portal', use: { ...devices['Desktop Chrome'], baseURL: PORTAL_URL } },
  ],
  webServer: process.env.CI
    ? undefined
    : [
        {
          command: 'pnpm --filter @camland/api dev',
          url: `${API_URL}/api/health`,
          reuseExistingServer: !process.env.CI,
          timeout: 120000,
        },
        {
          command: 'pnpm --filter @camland/citizen-portal dev',
          url: PORTAL_URL,
          reuseExistingServer: !process.env.CI,
          timeout: 120000,
        },
      ],
});
