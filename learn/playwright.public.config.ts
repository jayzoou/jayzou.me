import { defineConfig } from '@playwright/test'
import base from './playwright.config'

const baseURL = 'http://127.0.0.1:4187'
export default defineConfig({
  ...base,
  testDir: './public-tests',
  outputDir: '../build/learn-public-tests',
  use: { ...base.use, baseURL },
  webServer: { command: 'npm run preview:public', url: baseURL, reuseExistingServer: false },
})
