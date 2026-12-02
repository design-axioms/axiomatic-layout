/**
 * The two checks around a publication of `@design-axioms/layout`:
 *
 *     pnpm release:candidate <empty directory>
 *     pnpm release:published <archive>
 *
 * Neither publishes, and nothing here can. `RELEASING.md` has the order
 * these belong to, and the command that publishes.
 *
 * - `release:candidate` makes the candidate: the one archive a release
 *   publishes, from the real `pnpm pack` of this checkout. It names the
 *   candidate by its content hash, has npm rehearse staging it, and asks the
 *   registry whether it already has the candidate's version.
 * - `release:published` takes that archive after its publication. It asks
 *   whether the registry serves those same bytes under the candidate's
 *   dist-tag, and installs the package from the registry into an empty
 *   project.
 *
 * Registry reads are unauthenticated. Commands disable user/global npm
 * configuration and remove the common authentication variables listed below.
 * Packing still honors this repository's configuration. Archive identity is
 * measured for each candidate; it is not assumed to match across machines.
 */
import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { pins } from "./example-kit.ts";

const repository = path.resolve(import.meta.dirname, "..");
const layout = "@design-axioms/layout";
const registry = "https://registry.npmjs.org";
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
export interface Publication {
  readonly name: string;
  readonly version: string;
  readonly tag: "alpha";
}

/** The archive a release publishes, identified by its content. */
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
 * This release path accepts only this package's public alpha prereleases,
 * from this repository, with an explicit `alpha` dist-tag.
 */
export function publication(manifest: Manifest): Publication {
  const { name, version, publishConfig } = manifest;
  const refuse = (problem: string): never => {
    throw new Error(`${name}@${version} is not publishable: ${problem}`);
  };
  if (name !== layout) refuse(`this releases ${layout}`);
  if (manifest.private) refuse("it is private");
  const alpha =
    /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)-alpha\.(0|[1-9]\d*)$/;
  if (!alpha.test(version ?? ""))
    refuse("this release path requires an alpha version like 0.1.0-alpha.0");
  const tag = "alpha";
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
 * candidate is the only archive there, so there is no other to publish by
 * mistake.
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
 * npm_config_* environment settings are removed too. Project configuration
 * still applies when a working directory is supplied. Otherwise the command
 * runs in a newly created directory with no project configuration.
 */
function anonymously(
  command: string,
  parameters: string[],
  cwd?: string,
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
 * Has npm rehearse the command that stages the candidate, and returns what
 * npm said it would do.
 *
 * npm reads the archive itself, and must find the candidate's package, hash
 * and files in it, bound for the public registry. That much is npm's own
 * reading. The dist-tag and the access it reports are the ones this command
 * names, as the publication's command must: given an archive and no tag, npm
 * reports `latest`. That they are the archive's own is what
 * {@link publication} checked.
 *
 * `--dry-run` does not stage or publish the archive. With npm 11.19.1 and
 * 12.2.3, `--offline` also prevented registry reads in the local recording
 * check. Common authentication and workflow identity variables are removed
 * before invocation. This rehearses npm's reading of the archive; it does
 * not establish whether the registry would accept a publication.
 */
export function rehearse(candidate: Candidate): string {
  const npm = anonymously("npm", ["--version"]).stdout.trim();
  const { stdout, stderr } = anonymously("npm", [
    "stage",
    "publish",
    candidate.archive,
    "--tag",
    candidate.tag,
    "--access",
    "public",
    "--dry-run",
    "--offline",
    "--json",
  ]);
  const said = /^npm notice (Staging to .+) \(dry-run\)$/m.exec(stderr)?.[1];
  const read = JSON.parse(stdout)[candidate.name];
  const differs = (what: string, found: unknown, expected: unknown) => {
    if (JSON.stringify(found) !== JSON.stringify(expected))
      throw new Error(
        `npm ${npm} reads the archive's ${what} as ${JSON.stringify(found)}, not ${JSON.stringify(expected)}`,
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
  // A registry of the archive's own would show here.
  differs(
    "destination",
    said,
    `Staging to ${registry}/ with tag ${candidate.tag} and public access`,
  );
  return `npm ${npm}: ${said}`;
}

/**
 * What the registry holds for the package `name`, read without an account:
 * its public document, or nothing for a 404. A restricted package can also
 * return 404. Any other unsuccessful response is an error, rather than
 * evidence about package availability.
 */
export async function registered(name: string): Promise<Packument | undefined> {
  const response = await fetch(`${registry}/${name.replace("/", "%2f")}`, {
    headers: { accept: "application/json" },
  });
  if (response.status === 404) return undefined;
  if (!response.ok)
    throw new Error(`${registry} answered ${response.status} for ${name}`);
  return (await response.json()) as Packument;
}

/**
 * Says how the registry stands before the candidate's publication, given
 * what it has {@link registered}. A version is published once, so a
 * candidate whose version the registry already has is refused.
 *
 * A package the registry does not show may still exist: one with restricted
 * access is shown only to its owners. Whether the name can be published is
 * known when it is.
 */
export function availability(
  packument: Packument | undefined,
  { name, version }: Publication,
): string {
  if (!packument)
    return `The registry shows no public ${name}. Publication authority and any restricted versions remain unverified.`;
  if (packument.versions[version])
    throw new Error(
      `The registry already has ${name}@${version}. A version is published once: release the next one.`,
    );
  return `The registry has ${name} at ${Object.keys(packument.versions).join(", ")}, and not ${version}.`;
}

/**
 * Says how the registry serves the candidate after its publication, given
 * what it has {@link registered}: the candidate's version with the
 * candidate's bytes, and its dist-tag naming that version.
 */
export function served(
  packument: Packument | undefined,
  { name, version, tag, integrity }: Candidate,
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
  return [
    `${version} is the archive: ${integrity}`,
    ...Object.entries(tags).map(([tag, version]) => `${tag} → ${version}`),
    `published by ${publisher?.name}${publisher?.trustedPublisher ? ", a trusted publisher" : ""}, ${published.dist.attestations ? "with" : "without"} provenance`,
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

if (import.meta.main) {
  const [command, target] = process.argv.slice(2);
  if (!target || (command !== "candidate" && command !== "published")) {
    console.error(
      "Usage: pnpm release:candidate <empty directory>\n       pnpm release:published <archive>",
    );
    process.exit(1);
  }
  // pnpm runs a script from the package root; the path is the caller's.
  const named = path.resolve(process.env.INIT_CWD ?? process.cwd(), target);
  try {
    if (command === "candidate") {
      const candidate = createCandidate(named);
      const rehearsal = rehearse(candidate);
      const standing = availability(
        await registered(candidate.name),
        candidate,
      );
      console.log(`
${candidate.archive}
  ${candidate.name}@${candidate.version}, for the dist-tag ${candidate.tag}
  ${candidate.bytes} bytes
  sha256 ${candidate.sha256}
  shasum ${candidate.shasum}
  ${candidate.integrity}
  ${candidate.files.join("\n  ")}

${rehearsal}
${standing}

Nothing was published. RELEASING.md has the publication.`);
      // The jobs of a workflow that follow this one stage these bytes.
      if (process.env.GITHUB_OUTPUT)
        fs.appendFileSync(
          process.env.GITHUB_OUTPUT,
          `archive=${path.basename(candidate.archive)}\nsha256=${candidate.sha256}\ntag=${candidate.tag}\n`,
        );
    } else {
      const candidate = identify(named);
      const facts = served(await registered(candidate.name), candidate);
      console.log(`
${registry}/${candidate.name}
  ${facts.join("\n  ")}
  ${install(candidate)}`);
    }
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  }
}
