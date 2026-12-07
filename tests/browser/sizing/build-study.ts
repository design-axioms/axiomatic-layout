import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const fresh = new URL(
  "../../../.local/sizing-study/index.html",
  import.meta.url,
);
const freshShowcase = new URL(
  "../../../.local/showcase-study/index.html",
  import.meta.url,
);

/**
 * The copy of the study under test. By default it is built fresh from this
 * checkout. `SIZING_STUDY` names another copy instead, such as a preview's
 * `/studies/sizing/` address, and that copy is tested as it stands.
 */
export const studyAddress = process.env.SIZING_STUDY ?? fresh.href;
export const showcaseAddress = process.env.SHOWCASE_STUDY ?? freshShowcase.href;

/** Builds the fresh study and showcase copies with the commands `pnpm docs:build` uses. */
export default function buildStudy(): void {
  if (studyAddress === fresh.href) {
    const build = new URL(
      "../../../experiments/08-allocation-disclosure/build.ts",
      import.meta.url,
    );
    execFileSync(
      process.execPath,
      [fileURLToPath(build), fileURLToPath(fresh)],
      {
        stdio: "inherit",
      },
    );
  }
  if (showcaseAddress === freshShowcase.href) {
    const buildShowcase = new URL(
      "../../../experiments/09-architecture-showcase/build.ts",
      import.meta.url,
    );
    execFileSync(
      process.execPath,
      [fileURLToPath(buildShowcase), fileURLToPath(freshShowcase)],
      { stdio: "inherit" },
    );
  }
}
