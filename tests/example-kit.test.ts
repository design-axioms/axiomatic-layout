// The guards of `pnpm example:kit` and of the consumer suite's directory.
// Every case here stops before the kit is made, so none packs or installs.
import { after, test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createExampleKit, pins } from "../scripts/example-kit.ts";

const repository = path.resolve(import.meta.dirname, "..");
// Made here, so removed here. Its name has spaces because a reader's may.
const area = fs.mkdtempSync(path.join(os.tmpdir(), "axiomatic kit guards "));
after(() => fs.rmSync(area, { recursive: true, force: true }));

/** Makes `files` beneath a new directory of the area. */
function make(name: string, files: Record<string, string>): string {
  const directory = path.join(area, name);
  for (const [file, content] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(directory, file)), { recursive: true });
    fs.writeFileSync(path.join(directory, file), content);
  }
  return directory;
}

/** Everything beneath `directory`: each path, and each file's content. */
function contents(directory: string): [string, string][] {
  return fs
    .readdirSync(directory, { recursive: true, withFileTypes: true })
    .map((entry): [string, string] => {
      const file = path.join(entry.parentPath, entry.name);
      return [
        path.relative(directory, file),
        entry.isFile() ? fs.readFileSync(file, "utf8") : "(directory)",
      ];
    })
    .sort(([a], [b]) => a.localeCompare(b));
}

const workspace = {
  "package.json": '{ "name": "someone-elses-workspace", "private": true }\n',
  "pnpm-workspace.yaml": "packages:\n  - apps/*\n",
  "pnpm-lock.yaml":
    "lockfileVersion: '9.0'\n\nsettings:\n  autoInstallPeers: true\n  excludeLinksFromLockfile: false\n\nimporters:\n\n  .: {}\n",
  "apps/empty/.keep": "",
};

test("a destination inside this repository is refused, however its path is spelled", () => {
  // `..kit` is a name, not a step out of the repository.
  const suffix = randomUUID();
  const name = `..kit-${suffix}`;
  const named = path.join(repository, name);
  const local = path.join(repository, ".local", `kit-${suffix}`);
  // The same directory reached through a link from outside.
  const link = path.join(area, "link to the repository");
  fs.symlinkSync(repository, link);

  for (const destination of [repository, named, local, path.join(link, name)])
    assert.throws(
      () => createExampleKit(destination),
      /outside this repository/,
      destination,
    );
  assert.equal(fs.existsSync(named), false);
  assert.equal(fs.existsSync(local), false);
});

test("a destination that already has something is refused, and what it has is left alone", () => {
  const owned = make("someone's notes", { "notes.txt": "mine\n" });
  const before = contents(owned);

  for (const destination of [owned, path.join(owned, "notes.txt")])
    assert.throws(
      () => createExampleKit(destination),
      /needs an empty directory/,
      destination,
    );
  assert.deepEqual(contents(owned), before);
});

test("a destination inside another pnpm workspace is refused before anything is written", () => {
  for (const [name, files] of Object.entries({
    "a workspace": workspace,
    // pnpm stops at a misspelled workspace file. The kit would be half made.
    "a misspelled workspace": { "pnpm-workspace.yml": "packages: []\n" },
  })) {
    const parent = make(name, files);
    const before = contents(parent);
    for (const destination of [
      path.join(parent, "apps", "native actions"),
      path.join(parent, "apps", "empty", "deeper", "kit"),
    ])
      assert.throws(
        () => createExampleKit(destination),
        /outside every pnpm workspace/,
        destination,
      );
    assert.deepEqual(contents(parent), before, name);
  }

  // pnpm also takes its workspace from the environment, wherever it runs.
  const outside = path.join(area, "outside any workspace");
  process.env.NPM_CONFIG_WORKSPACE_DIR = path.join(area, "a workspace");
  try {
    assert.throws(
      () => createExampleKit(outside),
      /outside every pnpm workspace/,
    );
  } finally {
    delete process.env.NPM_CONFIG_WORKSPACE_DIR;
  }
  assert.equal(fs.existsSync(outside), false);
});

test("`pnpm example:kit` refuses a destination with spaces inside another workspace, and names it whole", () => {
  const parent = make("a reader's workspace", workspace);
  const destination = path.join(parent, "apps", "native actions");
  const before = contents(parent);

  // As a reader runs it, from the repository.
  const { status, stderr } = spawnSync("pnpm", ["example:kit", destination], {
    cwd: repository,
    encoding: "utf8",
  });
  assert.equal(status, 1, stderr);
  assert.match(stderr, /outside every pnpm workspace/);
  assert.ok(stderr.includes(fs.realpathSync(parent) + "/apps/native actions"));
  assert.deepEqual(contents(parent), before);
});

const lockfile = (packages: string) =>
  `lockfileVersion: '9.0'\n\nimporters:\n\n  .: {}\n\npackages:\n\n${packages}\nsnapshots:\n\n  reviewed@1.0.0: {}\n`;
const reviewed = `  reviewed@1.0.0:\n    resolution: {integrity: sha512-reviewed}\n    engines: {node: '>=18'}\n`;

test("pins() returns every package a lockfile pins", () => {
  assert.deepEqual(
    [
      ...pins(
        lockfile(
          `${reviewed}\n  '@scope/tool@2.0.0':\n    resolution: {integrity: sha512-tool}\n\n  '@scope/packed@file:vendor/packed.tgz':\n    resolution: {integrity: sha512-packed, tarball: file:vendor/packed.tgz}\n    version: 0.0.0\n`,
        ),
      ),
    ],
    [
      ["reviewed@1.0.0", "{integrity: sha512-reviewed}"],
      ["@scope/tool@2.0.0", "{integrity: sha512-tool}"],
      [
        "@scope/packed@file:vendor/packed.tgz",
        "{integrity: sha512-packed, tarball: file:vendor/packed.tgz}",
      ],
    ],
  );

  // This repository's lockfile, counted another way: every key at two spaces
  // between `packages:` and `snapshots:`.
  const committed = fs.readFileSync(
    path.join(repository, "pnpm-lock.yaml"),
    "utf8",
  );
  const keys = committed
    .slice(
      committed.indexOf("\npackages:\n"),
      committed.indexOf("\nsnapshots:"),
    )
    .match(/^  \S.*$/gm)!;
  assert.ok(keys.length > 100);
  assert.equal(pins(committed).size, keys.length);
});

test("pins() refuses a lockfile it cannot read completely", () => {
  for (const [unreadable, problem] of [
    // A resolution over several lines: the entry that was once passed over.
    [
      lockfile(
        `${reviewed}\n  omitted@1.0.0:\n    resolution:\n      integrity: sha512-omitted\n`,
      ),
      /omitted@1\.0\.0/,
    ],
    [
      lockfile(`${reviewed}\n  bare@1.0.0:\n    engines: {node: '>=18'}\n`),
      /bare@1\.0\.0/,
    ],
    [lockfile(`${reviewed}\n  inline@1.0.0: {}\n`), /inline@1\.0\.0/],
    [
      lockfile(
        `${reviewed}\n   indented@1.0.0:\n    resolution: {integrity: sha512-x}\n`,
      ),
      /indented@1\.0\.0/,
    ],
    [lockfile(`${reviewed}\n${reviewed}`), /reviewed@1\.0\.0/],
    [lockfile(reviewed).replace("'9.0'", "'6.0'"), /version 9\.0/],
    [lockfile(reviewed).replace("packages:", "package:"), /with packages/],
  ] as const)
    assert.throws(() => pins(unreadable), problem, unreadable);
});

test("the consumer suite leaves a directory it was given, even one its setup refuses", () => {
  const owned = make("someone's consumer", { "keep.txt": "mine\n" });
  const before = contents(owned);
  const { AXIOMATIC_CONSUMER_KEEP: _, ...environment } = process.env;

  // The setup project alone: it refuses the directory before it makes a kit.
  const { status, stdout, stderr } = spawnSync(
    process.execPath,
    [
      path.join(repository, "tests/consumer/run.ts"),
      "--project=consumer",
      `--output=${path.join(area, "results")}`,
    ],
    {
      encoding: "utf8",
      env: { ...environment, AXIOMATIC_CONSUMER: owned },
    },
  );
  const output = stdout + stderr;
  assert.notEqual(status, 0, output);
  assert.match(output, /needs an empty directory/);
  assert.deepEqual(contents(owned), before);
});
