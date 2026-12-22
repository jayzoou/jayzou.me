import { defineConfig, devices } from '@playwright/test'

const baseURL = 'http://127.0.0.1:4186'
export default defineConfig({
  testDir: './tests',
  outputDir: '../build/learn-tests',
  forbidOnly: true,
  reporter: 'list',
  workers: 2,
  use: {
    baseURL, channel: process.env.PLAYWRIGHT_CHANNEL || undefined,
    trace: 'retain-on-failure', screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile', use: { ...devices['Pixel 7'] } },
  ],
  webServer: { command: 'npm run preview', url: baseURL, reuseExistingServer: false },
})
