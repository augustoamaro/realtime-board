import { defineConfig, devices } from "@playwright/test";

const WEB_PORT = 3100;
const SYNC_PORT = 1234;
const here = import.meta.dirname;

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  reporter: process.env.CI ? "github" : "list",
  use: {
    baseURL: `http://localhost:${WEB_PORT}`,
    trace: "on-first-retry",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: [
    {
      command: "node ../sync/dist/index.js",
      cwd: here,
      env: { PORT: String(SYNC_PORT), LEVELDB_DIR: "leveldb-data" },
      port: SYNC_PORT,
      reuseExistingServer: !process.env.CI,
      timeout: 30_000,
    },
    {
      command: `npx next start -p ${WEB_PORT}`,
      cwd: here,
      url: `http://localhost:${WEB_PORT}`,
      reuseExistingServer: !process.env.CI,
      timeout: 60_000,
    },
  ],
});
