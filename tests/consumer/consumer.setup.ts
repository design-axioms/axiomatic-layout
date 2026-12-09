import { expect, test } from "@playwright/test";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { createExampleKit, pins } from "../../scripts/example-kit.ts";
import { consumer } from "./consumer.ts";

const fixture = path.join(import.meta.dirname, "fixture");

/** Runs a command in the consumer, as its owner would. */
function run(command: string, ...parameters: string[]) {
  execFileSync(command, parameters, {
    cwd: consumer,
    stdio: ["ignore", "inherit", "inherit"],
  });
}

test("the packed archive installs, typechecks and builds in an isolated consumer", async () => {
  test.setTimeout(300_000);

  // The same kit a reader makes with `pnpm example:kit`, then the commands
  // the kit tells them to run. Each build records the files it read.
  const kit = createExampleKit(consumer);
  run("pnpm", "install", "--frozen-lockfile");
  run("pnpm", "check");
  run("pnpm", "build", "--metafile=dist/meta.json");

  // The fixture pages join the consumer and use its tools.
  fs.cpSync(fixture, path.join(kit.directory, "qualification"), {
    recursive: true,
  });
  run("pnpm", "exec", "tsc", "-p", "qualification/tsconfig.json");
  run(
    "pnpm",
    "exec",
    "esbuild",
    "qualification/fixture.ts",
    "qualification/inline.ts",
    "qualification/layout.css",
    "qualification/shell-only.css",
    "qualification/inline-only.css",
    "--bundle",
    "--format=esm",
    "--target=es2024",
    "--outdir=qualification/dist",
    "--metafile=qualification/dist/meta.json",
  );
  run(
    "pnpm",
    "exec",
    "esbuild",
    "qualification/boundary.ts",
    "--bundle",
    "--format=esm",
    "--target=es2024",
    "--outdir=qualification/dist",
  );
  run(
    "pnpm",
    "exec",
    "esbuild",
    "qualification/boundary.ts",
    "--bundle",
    "--format=iife",
    "--target=es2024",
    "--outfile=qualification/dist/boundary-sync.js",
  );

  // What was installed is the archive: the same files, in the consumer's own
  // node_modules, identified in its lockfile by the archive's hash.
  const installed = fs.realpathSync(
    path.join(kit.directory, "node_modules/@design-axioms/layout"),
  );
  const fromConsumer = (file: string) =>
    path.relative(kit.directory, file).split(path.sep).join("/");
  expect(fromConsumer(installed)).toMatch(/^node_modules\/\.pnpm\//);
  const packed = execFileSync("tar", ["-tzf", kit.archive.file], {
    cwd: kit.directory,
    encoding: "utf8",
  })
    .trim()
    .split("\n")
    .map((entry) => entry.replace(/^package\//, ""));
  const files = fs
    .readdirSync(installed, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) =>
      path
        .relative(installed, path.join(entry.parentPath, entry.name))
        .split(path.sep)
        .join("/"),
    );
  expect(files.sort()).toEqual(packed.sort());

  // The example's licenses travel with its source, independently of the
  // dependency's licenses. Both copies match the repository's grant.
  for (const name of ["LICENSE-MIT", "LICENSE-APACHE"]) {
    const original = fs.readFileSync(
      path.resolve(import.meta.dirname, "../..", name),
      "utf8",
    );
    expect(fs.readFileSync(path.join(installed, name), "utf8")).toBe(original);
    expect(fs.readFileSync(path.join(kit.directory, name), "utf8")).toBe(
      original,
    );
  }
  for (const directory of [installed, kit.directory]) {
    const manifest = JSON.parse(
      fs.readFileSync(path.join(directory, "package.json"), "utf8"),
    );
    expect(manifest.license).toBe("(MIT OR Apache-2.0)");
  }
  const lockfile = fs.readFileSync(
    path.join(kit.directory, "pnpm-lock.yaml"),
    "utf8",
  );
  expect(lockfile).toContain(kit.archive.sha512);
  // The kit compared every package that lockfile pins with the repository's
  // reviewed one. Counted here another way, none was passed over.
  const pinned = lockfile
    .slice(lockfile.indexOf("\npackages:\n"), lockfile.indexOf("\nsnapshots:"))
    .match(/^  \S.*$/gm)!;
  expect(pins(lockfile).size).toBe(pinned.length);
  expect(pinned.length).toBeGreaterThan(1);

  // Both builds reached the package through its two exports, inside that
  // installed archive: the example from TypeScript, the fixture's stylesheet
  // from a CSS `@import`. Neither read anything else outside its own sources.
  const read = (metafile: string) =>
    Object.keys(
      JSON.parse(fs.readFileSync(path.join(kit.directory, metafile), "utf8"))
        .inputs,
    ).sort();
  const module = fromConsumer(path.join(installed, "dist/index.js"));
  const inlineModule = fromConsumer(path.join(installed, "dist/inline.js"));
  const stylesheet = fromConsumer(path.join(installed, "dist/style.css"));
  const shellStylesheet = fromConsumer(path.join(installed, "dist/shell.css"));
  const inlineStylesheet = fromConsumer(
    path.join(installed, "dist/inline.css"),
  );
  const indexSource = fs.readFileSync(
    path.join(installed, "dist/index.js"),
    "utf8",
  );
  const indexChunks = [
    ...new Set(
      Array.from(
        indexSource.matchAll(
          /(?:from|import)\s+["']\.\/(chunks\/[^"']+\.js)["']/g,
        ),
        (match) => fromConsumer(path.join(installed, "dist", match[1]!)),
      ),
    ),
  ];
  const inlineSource = fs.readFileSync(
    path.join(installed, "dist/inline.js"),
    "utf8",
  );
  const inlineChunks = [
    ...new Set(
      Array.from(
        inlineSource.matchAll(
          /(?:from|import)\s+["']\.\/(chunks\/[^"']+\.js)["']/g,
        ),
        (match) => fromConsumer(path.join(installed, "dist", match[1]!)),
      ),
    ),
  ];
  expect(indexChunks.length).toBeGreaterThanOrEqual(1);
  for (const chunk of indexChunks) {
    expect(
      fs.readFileSync(path.join(kit.directory, chunk), "utf8"),
    ).not.toMatch(/data-axm-more/);
  }
  expect(read("dist/meta.json")).toEqual(
    [module, ...indexChunks, stylesheet, "src/main.ts"].sort(),
  );
  expect(read("qualification/dist/meta.json")).toEqual(
    [
      ...new Set([
        module,
        inlineModule,
        ...indexChunks,
        ...inlineChunks,
        shellStylesheet,
        inlineStylesheet,
        stylesheet,
        "qualification/fixture.ts",
        "qualification/inline.ts",
        "qualification/layout.css",
        "qualification/shell-only.css",
        "qualification/inline-only.css",
      ]),
    ].sort(),
  );

  console.log(
    `${kit.directory}\n  ${kit.archive.file}: ${kit.archive.bytes} bytes, sha256 ${kit.archive.sha256}\n  ${pinned.length} packages pinned: the archive, and ${pinned.length - 1} as this repository's lockfile pins them`,
  );
});
