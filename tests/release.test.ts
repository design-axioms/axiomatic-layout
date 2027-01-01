// What the release checks decide. The plan tests run the pinned
// release-plan's real `prepare` in a disposable copy of this checkout's
// release configuration, with a Git history and tag of its own. None of
// these packs, runs npm or reads the registry: `layout-package.test.ts`
// makes the real candidate, and rehearses its publication.
import { test, type TestContext } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  availability,
  createCandidate,
  planned,
  prepare,
  publication,
  release,
  served,
  tagging,
  type Candidate,
  type Manifest,
  type Packument,
  type Plan,
} from "../scripts/release.ts";

const repository = path.resolve(import.meta.dirname, "..");
const manifestFile = "packages/layout/package.json";
const exampleFile = "examples/native-actions/package.json";
const manifest: Manifest & {
  readonly "release-plan"?: {
    readonly semverIncrementTag?: string;
    readonly publishTag?: string;
  };
} = JSON.parse(fs.readFileSync(path.join(repository, manifestFile), "utf8"));
const version = manifest.version!;
const currentTag = manifest.publishConfig!.tag as "alpha" | "beta";
const nextTag = (manifest["release-plan"]?.publishTag ?? currentTag) as
  "alpha" | "beta";
/** The next prerelease after `version` on `targetTag`. */
const following = (v: string, targetTag: "alpha" | "beta" = nextTag) => {
  const match = /^(\d+\.\d+\.\d+)-(alpha|beta)\.(\d+)$/.exec(v);
  assert.ok(match, `unexpected version ${v}`);
  const [, base, channel, count] = match;
  return channel === targetTag
    ? `${base}-${targetTag}.${Number(count) + 1}`
    : `${base}-${targetTag}.0`;
};

// Git reads these before it looks at a directory. Under a Git hook they name
// this repository, and a fixture's commits and tags are the fixture's own.
for (const name of Object.keys(process.env))
  if (name.startsWith("GIT_")) delete process.env[name];

function git(root: string, ...command: string[]): string {
  return execFileSync(
    "git",
    [
      ...["user.name=Fixture", "user.email=fixture@example.invalid"],
      ...["commit.gpgsign=false", "tag.gpgsign=false", "core.hooksPath="],
    ]
      .flatMap((setting) => ["-c", setting])
      .concat(command),
    { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] },
  ).trim();
}

/**
 * A disposable checkout: the files of this repository that a release reads
 * and writes, changed by `edit`, then committed and tagged as the version
 * they declare. The repository and its tag are the fixture's.
 */
function checkout(t: TestContext, edit?: (root: string) => void): string {
  // The name has spaces because a reader's own path may.
  const root = fs.realpathSync(
    fs.mkdtempSync(path.join(os.tmpdir(), "axiomatic layout release ")),
  );
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  for (const file of [
    "package.json",
    "pnpm-workspace.yaml",
    "CHANGELOG.md",
    manifestFile,
    exampleFile,
  ]) {
    fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
    fs.copyFileSync(path.join(repository, file), path.join(root, file));
  }
  edit?.(root);
  git(root, "init", "--quiet", "--initial-branch=main");
  assert.equal(git(root, "rev-parse", "--show-toplevel"), root);
  released(root, version);
  return root;
}

/** Commits the checkout and tags it, as a publication of `version` does. */
function released(root: string, version: string): void {
  git(root, "add", "--all");
  git(root, "commit", "--quiet", "--message", `Release ${version}`);
  git(root, "tag", `v${version}`);
}

const text = (root: string, file: string) =>
  fs.readFileSync(path.join(root, file), "utf8");
const edit = (
  root: string,
  file: string,
  change: (json: Record<string, any>) => void,
) => {
  const json = JSON.parse(text(root, file));
  change(json);
  fs.writeFileSync(path.join(root, file), `${JSON.stringify(json, null, 2)}\n`);
};

/** A summary of changes as release-plan gathers one from labeled pulls. */
const changes = (heading: string, packages = "`@design-axioms/layout`") => `
## Release (2026-12-03)

#### ${heading}
* ${packages}
  * [#15](https://github.com/design-axioms/axiomatic-layout/pull/15) A change ([@contributor](https://github.com/contributor))

#### Committers: 1
- A Contributor ([@contributor](https://github.com/contributor))
`;
const enhancement = changes(":rocket: Enhancement");

// ---- Preparing a release, with the real release-plan ----------------------

test("whatever a change's label decides, release-plan prepares the next prerelease and the example follows it", (t) => {
  const next = following(version);
  for (const [heading, impact] of [
    [":boom: Breaking Change", "major"],
    [":rocket: Enhancement", "minor"],
    [":bug: Bug Fix", "patch"],
  ] as const) {
    const root = checkout(t);
    const before = (file: string) => text(repository, file);
    const prepared = prepare(root, changes(heading));
    assert.ok(!("reason" in prepared), heading);
    assert.deepEqual(
      { ...prepared, description: undefined },
      {
        name: "@design-axioms/layout",
        version: next,
        tag: nextTag,
        previous: version,
        description: undefined,
      },
    );
    assert.match(
      prepared.description,
      new RegExp(`^\\* @design-axioms/layout ${next} \\(${impact}\\)$`, "m"),
    );

    // What the release pull request then carries, and the publication reads.
    assert.deepEqual(release(root), prepared);
    const plan = JSON.parse(text(root, ".release-plan.json"));
    assert.deepEqual(Object.keys(plan.solution), ["@design-axioms/layout"]);
    assert.partialDeepStrictEqual(plan.solution["@design-axioms/layout"], {
      impact,
      newVersion: next,
      tagName: nextTag,
      pkgJSONPath: `./${manifestFile}`,
    });
    // Only the version (and publishConfig.tag when crossing channels) moved, in the layout the formatter keeps.
    const expectedManifest = before(manifestFile)
      .replace(`"${version}"`, `"${next}"`)
      .replace(`"tag": "${currentTag}"`, `"tag": "${nextTag}"`);
    assert.equal(text(root, manifestFile), expectedManifest);
    assert.equal(
      text(root, exampleFile),
      before(exampleFile).replace(
        `design-axioms-layout-${version}.tgz`,
        `design-axioms-layout-${next}.tgz`,
      ),
    );
    assert.notEqual(text(root, exampleFile), before(exampleFile));
    // The heading release-plan requires, the new entry, then the earlier ones.
    const [heading1, ...earlier] = before("CHANGELOG.md").split("\n");
    assert.match(heading1!, /^# Changelog$/);
    assert.equal(
      text(root, "CHANGELOG.md"),
      `${heading1}\n\n${prepared.description}${earlier.join("\n")}`,
    );
  }
});

test("a release is planned only once the release before it is tagged, and then follows it", (t) => {
  const root = checkout(t);
  const [next, afterNext] = [following(version), following(following(version))];
  assert.partialDeepStrictEqual(prepare(root, enhancement), { version: next });

  // The release pull request is merged, and its publication has not tagged.
  git(root, "add", "--all");
  git(root, "commit", "--quiet", "--message", `Prepare Release v${next}`);
  const waiting = prepare(root, enhancement);
  assert.ok("reason" in waiting);
  assert.match(
    waiting.reason,
    new RegExp(`declares ${next} and the last tag here is v${version}`),
  );
  assert.equal(git(root, "status", "--porcelain"), "");

  git(root, "tag", `v${next}`);
  assert.partialDeepStrictEqual(prepare(root, enhancement), {
    version: afterNext,
    previous: next,
  });
  assert.match(
    text(root, exampleFile),
    new RegExp(`design-axioms-layout-${afterNext}\\.tgz`),
  );
});

test("changes that leave the package alone release nothing, and unlabeled ones are release-plan's to refuse", (t) => {
  const root = checkout(t);
  const elsewhere = prepare(
    root,
    `
## Release (2026-12-03)

#### :memo: Documentation
* [#16](https://github.com/design-axioms/axiomatic-layout/pull/16) Guide wording ([@contributor](https://github.com/contributor))
`,
  );
  assert.ok("reason" in elsewhere);
  assert.match(elsewhere.reason, /there is nothing to release/);
  assert.equal(text(root, manifestFile), text(repository, manifestFile));
  assert.equal(text(root, exampleFile), text(repository, exampleFile));
  assert.throws(() => release(root), /releases nothing/);

  assert.throws(
    () => prepare(checkout(t), changes(":present: Additional updates")),
    /release-plan prepare failed:[^]*Unlabeled Changes/,
  );
});

test("a checkout that would release anything else is refused once release-plan has planned it", (t) => {
  for (const [configure, problem, summary] of [
    // Another publishable package in the workspace, changed or not.
    [
      (root: string) => {
        fs.appendFileSync(
          path.join(root, "pnpm-workspace.yaml"),
          "  - packages/other\n",
        );
        fs.mkdirSync(path.join(root, "packages/other"));
        fs.writeFileSync(
          path.join(root, "packages/other/package.json"),
          JSON.stringify({ name: "other", version: "1.0.0" }),
        );
      },
      /it plans @design-axioms\/layout, other, and this releases only @design-axioms\/layout/,
      changes(":bug: Bug Fix", "`@design-axioms/layout`, `other`"),
    ],
    // Without the prerelease policy, release-plan plans a stable 0.1.0 for latest.
    [
      (root: string) =>
        edit(root, manifestFile, (json) => delete json["release-plan"]),
      /is not an alpha or beta version/,
    ],
    [
      (root: string) =>
        edit(
          root,
          manifestFile,
          (json) => (json["release-plan"].semverIncrementTag = "rc"),
        ),
      /is not an alpha or beta version/,
    ],
    [
      (root: string) =>
        edit(
          root,
          manifestFile,
          (json) => (json["release-plan"].publishTag = "latest"),
        ),
      new RegExp(`would publish under the dist-tag latest, not ${nextTag}`),
    ],
    // The manifest's own channel still has to agree with the plan's.
    [
      (root: string) =>
        edit(root, manifestFile, (json) => (json.publishConfig.tag = "next")),
      /publishConfig\.tag is next/,
    ],
    // The example no longer installs a packed archive: nothing to follow.
    [
      (root: string) =>
        edit(
          root,
          exampleFile,
          (json) => (json.dependencies["@design-axioms/layout"] = "alpha"),
        ),
      /depends on @design-axioms\/layout as alpha, not as a packed archive/,
    ],
  ] as const)
    assert.throws(
      () => prepare(checkout(t, configure), summary ?? enhancement),
      problem,
      String(configure),
    );
});

// ---- The plan, wherever it came from ---------------------------------------

test("a plan is published only when it is this package's next prerelease, from its own manifest, under its matching dist-tag", () => {
  const next = following(version);
  const entry = {
    impact: "minor",
    oldVersion: version,
    newVersion: next,
    tagName: nextTag,
    pkgJSONPath: `./${manifestFile}`,
  };
  const prepared = {
    ...manifest,
    version: next,
    publishConfig: { ...manifest.publishConfig, tag: nextTag },
  };
  const plan = (change: object, others: object = {}): Plan => ({
    solution: { "@design-axioms/layout": { ...entry, ...change }, ...others },
    description: "The changes.",
  });
  assert.deepEqual(planned(plan({}), prepared), {
    name: "@design-axioms/layout",
    version: next,
    tag: nextTag,
    previous: version,
    description: "The changes.",
  });
  // Nothing changed the package: not a release, and not an error.
  assert.equal(planned(plan({ impact: undefined }), manifest), undefined);

  for (const [refused, problem, against] of [
    [{}, /it plans no package/],
    [{ solution: {} }, /it plans no package/],
    [{ solution: { layout: entry } }, /it plans layout/],
    [plan({}, { other: { oldVersion: "1.0.0" } }), /it plans .+, other/],
    [plan({ impact: "prerelease" }), /its impact is prerelease/],
    [
      plan({ pkgJSONPath: "./package.json" }),
      /would publish \.\/package\.json, not \.\/packages\/layout\/package\.json/,
    ],
    [
      plan({ pkgJSONPath: manifestFile }),
      /not \.\/packages\/layout\/package\.json/,
    ],
    [plan({ newVersion: "0.1.0" }), /0\.1\.0 is not an alpha or beta version/],
    [plan({ newVersion: "0.2.0-rc.0" }), /is not an alpha or beta version/],
    [
      plan({ newVersion: undefined }),
      /undefined is not an alpha or beta version/,
    ],
    // A version is published once, and the next one is later.
    [plan({ newVersion: version }), /does not follow the prerelease version/],
    [
      plan({ oldVersion: following(next) }),
      /does not follow the prerelease version/,
    ],
    [
      plan({ oldVersion: "0.1.0" }),
      /does not follow the prerelease version 0\.1\.0/,
    ],
    [
      plan({ tagName: "latest" }),
      new RegExp(`under the dist-tag latest, not ${nextTag}`),
    ],
    [
      plan({ tagName: undefined }),
      new RegExp(`under the dist-tag undefined, not ${nextTag}`),
    ],
    // The manifest the plan would publish says something else.
    [
      plan({}),
      new RegExp(`it plans ${next}, and .+ declares ${version}`),
      manifest,
    ],
    [plan({}), /it is private/, { ...prepared, private: true }],
    [
      plan({}),
      /publishConfig\.tag is latest/,
      { ...prepared, publishConfig: { access: "public", tag: "latest" } },
    ],
  ] as const)
    assert.throws(
      () => planned(refused, against ?? prepared),
      problem,
      JSON.stringify(refused),
    );
});

test("the plan this checkout carries, once it has one, is the release its manifest declares", (t) => {
  if (!fs.existsSync(path.join(repository, ".release-plan.json")))
    return t.skip("No release pull request has been merged yet.");
  assert.equal(release(repository).version, version);
});

test("this checkout's package is a prerelease with an explicit matching tag", () => {
  const { name, version, tag } = publication(manifest);
  assert.equal(name, "@design-axioms/layout");
  assert.equal(version, manifest.version);
  assert.equal(tag, manifest.publishConfig?.tag);

  assert.ok(tag === "alpha" || tag === "beta");
});

test("a manifest that would publish wrongly is refused, and the refusal says why", () => {
  const { publishConfig, ...unconfigured } = manifest;
  const { version: _, ...unversioned } = manifest;
  for (const [unpublishable, problem] of [
    [{ ...manifest, private: true }, /it is private/],
    [{ ...manifest, name: "layout" }, /this releases @design-axioms\/layout/],
    // A prerelease that a bare install would take.
    [
      { ...manifest, publishConfig: { ...publishConfig, tag: "latest" } },
      new RegExp(
        `belongs to the dist-tag ${currentTag}, and publishConfig\\.tag is latest`,
      ),
    ],
    // This release route cannot select a stable or another prerelease channel.
    [{ ...manifest, version: "1.0.0" }, /requires an alpha or beta version/],
    [
      {
        ...manifest,
        version: "1.0.0",
        publishConfig: { access: "public", tag: "latest" },
      },
      /requires an alpha or beta version/,
    ],
    [
      {
        ...manifest,
        version: "0.1.0-rc.0",
        publishConfig: { access: "public", tag: "rc" },
      },
      /requires an alpha or beta version/,
    ],
    [
      {
        ...manifest,
        version: "0.1.0-beta.0",
        publishConfig: { access: "public", tag: "alpha" },
      },
      /belongs to the dist-tag beta, and publishConfig\.tag is alpha/,
    ],
    [unconfigured, /publishConfig\.tag is undefined/],
    // A scoped package is restricted unless it says otherwise.
    [
      { ...manifest, publishConfig: { tag: currentTag } },
      /publishConfig\.access is undefined, not public/,
    ],
    [
      {
        ...manifest,
        publishConfig: { ...publishConfig, access: "restricted" },
      },
      /publishConfig\.access is restricted, not public/,
    ],
    // npm compares this with the repository of the workflow that publishes.
    [
      {
        ...manifest,
        repository: "github:design-axioms/axiomatic-layout",
      },
      /its repository is not/,
    ],
    [{ ...manifest, repository: undefined }, /its repository is not/],
    [
      { ...manifest, version: "0.1.0-alpha" },
      /requires an alpha or beta version/,
    ],
    [
      { ...manifest, version: "0.1.0-alpha.0+build" },
      /requires an alpha or beta version/,
    ],
    [
      { ...manifest, version: "0.1.0-alpha.01" },
      /requires an alpha or beta version/,
    ],
    [unversioned, /requires an alpha or beta version/],
  ] as const)
    assert.throws(
      () => publication(unpublishable),
      problem,
      JSON.stringify(unpublishable),
    );
});

// ---- The candidate, the tag and the registry ------------------------------

test("a candidate's directory that already has something is refused, and what it has is left alone", (t) => {
  // Made here, so removed here. Its name has spaces because a reader's may.
  const owned = fs.mkdtempSync(path.join(os.tmpdir(), "someone's archives "));
  t.after(() => fs.rmSync(owned, { recursive: true, force: true }));
  const earlier = path.join(owned, "design-axioms-layout-0.0.1.tgz");
  fs.writeFileSync(earlier, "mine\n");

  for (const destination of [owned, earlier])
    assert.throws(
      () => createCandidate(destination),
      /needs an empty directory/,
      destination,
    );
  assert.deepEqual(fs.readdirSync(owned), [path.basename(earlier)]);
  assert.equal(fs.readFileSync(earlier, "utf8"), "mine\n");
});

test("a release's tag, once it exists, has to name the commit being published", (t) => {
  const root = checkout(t);
  const origin = `${root} origin`;
  t.after(() => fs.rmSync(origin, { recursive: true, force: true }));
  git(root, "clone", "--quiet", "--bare", root, origin);
  git(root, "remote", "add", "origin", origin);
  const next = following(version);

  // Before the publication, and on a run that finishes an interrupted one.
  assert.match(tagging(root, next), new RegExp(`no tag v${next} yet`));
  assert.match(tagging(root, version), /already names this commit/);
  // A maintainer's annotated tag names its commit too.
  git(root, "tag", "--annotate", "--message", "Release", `v${next}`);
  git(root, "push", "--quiet", "origin", `v${next}`);
  assert.match(tagging(root, next), /already names this commit/);

  // `main` has moved on since the release, as on a manual run made later.
  const tagged = git(root, "rev-parse", "HEAD");
  git(root, "commit", "--quiet", "--allow-empty", "--message", "Later");
  assert.throws(
    () => tagging(root, next),
    new RegExp(`v${next} names ${tagged}, and this checkout is [0-9a-f]{40}`),
  );
  assert.throws(() => tagging(root, version), /re-run that commit's Publish/);
});

const candidate: Candidate = {
  name: "@design-axioms/layout",
  version: "0.2.0-alpha.1",
  tag: "alpha",
  archive: "design-axioms-layout-0.2.0-alpha.1.tgz",
  bytes: 1,
  sha256: "candidate",
  shasum: "candidate",
  integrity: "sha512-candidate",
  files: ["package.json"],
};
const earlier = { dist: { integrity: "sha512-earlier" } };
/** The registry before the candidate's publication, with two earlier ones. */
const before: Packument = {
  "dist-tags": { alpha: "0.2.0-alpha.0", latest: "0.1.0-alpha.0" },
  versions: { "0.1.0-alpha.0": earlier, "0.2.0-alpha.0": earlier },
};
const published = (
  version: Packument["versions"][string],
  tags: Packument["dist-tags"] = {
    ...before["dist-tags"],
    alpha: "0.2.0-alpha.1",
  },
): Packument => ({
  "dist-tags": tags,
  versions: { ...before.versions, "0.2.0-alpha.1": version },
});

test("a version is published once: one the registry has is passed over only when it is the candidate", () => {
  assert.match(availability(undefined, candidate), /shows no public/);
  assert.match(
    availability(before, candidate),
    /at 0\.1\.0-alpha\.0, 0\.2\.0-alpha\.0, and not 0\.2\.0-alpha\.1/,
  );
  // A run that finishes an interrupted release meets its own publication.
  assert.match(
    availability(
      published({ dist: { integrity: candidate.integrity } }),
      candidate,
    ),
    /already has @design-axioms\/layout@0\.2\.0-alpha\.1, with this archive's bytes/,
  );
  // release-plan would skip this one and report success.
  assert.throws(
    () =>
      availability(
        published({ dist: { integrity: "sha512-another" } }),
        candidate,
      ),
    /already has @design-axioms\/layout@0\.2\.0-alpha\.1, and it is not this archive: it is sha512-another/,
  );
});

test("a publication is the candidate only when the registry serves its bytes under its dist-tag", () => {
  const maintainer = published({
    dist: { integrity: candidate.integrity },
    _npmUser: { name: "maintainer" },
  });
  const workflow = published({
    dist: { integrity: candidate.integrity, attestations: {} },
    _npmUser: { name: "GitHub Actions", trustedPublisher: {} },
  });
  // By a maintainer: no provenance. Every dist-tag is reported as it is.
  assert.deepEqual(served(maintainer, candidate), [
    "0.2.0-alpha.1 is the archive: sha512-candidate",
    "alpha → 0.2.0-alpha.1",
    "latest → 0.1.0-alpha.0",
    "published by maintainer, without provenance",
  ]);
  // By the workflow, which accepts nothing less of its own publication.
  assert.equal(
    served(workflow, candidate, true).at(-1),
    "published by GitHub Actions, a trusted publisher, with provenance",
  );

  for (const [registry, problem, trusted] of [
    // Nothing, or nothing the public is shown.
    [undefined, /does not have @design-axioms\/layout@0\.2\.0-alpha\.1/],
    // Tagged in Git, perhaps, and not published.
    [before, /does not have @design-axioms\/layout@0\.2\.0-alpha\.1/],
    [
      published({ dist: { integrity: "sha512-another" } }),
      /is not this archive: it is sha512-another/,
    ],
    // Published, and `@alpha` still installs the one before.
    [
      published(
        { dist: { integrity: candidate.integrity } },
        before["dist-tags"],
      ),
      /dist-tag alpha is 0\.2\.0-alpha\.0, not 0\.2\.0-alpha\.1/,
    ],
    // Published under another tag only.
    [
      published(
        { dist: { integrity: candidate.integrity } },
        { latest: "0.2.0-alpha.1" },
      ),
      /dist-tag alpha is undefined/,
    ],
    // The candidate's bytes, and not from this repository's workflow.
    [maintainer, /was published by maintainer, without provenance/, true],
    [
      published({
        dist: { integrity: candidate.integrity },
        _npmUser: { name: "GitHub Actions", trustedPublisher: {} },
      }),
      /a trusted publisher, without provenance/,
      true,
    ],
    [
      published({
        dist: { integrity: candidate.integrity, attestations: {} },
        _npmUser: { name: "maintainer" },
      }),
      /was published by maintainer, with provenance/,
      true,
    ],
  ] as const)
    assert.throws(() => served(registry, candidate, trusted), problem);
});

// ---- The workflows ---------------------------------------------------------

test("the workflows run pinned actions and hold no npm token, and only Publish may ask npm for an identity", () => {
  const directory = path.join(repository, ".github/workflows");
  const workflows = fs.readdirSync(directory).sort();
  assert.deepEqual(workflows, ["ci.yml", "plan-release.yml", "publish.yml"]);
  for (const name of workflows) {
    // What the workflow does, without what its comments say.
    const workflow = fs
      .readFileSync(path.join(directory, name), "utf8")
      .replace(/^\s*#.*$/gm, "");
    const used = [...workflow.matchAll(/^\s*(?:- )?uses: (\S+)/gm)];
    assert.ok(used.length > 0, name);
    for (const [, action] of used)
      assert.match(
        action!,
        /^(\.\/\.github\/workflows\/ci\.yml|[\w-]+\/[\w.-]+(?:\/[\w./-]+)?@[0-9a-f]{40})$/,
        `${name} uses ${action}`,
      );
    // setup-node's `registry-url` writes an .npmrc that expects a token.
    assert.doesNotMatch(
      workflow,
      /registry-url|_authToken|NODE_AUTH_TOKEN|NPM_TOKEN|secrets\./,
      name,
    );
    assert.equal(
      /id-token: write/.test(workflow),
      name === "publish.yml",
      name,
    );
  }
});
