import { defineConfig } from "@playwright/test";

// Qualifies `@design-axioms/layout` as an independent application receives
// it. The setup project makes `examples/native-actions` into an isolated
// consumer: the packed archive, installed from a frozen lockfile into a
// directory outside this repository. The browser projects then use only what
// that consumer built.
//
// `pnpm test:consumer` (`run.ts`) makes that directory, names it in
// AXIOMATIC_CONSUMER, and is the only thing that ever removes it.
if (!process.env.AXIOMATIC_CONSUMER)
  throw new Error(
    "Run this suite with `pnpm test:consumer`, which makes its consumer's directory.",
  );

export default defineConfig({
  testDir: ".",
  outputDir: "../../.local/consumer-tests",
  forbidOnly: Boolean(process.env.CI),
  reporter: "list",
  projects: [
    { name: "consumer", testMatch: "consumer.setup.ts" },
    ...(["chromium", "firefox", "webkit"] as const).map((browserName) => ({
      name: browserName,
      testMatch: "*.spec.ts",
      use: { browserName },
      dependencies: ["consumer"],
    })),
  ],
});
