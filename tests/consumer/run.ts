/**
 * Runs the consumer suite in a directory for its isolated consumer:
 *
 *     pnpm test:consumer [Playwright arguments]
 *
 * This process makes that directory, and removes only the one it made, once
 * the suite has passed in it. A directory whose suite failed is kept, and
 * named, as the evidence of what went wrong. So is every directory when
 * AXIOMATIC_CONSUMER_KEEP is set.
 *
 * A directory the caller names in AXIOMATIC_CONSUMER is the caller's: the
 * suite uses it and nothing here removes it, whatever the result. The setup
 * project refuses one that already has content.
 */
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

// The name has spaces because a reader's own path may.
const made = process.env.AXIOMATIC_CONSUMER
  ? undefined
  : fs.mkdtempSync(path.join(os.tmpdir(), "axiomatic layout consumer "));

const { status } = spawnSync(
  process.execPath,
  [
    fileURLToPath(import.meta.resolve("@playwright/test/cli")),
    "test",
    "-c",
    path.join(import.meta.dirname, "playwright.config.ts"),
    ...process.argv.slice(2),
  ],
  {
    stdio: "inherit",
    env: { ...process.env, ...(made && { AXIOMATIC_CONSUMER: made }) },
  },
);

if (made && status === 0 && !process.env.AXIOMATIC_CONSUMER_KEEP)
  fs.rmSync(made, { recursive: true, force: true });
else if (made) console.log(`\nKept the consumer: ${made}`);
process.exit(status ?? 1);
