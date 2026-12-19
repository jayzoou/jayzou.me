import { defineConfig, devices } from '@playwright/test'

const apiPort = '18787'
const apiUrl = `http://127.0.0.1:${apiPort}`
const previewPort = Number(process.env.PLAYWRIGHT_PORT || 4173)
const previewUrl = `http://127.0.0.1:${previewPort}`

export default defineConfig({
  testDir: './tests/e2e',
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  workers: process.env.PLAYWRIGHT_WORKERS ? Number(process.env.PLAYWRIGHT_WORKERS) : 5,
  timeout: 30_000,
  expect: { timeout: 10_000 },
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: previewUrl,
    channel: process.env.PLAYWRIGHT_CHANNEL || undefined,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'desktop-chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile-chromium', use: { ...devices['Pixel 7'] } },
  ],
  webServer: [
    {
      command: 'node --import tsx server/tests/preview.mjs',
      url: `${apiUrl}/health`,
      env: {
        NODE_ENV: 'production', HOST: '127.0.0.1', PORT: apiPort,
        ALLOWED_ORIGINS: previewUrl, KNOWLEDGE_FILE: 'build/api/server/data/knowledge.json',
        PROFILE_FILE: 'build/api/server/data/profile.json',
      },
      reuseExistingServer: false,
      timeout: 30_000,
    },
    {
      command: `npm run preview -- --host 127.0.0.1 --port ${previewPort} --strictPort`,
      url: previewUrl,
      env: { AI_PROXY_TARGET: apiUrl },
      reuseExistingServer: false,
      timeout: 30_000,
    },
  ],
})
