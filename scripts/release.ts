/**
 * The checks around a release of `@design-axioms/layout`:
 *
 *     pnpm release:plan [--fromStdin]
 *     pnpm release:candidate <empty directory>
 *     pnpm release:published <archive> [--trusted]
 *
 * release-plan prepares a release and publishes it. These decide what it is
 * given and what came of it, and none of them publishes. `RELEASING.md` has
 * the order they belong to.
 *
 * - `release:plan` has release-plan prepare the next release in this
 *   checkout, for the release pull request. It waits while the release
 *   before it is unfinished, accepts only a plan this path publishes, and
 *   makes the example follow the new version.
 * - `release:candidate` checks the plan again where it is published, and
 *   makes the candidate: the archive this checkout packs, named by its
 *   content hash. release-plan is not given that archive. It has pnpm pack
 *   the package again and publish that, so the candidate is what the
 *   publication is compared with. The command rehearses that publication
 *   where it runs, and requires the second pack to have the candidate's
 *   bytes.
 * - `release:published` takes the candidate after the publication. It asks
 *   whether the registry serves those same bytes under the candidate's
 *   dist-tag, and installs the package from the registry into an empty
 *   project. With `--trusted` the version must also have come from a
 *   trusted publisher, with provenance.
 *
 * Registry reads are unauthenticated. Commands that pack, rehearse or install
 * disable user/global npm configuration and remove the common authentication
 * variables listed below. Packing still honors this repository's
 * configuration. Archive identity is measured for each candidate; it is not
 * assumed to match across machines.
 */
import { execFileSync, spawnSync } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { setTimeout as later } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { pins } from "./example-kit.ts";

const repository = path.resolve(import.meta.dirname, "..");
const layout = "@design-axioms/layout";
const registry = "https://registry.npmjs.org";
const github = "https://github.com/design-axioms/axiomatic-layout";
/** The one manifest a release changes and publishes, from a checkout's root. */
const manifestFile = "packages/layout/package.json";
/** The example installs the package's archive by name, so by version. */
const exampleFile = "examples/native-actions/package.json";
/** Where release-plan keeps the release it prepared, for its publication. */
const planFile = ".release-plan.json";
/**
 * Where the package says it comes from, as npm records it. npm accepts a
 * publication from a GitHub workflow only when this names that workflow's
 * repository.
 */
const source = {
  type: "git",
  url: "git+https://github.com/design-axioms/axiomatic-layout.git",
  directory: "packages/layout",
};

/** The fields of a `package.json` that decide how it is published. */
export interface Manifest {
  readonly name?: string;
  readonly version?: string;
  readonly private?: boolean;
  readonly repository?: unknown;
  readonly publishConfig?: { readonly access?: string; readonly tag?: string };
}

/** What a manifest publishes, and the dist-tag it publishes under. */
export type PrereleaseTag = "alpha" | "beta";

export interface Publication {
  readonly name: string;
  readonly version: string;
  readonly tag: PrereleaseTag;
}

const prerelease =
  /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)-(alpha|beta)\.(0|[1-9]\d*)$/;

function parsePrerelease(version: string | undefined): {
  readonly tuple: readonly [number, number, number, number, number];
  readonly tag: PrereleaseTag;
} | null {
  const match = prerelease.exec(version ?? "");
  if (!match) return null;
  const tag = match[4] as PrereleaseTag;
  const channelRank = tag === "alpha" ? 0 : 1;
  return {
    tag,
    tuple: [
      Number(match[1]),
      Number(match[2]),
      Number(match[3]),
      channelRank,
      Number(match[5]),
    ],
  };
}

/**
 * This release path accepts only this package's public alpha/beta prereleases,
 * from this repository, with an explicit matching dist-tag.
 */
export function publication(manifest: Manifest): Publication {
  const { name, version, publishConfig } = manifest;
  const refuse = (problem: string): never => {
    throw new Error(`${name}@${version} is not publishable: ${problem}`);
  };
  if (name !== layout) refuse(`this releases ${layout}`);
  if (manifest.private) refuse("it is private");
  const parsed = parsePrerelease(version);
  if (!parsed)
    return refuse(
      "this release path requires an alpha or beta version like 0.1.0-beta.0",
    );
  const tag = parsed.tag;
  if (publishConfig?.tag !== tag)
    refuse(
      `its version belongs to the dist-tag ${tag}, and publishConfig.tag is ${publishConfig?.tag}`,
    );
  if (publishConfig?.access !== "public")
    refuse(`publishConfig.access is ${publishConfig?.access}, not public`);
  if (JSON.stringify(manifest.repository) !== JSON.stringify(source))
    refuse(`its repository is not ${JSON.stringify(source)}`);
  return { name: name!, version: version!, tag };
}

// ---- The plan --------------------------------------------------------------

/** The part of release-plan's `.release-plan.json` that these checks read. */
export interface Plan {
  /** Each package release-plan found, by name, with what it decided for it. */
  readonly solution?: Readonly<
    Record<
      string,
      {
        /** Absent when nothing since the last release changed the package. */
        readonly impact?: string;
        readonly oldVersion?: string;
        readonly newVersion?: string;
        /** The npm dist-tag release-plan publishes under. */
        readonly tagName?: string;
        /** The manifest release-plan publishes, from the checkout's root. */
        readonly pkgJSONPath?: string;
      }
    >
  >;
  /** The changelog entry release-plan wrote for the release. */
  readonly description?: string;
}

/** The release a plan describes. */
export interface Release extends Publication {
  /** The version this one follows. */
  readonly previous: string;
  /** release-plan's changelog entry, for the release pull request. */
  readonly description: string;
}

/** Why planning has no release to propose. */
export interface NoRelease {
  readonly reason: string;
}

/**
 * The release that `plan` describes, or nothing when the plan releases
 * nothing. `manifest` is the package's, as the plan's preparation left it.
 *
 * release-plan plans whatever a workspace and its labels lead it to. This
 * path publishes one thing: the next alpha of this package, from its own
 * manifest, under `alpha`. A plan that says anything else is refused, and
 * the refusal says what.
 */
export function planned(plan: Plan, manifest: Manifest): Release | undefined {
  const refuse = (problem: string): never => {
    throw new Error(
      `The release plan is not one this path publishes: ${problem}`,
    );
  };
  const packages = Object.keys(plan.solution ?? {});
  if (packages.length !== 1 || packages[0] !== layout)
    refuse(
      `it plans ${packages.join(", ") || "no package"}, and this releases only ${layout}`,
    );
  const { impact, oldVersion, newVersion, tagName, pkgJSONPath } =
    plan.solution![layout]!;
  if (impact === undefined) return undefined;
  if (!["major", "minor", "patch"].includes(impact))
    refuse(`its impact is ${impact}`);
  if (pkgJSONPath !== `./${manifestFile}`)
    refuse(`it would publish ${pkgJSONPath}, not ./${manifestFile}`);
  // A prerelease version's five ordering components: major, minor, patch, channel, counter.
  const [from, to] = [parsePrerelease(oldVersion), parsePrerelease(newVersion)];
  if (!to)
    return refuse(
      `${newVersion} is not an alpha or beta version like 0.1.0-beta.0`,
    );
  const first =
    from?.tuple.findIndex((number, at) => number !== to.tuple[at]) ?? -1;
  if (first === -1 || from!.tuple[first]! > to.tuple[first]!)
    refuse(
      `${newVersion} does not follow the prerelease version ${oldVersion}`,
    );
  if (tagName !== to.tag)
    refuse(`it would publish under the dist-tag ${tagName}, not ${to.tag}`);
  const declared = publication(manifest);
  if (declared.version !== newVersion)
    refuse(
      `it plans ${newVersion}, and ${manifestFile} declares ${declared.version}`,
    );
  return {
    ...declared,
    previous: oldVersion!,
    description: plan.description ?? "",
  };
}

function read<T>(root: string, file: string): T {
  return JSON.parse(fs.readFileSync(path.join(root, file), "utf8"));
}

/** The plan in the checkout at `root`, checked: the release it describes. */
export function release(root: string): Release {
  if (!fs.existsSync(path.join(root, planFile)))
    throw new Error(
      `There is no ${planFile}. The release pull request makes it: see RELEASING.md.`,
    );
  const found = planned(read(root, planFile), read(root, manifestFile));
  if (!found) throw new Error(`${planFile} releases nothing.`);
  return found;
}

/**
 * Makes the example in the checkout at `root` install the archive of
 * `version`. Its manifest names that archive, and nothing else there
 * follows the version.
 */
function synchronizeExample(root: string, version: string): void {
  const example = read<{ dependencies: Record<string, string> }>(
    root,
    exampleFile,
  );
  const dependency = example.dependencies?.[layout];
  if (
    !/^file:\.\/vendor\/design-axioms-layout-[^/]+\.tgz$/.test(dependency ?? "")
  )
    throw new Error(
      `${exampleFile} depends on ${layout} as ${dependency}, not as a packed archive in ./vendor.`,
    );
  example.dependencies[layout] =
    `file:./vendor/design-axioms-layout-${version}.tgz`;
  fs.writeFileSync(
    path.join(root, exampleFile),
    `${JSON.stringify(example, null, 2)}\n`,
  );
}

/** The pinned release-plan's command line, run by this process's Node. */
const releasePlan = path.join(
  path.dirname(fileURLToPath(import.meta.resolve("release-plan/package.json"))),
  "dist/cli.js",
);

/**
 * Has release-plan prepare the next release in the checkout at `root`, and
 * returns the release it prepared: the package's version, `CHANGELOG.md`
 * and `.release-plan.json` are release-plan's, and the example then follows
 * the version.
 *
 * `changes` is the summary of changes release-plan plans from. Without one,
 * release-plan gathers it from the labels of the pull requests merged since
 * the last tag, which needs `GITHUB_AUTH`.
 *
 * There is no release to prepare while the version the checkout declares is
 * not its last tag. release-plan creates that tag when it publishes, and
 * gathers the changes that follow the last tag: until the tag exists, a
 * plan would propose the changes of the release before it a second time.
 *
 * A plan this path does not publish is refused. Then, and when the plan
 * releases nothing, what release-plan wrote stays where it is.
 */
export function prepare(root: string, changes?: string): Release | NoRelease {
  const declared = publication(read(root, manifestFile));
  // The command release-plan's changelog takes its range from.
  const described = spawnSync(
    "git",
    ["describe", "--abbrev=0", "--tags", "--first-parent"],
    { cwd: root, encoding: "utf8" },
  );
  if (described.status !== 0)
    throw new Error(
      `No tag is reachable from this checkout, and a release follows one: fetch the repository's tags.\n${described.stderr}`,
    );
  const last = described.stdout.trim();
  if (last !== `v${declared.version}`)
    return {
      reason: `${manifestFile} declares ${declared.version} and the last tag here is ${last}: that release's publication has not finished, and a plan made now would repeat its changes.`,
    };

  const prepared = spawnSync(
    process.execPath,
    [releasePlan, "prepare", ...(changes === undefined ? [] : ["--fromStdin"])],
    { cwd: root, input: changes, encoding: "utf8" },
  );
  if (prepared.status !== 0)
    throw new Error(
      `release-plan prepare failed:\n${prepared.stdout}${prepared.stderr}`,
    );
  const rawPlan = read<Plan>(root, planFile);
  const plannedEntry = rawPlan.solution?.[layout];
  const nextParsed = parsePrerelease(plannedEntry?.newVersion);
  if (
    plannedEntry?.impact !== undefined &&
    nextParsed &&
    plannedEntry.tagName === nextParsed.tag &&
    declared.tag !== nextParsed.tag
  ) {
    const manifestPath = path.join(root, manifestFile);
    const updated = fs
      .readFileSync(manifestPath, "utf8")
      .replace(`"tag": "${declared.tag}"`, `"tag": "${nextParsed.tag}"`);
    fs.writeFileSync(manifestPath, updated);
  }
  const found = planned(rawPlan, read(root, manifestFile));
  if (!found)
    return {
      reason: `No labeled change since ${last} is a change to ${layout}: there is nothing to release.`,
    };
  synchronizeExample(root, found.version);
  return found;
}

/** What the release pull request says to the maintainer who merges it. */
function pullRequestBody({
  name,
  version,
  tag,
  previous,
  description,
}: Release): string {
  return `Merging this pull request releases \`${name}\` ${version} under the npm dist-tag \`${tag}\`.

The [Publish workflow](${github}/actions/workflows/publish.yml) then repeats the repository's checks on the merged commit, publishes the version through npm's trusted publishing, and verifies what the registry serves. [RELEASING.md](${github}/blob/main/RELEASING.md) has the checklist.

[release-plan](https://github.com/release-plan/release-plan) prepared this from the labels and titles of the pull requests merged since v${previous}. To change it, change those and run the [Plan Release workflow](${github}/actions/workflows/plan-release.yml) again: edits made on this branch are replaced.

---

${description}`;
}

// ---- The candidate ---------------------------------------------------------

/** The archive a checkout packs for a release, identified by its content. */
export interface Candidate extends Publication {
  readonly archive: string;
  readonly bytes: number;
  readonly sha256: string;
  /** The SHA-1 that npm and npmjs.com show for an archive as its SHASUM. */
  readonly shasum: string;
  /** The `integrity` the registry records and an install verifies. */
  readonly integrity: string;
  /** The files in the archive, sorted. */
  readonly files: readonly string[];
}

/** Reads `archive` as a candidate. Refuses one that is not publishable. */
export function identify(archive: string): Candidate {
  const content = fs.readFileSync(archive);
  const tar = (read: string, ...members: string[]) =>
    execFileSync("tar", [read, archive, ...members], { encoding: "utf8" });
  return {
    ...publication(JSON.parse(tar("-xzOf", "package/package.json"))),
    archive,
    bytes: content.byteLength,
    sha256: createHash("sha256").update(content).digest("hex"),
    shasum: createHash("sha1").update(content).digest("hex"),
    integrity: `sha512-${createHash("sha512").update(content).digest("base64")}`,
    files: tar("-tzf")
      .trim()
      .split("\n")
      .map((entry) => entry.replace(/^package\//, ""))
      .sort(),
  };
}

/**
 * Makes the candidate in `destination`, which is empty or not yet made: the
 * candidate is the only archive there, so there is no other to mistake for
 * it.
 */
export function createCandidate(destination: string): Candidate {
  const directory = path.resolve(destination);
  const found = fs.lstatSync(directory, { throwIfNoEntry: false });
  if (found && !(found.isDirectory() && fs.readdirSync(directory).length === 0))
    throw new Error(`The candidate needs an empty directory: ${directory}`);
  // Ignore user/global npm configuration and common authentication variables.
  // Repository configuration still applies, including the `prepack` build.
  anonymously(
    "pnpm",
    ["--filter", layout, "pack", "--pack-destination", directory],
    repository,
  );
  const packed = fs.readdirSync(directory);
  if (packed.length !== 1 || !packed[0]!.endsWith(".tgz"))
    throw new Error(`Expected one archive in ${directory}: ${packed}`);
  return identify(path.join(directory, packed[0]!));
}

/**
 * What a publication authenticates with, when the environment holds it: the
 * tokens an `.npmrc` conventionally names, and the identity a workflow
 * exchanges for one. npm makes that exchange before it asks whether a
 * publication is a dry run.
 */
const credentials = [
  "NODE_AUTH_TOKEN",
  "NPM_TOKEN",
  "NPM_ID_TOKEN",
  "ACTIONS_ID_TOKEN_REQUEST_URL",
  "ACTIONS_ID_TOKEN_REQUEST_TOKEN",
  "SIGSTORE_ID_TOKEN",
];

/**
 * Runs `command` with empty user/global npm configuration and without the
 * common authentication variables above. Returns what it wrote, and throws
 * if it failed.
 *
 * npm_config_* environment settings are removed too, and then `settings`
 * are added. Project configuration still applies when a working directory
 * is supplied. Otherwise the command runs in a newly created directory with
 * no project configuration.
 */
function anonymously(
  command: string,
  parameters: string[],
  cwd?: string,
  settings: Readonly<Record<string, string>> = {},
): { readonly stdout: string; readonly stderr: string } {
  const configuration = fs.mkdtempSync(
    path.join(os.tmpdir(), "axiomatic layout npm configuration "),
  );
  const empty = (name: string) => {
    fs.writeFileSync(path.join(configuration, name), "");
    return path.join(configuration, name);
  };
  // npm and pnpm take a setting from `npm_config_…`, in either case.
  const environment = Object.fromEntries(
    Object.entries(process.env).filter(
      ([name]) =>
        !name.toLowerCase().startsWith("npm_config_") &&
        !credentials.includes(name),
    ),
  );
  try {
    const { status, stdout, stderr } = spawnSync(command, parameters, {
      cwd: cwd ?? configuration,
      encoding: "utf8",
      env: {
        ...environment,
        ...settings,
        NPM_CONFIG_USERCONFIG: empty("user"),
        NPM_CONFIG_GLOBALCONFIG: empty("global"),
        // Where pnpm looks for its own `pnpm/rc`. There is none here.
        XDG_CONFIG_HOME: configuration,
      },
    });
    if (status !== 0)
      throw new Error(
        `${command} ${parameters.join(" ")} failed:\n${stdout}${stderr}`,
      );
    return { stdout, stderr };
  } finally {
    fs.rmSync(configuration, { recursive: true, force: true });
  }
}

/**
 * Rehearses the command release-plan publishes with, and returns what npm
 * said it would do.
 *
 * release-plan 0.20.1, given `--access public`, runs
 * `pnpm publish --access=public --tag=<the plan's tag>` in the package's
 * directory. pnpm 10.26.2 packs that directory again, and has npm publish
 * the archive it packed. Here npm must read the candidate's package, hash
 * and files from that second archive, bound for the public registry under
 * the candidate's dist-tag: in this environment, the archive a publication
 * hands to npm has the candidate's bytes.
 *
 * `--dry-run` publishes nothing, and npm is offline, which with npm 11.19.1
 * and 12.2.3 also prevented registry reads. Common authentication and
 * workflow identity variables are removed. The publication checks git and
 * this does not: a rehearsal's checkout need be neither clean nor `main`.
 * This establishes what npm is handed. It does not establish whether the
 * registry accepts a publication.
 */
export function rehearse(candidate: Candidate): string {
  const npm = anonymously("npm", ["--version"]).stdout.trim();
  const { stdout, stderr } = anonymously(
    "pnpm",
    [
      "publish",
      "--access=public",
      `--tag=${candidate.tag}`,
      "--dry-run",
      "--no-git-checks",
      "--json",
    ],
    path.join(repository, path.dirname(manifestFile)),
    { NPM_CONFIG_OFFLINE: "true" },
  );
  const said = /^npm notice (Publishing to .+) \(dry-run\)$/m.exec(stderr)?.[1];
  // npm's report follows what the package's build wrote.
  const read = JSON.parse(stdout.slice(stdout.indexOf("\n{\n") + 1))[
    candidate.name
  ];
  const differs = (what: string, found: unknown, expected: unknown) => {
    if (JSON.stringify(found) !== JSON.stringify(expected))
      throw new Error(
        `npm ${npm} reads the published archive's ${what} as ${JSON.stringify(found)}, not ${JSON.stringify(expected)}`,
      );
  };
  differs("package", read?.id, `${candidate.name}@${candidate.version}`);
  differs("hash", read.integrity, candidate.integrity);
  differs("SHASUM", read.shasum, candidate.shasum);
  differs(
    "files",
    read.files.map((file: { path: string }) => file.path).sort(),
    candidate.files,
  );
  // A registry of the package's own would show here.
  differs(
    "destination",
    said,
    `Publishing to ${registry}/ with tag ${candidate.tag} and public access`,
  );
  return `npm ${npm}: ${said}`;
}

// ---- The registry and the tag ----------------------------------------------

/** The part of a package's registry document that these checks read. */
export interface Packument {
  readonly "dist-tags": Readonly<Record<string, string>>;
  readonly versions: Readonly<
    Record<
      string,
      {
        readonly dist: {
          readonly integrity: string;
          /** Present when the version was published with provenance. */
          readonly attestations?: unknown;
        };
        readonly _npmUser?: {
          readonly name: string;
          /** Present when a workflow published the version through OIDC. */
          readonly trustedPublisher?: unknown;
        };
      }
    >
  >;
}

/**
 * What the registry holds for the package `name`, read without an account:
 * its public document, or nothing for a 404. A restricted package can also
 * return 404. Any other unsuccessful response is an error, rather than
 * evidence about package availability.
 */
export async function registered(
  name: string,
  accept = "application/json",
): Promise<Packument | undefined> {
  const response = await fetch(`${registry}/${name.replace("/", "%2f")}`, {
    headers: { accept },
  });
  if (response.status === 404) return undefined;
  if (!response.ok)
    throw new Error(`${registry} answered ${response.status} for ${name}`);
  return (await response.json()) as Packument;
}

/**
 * Says how the registry stands before the candidate's publication, given
 * what it has {@link registered}.
 *
 * release-plan skips a version the registry already has, whatever that
 * version holds, and reports success. A run that finishes an interrupted
 * release meets its own publication this way, and that is the candidate's
 * bytes. Any other content under the candidate's version is refused here,
 * before release-plan can pass over it: a version is published once.
 */
export function availability(
  packument: Packument | undefined,
  { name, version, integrity }: Candidate,
): string {
  if (!packument)
    return `The registry shows no public ${name}. Publication authority and any restricted versions remain unverified.`;
  const published = packument.versions[version];
  if (!published)
    return `The registry has ${name} at ${Object.keys(packument.versions).join(", ")}, and not ${version}.`;
  if (published.dist.integrity !== integrity)
    throw new Error(
      `The registry already has ${name}@${version}, and it is not this archive: it is ${published.dist.integrity}, and the archive is ${integrity}. A version is published once: release the next one.`,
    );
  return `The registry already has ${name}@${version}, with this archive's bytes. release-plan will not publish it again.`;
}

/**
 * Says how the checkout at `root` stands with the tag of `version` on its
 * `origin`: release-plan creates that tag at the commit it publishes, and
 * leaves alone one that exists, wherever it points.
 *
 * So a tag that exists must already name this checkout's commit. One that
 * names another commit is a release from elsewhere, and is refused before
 * release-plan can publish this commit under it.
 */
export function tagging(root: string, version: string): string {
  const git = (...command: string[]) =>
    execFileSync("git", command, { cwd: root, encoding: "utf8" }).trim();
  const tag = `refs/tags/v${version}`;
  const head = git("rev-parse", "HEAD");
  // An annotated tag is listed twice: itself, then `^{}`, the commit it names.
  const commit = git("ls-remote", "origin", tag, `${tag}^{}`)
    .split("\n")
    .filter(Boolean)
    .at(-1)
    ?.split("\t")[0];
  if (commit && commit !== head)
    throw new Error(
      `The tag v${version} names ${commit}, and this checkout is ${head}. A release is published from the commit its tag names: re-run that commit's Publish run.`,
    );
  return commit
    ? `The tag v${version} already names this commit, ${head}.`
    : `There is no tag v${version} yet. release-plan creates it at this commit, ${head}.`;
}

/**
 * Says how the registry serves the candidate after its publication, given
 * what it has {@link registered}: the candidate's version with the
 * candidate's bytes, and its dist-tag naming that version.
 *
 * A `trusted` publication is one the Publish workflow made: the version
 * must also name a trusted publisher and carry a provenance attestation. A
 * version a maintainer published has neither.
 */
export function served(
  packument: Packument | undefined,
  { name, version, tag, integrity }: Candidate,
  trusted = false,
): string[] {
  const published = packument?.versions[version];
  if (!published)
    throw new Error(`The registry does not have ${name}@${version}.`);
  if (published.dist.integrity !== integrity)
    throw new Error(
      `The registry's ${name}@${version} is not this archive: it is ${published.dist.integrity}, and the archive is ${integrity}`,
    );
  const tags = packument["dist-tags"];
  if (tags[tag] !== version)
    throw new Error(
      `The registry's dist-tag ${tag} is ${tags[tag]}, not ${version}: ${name}@${tag} does not install this release.`,
    );
  const publisher = published._npmUser;
  const how = `published by ${publisher?.name}${publisher?.trustedPublisher ? ", a trusted publisher" : ""}, ${published.dist.attestations ? "with" : "without"} provenance`;
  if (trusted && !(publisher?.trustedPublisher && published.dist.attestations))
    throw new Error(
      `The registry's ${name}@${version} was ${how}. This workflow publishes as a trusted publisher, with provenance.`,
    );
  return [
    `${version} is the archive: ${integrity}`,
    ...Object.entries(tags).map(([tag, version]) => `${tag} → ${version}`),
    how,
  ];
}

/**
 * Installs the candidate's package from the registry by its dist-tag, into
 * an empty project of its own and as someone with no npm account, and says
 * what was installed. The project's lockfile must name the candidate's
 * bytes, and both public entries must resolve from the project.
 *
 * The project has its own store and cache, so pnpm downloads the package
 * here: an archive this machine installed before does not stand in for the
 * registry's.
 *
 * The project is removed once this has passed. One that failed is kept, and
 * named, as the evidence of what went wrong.
 */
export function install({ name, version, tag, integrity }: Candidate): string {
  const project = fs.mkdtempSync(
    path.join(os.tmpdir(), "axiomatic layout registry install "),
  );
  // Outside any workspace, so the install and its lockfile are the
  // project's own.
  const add = ["add", "--ignore-workspace", `${name}@${tag}`];
  try {
    fs.writeFileSync(
      path.join(project, "package.json"),
      JSON.stringify({ private: true, type: "module" }),
    );
    anonymously(
      "pnpm",
      [
        ...add,
        `--registry=${registry}/`,
        `--store-dir=${path.join(project, ".store")}`,
        `--cache-dir=${path.join(project, ".cache")}`,
      ],
      project,
    );
    const pinned = pins(
      fs.readFileSync(path.join(project, "pnpm-lock.yaml"), "utf8"),
    ).get(`${name}@${version}`);
    if (pinned !== `{integrity: ${integrity}}`)
      throw new Error(
        `pnpm ${add.join(" ")} did not install the archive: ${name}@${version} is ${pinned}`,
      );
    anonymously(
      process.execPath,
      [
        "--input-type=module",
        "--eval",
        `import { readFileSync } from "node:fs";
         await import(${JSON.stringify(name)});
         readFileSync(new URL(import.meta.resolve(${JSON.stringify(`${name}/style.css`)})));`,
      ],
      project,
    );
  } catch (error) {
    console.error(`Kept the project: ${project}`);
    throw error;
  }
  fs.rmSync(project, { recursive: true, force: true });
  return `pnpm ${add.join(" ")} installed ${version} from the registry in an empty project, with no npm account`;
}

// ---- The commands ----------------------------------------------------------

/** Gives `value` to the workflow steps that follow, under `name`. */
function output(name: string, value: string): void {
  if (!process.env.GITHUB_OUTPUT) return;
  // A delimiter the value cannot contain: the value has pull request titles.
  const delimiter = randomUUID();
  fs.appendFileSync(
    process.env.GITHUB_OUTPUT,
    `${name}<<${delimiter}\n${value}\n${delimiter}\n`,
  );
}

/** pnpm runs a script from the package root; a path is the caller's. */
function named(target: string): string {
  return path.resolve(process.env.INIT_CWD ?? process.cwd(), target);
}

const commands = {
  /** Prepares the release pull request's changes in this checkout. */
  async plan(option?: string) {
    if (option !== undefined && option !== "--fromStdin") return usage();
    const declared = publication(read(repository, manifestFile));
    // A tag does not show that npm has the version: release-plan creates
    // the tag before it publishes.
    const found: Release | NoRelease = (await registered(declared.name))
      ?.versions[declared.version]
      ? prepare(
          repository,
          option ? fs.readFileSync(process.stdin.fd, "utf8") : undefined,
        )
      : {
          reason: `The registry does not have ${declared.name}@${declared.version}: that release's publication has not finished.`,
        };
    if ("reason" in found) {
      console.log(
        `${process.env.GITHUB_ACTIONS ? "::notice title=No release pull request::" : ""}${found.reason}`,
      );
      return;
    }
    console.log(`
${found.name} ${found.previous} → ${found.version}, for the dist-tag ${found.tag}

${found.description}
Nothing was published. The release pull request carries these changes.`);
    output("version", found.version);
    output("body", pullRequestBody(found));
  },

  /** Makes the candidate of the release this checkout plans. */
  async candidate(destination?: string) {
    if (!destination) return usage();
    const planned = release(repository);
    const tag = tagging(repository, planned.version);
    const candidate = createCandidate(named(destination));
    if (candidate.version !== planned.version)
      throw new Error(
        `This checkout packs ${candidate.version}, and its plan releases ${planned.version}.`,
      );
    // Here, where the publication runs, its second pack is the candidate.
    const rehearsal = rehearse(candidate);
    const standing = availability(await registered(candidate.name), candidate);
    console.log(`
${candidate.archive}
  ${candidate.name}@${candidate.version}, for the dist-tag ${candidate.tag}
  ${candidate.bytes} bytes
  sha256 ${candidate.sha256}
  shasum ${candidate.shasum}
  ${candidate.integrity}
  ${candidate.files.join("\n  ")}

${rehearsal}
${tag}
${standing}

Nothing was published, and this archive is not what release-plan uploads: it
has pnpm pack the package again. In the rehearsal that second pack had these
bytes. RELEASING.md says what that establishes.`);
    output("archive", candidate.archive);
  },

  /** Checks that the registry serves a candidate under its dist-tag. */
  async published(archive?: string, option?: string) {
    if (!archive || (option !== undefined && option !== "--trusted"))
      return usage();
    const candidate = identify(named(archive));
    const hasRelease = (doc: Packument | undefined) =>
      Boolean(doc?.versions[candidate.version]) &&
      doc?.["dist-tags"]?.[candidate.tag] === candidate.version;
    // The registry can take a few minutes to show a publication, and its
    // abbreviated install-v1 metadata (`pnpm add`) can lag behind the full
    // packument on CDN edges.
    const installAccept = "application/vnd.npm.install-v1+json";
    let packument = await registered(candidate.name);
    let abbreviated = hasRelease(packument)
      ? await registered(candidate.name, installAccept)
      : undefined;
    for (
      let asked = 1;
      (!hasRelease(packument) || !hasRelease(abbreviated)) && asked < 24;
      asked++
    ) {
      const what = hasRelease(packument)
        ? `install metadata for ${candidate.name}@${candidate.tag} → ${candidate.version}`
        : `${candidate.name}@${candidate.version}`;
      console.error(
        `The registry does not show ${what} yet. Asking again in 15 seconds.`,
      );
      await later(15_000);
      if (!hasRelease(packument)) {
        packument = await registered(candidate.name);
      }
      if (hasRelease(packument) && !hasRelease(abbreviated)) {
        abbreviated = await registered(candidate.name, installAccept);
      }
    }
    const facts = served(packument, candidate, option === "--trusted");
    console.log(`
${registry}/${candidate.name}
  ${facts.join("\n  ")}
  ${install(candidate)}`);
  },
};

function usage(): void {
  console.error(
    `Usage: pnpm release:plan [--fromStdin]
       pnpm release:candidate <empty directory>
       pnpm release:published <archive> [--trusted]`,
  );
  process.exitCode = 1;
}

if (import.meta.main) {
  const [command, ...parameters] = process.argv.slice(2);
  if (parameters.length > 2 || !Object.hasOwn(commands, command ?? "")) usage();
  else
    try {
      await commands[command as keyof typeof commands](...parameters);
    } catch (error) {
      console.error(error instanceof Error ? error.message : error);
      process.exitCode = 1;
    }
}
