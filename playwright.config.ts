import { defineConfig } from "@playwright/test";
const port = Number(process.env.TEST_PORT ?? 3207);
export default defineConfig({
  testDir: "tests/browser",
  testMatch:
    process.env.TEAMTREE_INTEGRATION === "1"
      ? "database.spec.ts"
      : "flows.spec.ts",
  workers: 1,
  timeout: 45000,
  use: {
    baseURL: "http://127.0.0.1:" + port,
    channel: process.env.PLAYWRIGHT_CHANNEL || undefined,
  },
  webServer: {
    command: "npm run start -- -H 127.0.0.1 -p " + port,
    url: "http://127.0.0.1:" + port,
    reuseExistingServer: false,
    timeout: 90000,
  },
});
