import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  outputDir: "./reports/test-results",
  use: {
    baseURL: process.env.RUN_LIVE_E2E ? "http://localhost:5175" : "http://127.0.0.1:5174",
    ...devices["Desktop Chrome"],
  },
  webServer: {
    command: process.env.RUN_LIVE_E2E
      ? "pnpm dev --host localhost --port 5175 --bypass-lock"
      : "pnpm dev --host 127.0.0.1 --port 5174 --bypass-lock",
    env: process.env.RUN_LIVE_E2E ? { API_PROXY_TARGET: "http://localhost:18081" } : undefined,
    url: process.env.RUN_LIVE_E2E ? "http://localhost:5175" : "http://127.0.0.1:5174",
    reuseExistingServer: !process.env.CI,
    timeout: 30_000,
  },
});
