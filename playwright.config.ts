import { defineConfig } from "@playwright/test";

// Browser tests for the sizing study. Each test gets its own context, so one
// page's focus never depends on another page being in front of it.
export default defineConfig({
  testDir: "tests/browser/sizing",
  testMatch: "*.spec.ts",
  globalSetup: "./tests/browser/sizing/build-study.ts",
  outputDir: ".local/playwright",
  forbidOnly: Boolean(process.env.CI),
  fullyParallel: true,
  reporter: "list",
  expect: { toPass: { timeout: 5_000 } },
  use: {
    // Wide enough that the page can offer its rows the full 100ch.
    viewport: { width: 1500, height: 1000 },
  },
  projects: [
    { name: "chromium", use: { browserName: "chromium" } },
    { name: "firefox", use: { browserName: "firefox" } },
    { name: "webkit", use: { browserName: "webkit" } },
  ],
});
