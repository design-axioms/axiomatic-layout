// What `pnpm release:candidate` and `pnpm release:published` decide, from
// manifests and registry documents made here. None of these packs, runs npm
// or reads the registry: `layout-package.test.ts` makes the real candidate.
import { after, test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  availability,
  createCandidate,
  publication,
  served,
  type Candidate,
  type Manifest,
  type Packument,
} from "../scripts/release.ts";

const repository = path.resolve(import.meta.dirname, "..");
const manifest: Manifest = JSON.parse(
  fs.readFileSync(
    path.join(repository, "packages/layout/package.json"),
    "utf8",
  ),
);

test("this checkout's package is an alpha candidate with an explicit alpha tag", () => {
  const { name, version, tag } = publication(manifest);
  assert.equal(name, "@design-axioms/layout");
  assert.equal(version, manifest.version);
  assert.equal(tag, manifest.publishConfig?.tag);

  assert.equal(tag, "alpha");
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
      /belongs to the dist-tag alpha, and publishConfig\.tag is latest/,
    ],
    // This release route cannot select a stable or another prerelease channel.
    [{ ...manifest, version: "1.0.0" }, /requires an alpha version/],
    [
      {
        ...manifest,
        version: "1.0.0",
        publishConfig: { access: "public", tag: "latest" },
      },
      /requires an alpha version/,
    ],
    [
      {
        ...manifest,
        version: "0.1.0-beta.0",
        publishConfig: { access: "public", tag: "beta" },
      },
      /requires an alpha version/,
    ],
    [unconfigured, /publishConfig\.tag is undefined/],
    // A scoped package is restricted unless it says otherwise.
    [
      { ...manifest, publishConfig: { tag: "alpha" } },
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
    [{ ...manifest, version: "0.1.0-alpha" }, /requires an alpha version/],
    [
      { ...manifest, version: "0.1.0-alpha.0+build" },
      /requires an alpha version/,
    ],
    [{ ...manifest, version: "0.1.0-alpha.01" }, /requires an alpha version/],
    [unversioned, /requires an alpha version/],
  ] as const)
    assert.throws(
      () => publication(unpublishable),
      problem,
      JSON.stringify(unpublishable),
    );
});

test("a candidate's directory that already has something is refused, and what it has is left alone", () => {
  // Made here, so removed here. Its name has spaces because a reader's may.
  const owned = fs.mkdtempSync(path.join(os.tmpdir(), "someone's archives "));
  after(() => fs.rmSync(owned, { recursive: true, force: true }));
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

test("a candidate can be published once: a version the registry has is refused", () => {
  assert.match(availability(undefined, candidate), /shows no public/);
  assert.match(
    availability(before, candidate),
    /at 0\.1\.0-alpha\.0, 0\.2\.0-alpha\.0, and not 0\.2\.0-alpha\.1/,
  );
  assert.throws(
    () =>
      availability(
        published({ dist: { integrity: candidate.integrity } }),
        candidate,
      ),
    /already has @design-axioms\/layout@0\.2\.0-alpha\.1/,
  );
});

test("a publication is the candidate only when the registry serves its bytes under its dist-tag", () => {
  // By a maintainer: no provenance. Every dist-tag is reported as it is.
  assert.deepEqual(
    served(
      published({
        dist: { integrity: candidate.integrity },
        _npmUser: { name: "maintainer" },
      }),
      candidate,
    ),
    [
      "0.2.0-alpha.1 is the archive: sha512-candidate",
      "alpha → 0.2.0-alpha.1",
      "latest → 0.1.0-alpha.0",
      "published by maintainer, without provenance",
    ],
  );
  // By the workflow.
  assert.equal(
    served(
      published({
        dist: { integrity: candidate.integrity, attestations: {} },
        _npmUser: { name: "GitHub Actions", trustedPublisher: {} },
      }),
      candidate,
    ).at(-1),
    "published by GitHub Actions, a trusted publisher, with provenance",
  );

  for (const [registry, problem] of [
    // Nothing, or nothing the public is shown.
    [undefined, /does not have @design-axioms\/layout@0\.2\.0-alpha\.1/],
    // Staged and not yet approved.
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
  ] as const)
    assert.throws(() => served(registry, candidate), problem);
});
