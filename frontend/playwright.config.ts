import { defineConfig, devices } from '@playwright/test'

export default defineConfig({
  testDir: './e2e',
  use: { baseURL: 'http://127.0.0.1:5174', ...devices['Desktop Chrome'] },
  webServer: { command: 'pnpm dev --host 127.0.0.1 --port 5174 --bypass-lock', url: 'http://127.0.0.1:5174', reuseExistingServer: !process.env.CI, timeout: 30_000 },
})
