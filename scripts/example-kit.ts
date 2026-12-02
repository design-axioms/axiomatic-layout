/**
 * Makes a portable copy of `examples/native-actions`, ready to install in a
 * directory of its own:
 *
 *     pnpm example:kit <directory>
 *
 * The package is unpublished, so the example depends on a packed archive.
 * The kit is the example's own files and two things made here:
 *
 * - `vendor/<archive>.tgz`, from the real `pnpm pack` of this checkout's
 *   `@design-axioms/layout`. The archive's identity is its content hash.
 * - `pnpm-lock.yaml`, which records that hash as the dependency's
 *   `integrity`, so `pnpm install --frozen-lockfile` in the kit verifies the
 *   archive. Every other entry is a registry package, and must equal the
 *   entry this repository's committed lockfile holds for it: the kit pins the
 *   same reviewed tools, and the archive is the only entry made here.
 *
 * Neither is committed. A lockfile that named the archive's hash would be
 * stale after any change to the package.
 *
 * This prepares the example in this repository. It is not a generator for
 * other projects.
 */
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const repository = path.resolve(import.meta.dirname, "..");
const example = path.join(repository, "examples/native-actions");
const layout = "@design-axioms/layout";
/** What an installed copy of the example makes, and so never part of it. */
const generated = ["node_modules", "dist", "vendor", "pnpm-lock.yaml"];
/**
 * The files pnpm 10 looks for, in the directory it runs in and then in each
 * one above, to find its workspace. It works in the first it finds, and stops
 * with an error at one of the misspellings.
 */
const workspaceFiles = [
  "pnpm-workspace.yaml",
  "pnpm-workspaces.yaml",
  "pnpm-workspaces.yml",
  "pnpm-workspace.yml",
];

export interface ExampleKit {
  readonly directory: string;
  /** The packed package, as the kit's lockfile identifies it. */
  readonly archive: {
    /** Relative to the kit. */
    readonly file: string;
    readonly bytes: number;
    readonly sha256: string;
    /** The `integrity` pnpm records and verifies. */
    readonly sha512: string;
  };
}

/**
 * `target` with every symbolic link resolved, whether or not it exists, and
 * spelled as the file system holds it: where names ignore case, another
 * spelling of this repository is still this repository.
 */
function real(target: string): string {
  if (fs.existsSync(target)) return fs.realpathSync.native(target);
  const parent = path.dirname(target);
  if (parent === target) return target;
  return path.join(real(parent), path.basename(target));
}

/** Whether `target` is `directory` or beneath it. Both are {@link real}. */
function holds(directory: string, target: string): boolean {
  const between = path.relative(directory, target);
  return between.split(path.sep)[0] !== ".." && !path.isAbsolute(between);
}

/**
 * The workspace pnpm would work in if it ran in `directory`, which is empty
 * or not yet made: the one its environment names, or else the nearest
 * workspace file above.
 */
function workspaceAround(directory: string): string | undefined {
  const named =
    process.env.NPM_CONFIG_WORKSPACE_DIR ??
    process.env.npm_config_workspace_dir;
  if (named) return named;
  for (let above = path.dirname(directory); ; above = path.dirname(above)) {
    const found = workspaceFiles
      .map((name) => path.join(above, name))
      .find((file) => fs.existsSync(file));
    if (found) return found;
    if (above === path.dirname(above)) return undefined;
  }
}

/**
 * Each package a pnpm lockfile pins, with the resolution it pins it to.
 *
 * This reads the `packages` section as pnpm 10 writes it in lockfile 9.0: a
 * key at two spaces, then that package's `resolution` on one line. Anything
 * else there is refused, so no entry is passed over unread: what this returns
 * is every package the lockfile pins.
 */
export function pins(lockfile: string): Map<string, string> {
  const lines = lockfile.split("\n");
  const start = lines.indexOf("packages:");
  if (lines[0] !== "lockfileVersion: '9.0'" || start === -1)
    throw new Error("Expected a pnpm lockfile, version 9.0, with packages");
  const pinned = new Map<string, string>();
  for (let index = start + 1; index < lines.length; index++) {
    const line = lines[index]!;
    // Between entries, or a property of the entry above.
    if (line === "" || line.startsWith("    ")) continue;
    // The next section.
    if (!line.startsWith(" ")) break;
    const key = /^  (?:'(.+)'|([^\s'].*)):$/.exec(line);
    const name = key?.[1] ?? key?.[2];
    const resolution = /^    resolution: (\{integrity: .+\})$/.exec(
      lines[index + 1] ?? "",
    );
    if (!name || !resolution || pinned.has(name))
      throw new Error(
        `Line ${index + 1} of the lockfile is not a package entry this can read: ${line.trim()}`,
      );
    pinned.set(name, resolution[1]!);
  }
  return pinned;
}

/**
 * Makes the kit in `destination` and reports the archive it holds.
 *
 * The kit is an independent consumer only in an empty directory that neither
 * this repository nor any pnpm workspace contains, so anywhere else is
 * refused before anything is written:
 *
 * - Inside this repository, Node would resolve this workspace's
 *   `node_modules`.
 * - Inside any pnpm workspace, an install belongs to that workspace. The
 *   install here, and the reader's own afterwards, would change that
 *   workspace's `pnpm-lock.yaml`, and the kit would have no lockfile.
 */
export function createExampleKit(destination: string): ExampleKit {
  const directory = real(path.resolve(destination));
  if (holds(real(repository), directory))
    throw new Error(
      `The kit belongs outside this repository, where its only way to the package is the archive: ${directory}`,
    );
  const found = fs.lstatSync(directory, { throwIfNoEntry: false });
  if (found && !(found.isDirectory() && fs.readdirSync(directory).length === 0))
    throw new Error(`The kit needs an empty directory: ${directory}`);
  const workspace = workspaceAround(directory);
  if (workspace)
    throw new Error(
      `The kit belongs outside every pnpm workspace, where an install writes the kit's own lockfile. In ${directory}, pnpm would work in the workspace at ${workspace}`,
    );

  fs.cpSync(example, directory, {
    recursive: true,
    filter: (source) =>
      !generated.includes(path.relative(example, source).split(path.sep)[0]!),
  });

  const vendor = path.join(directory, "vendor");
  execFileSync(
    "pnpm",
    ["--filter", layout, "pack", "--pack-destination", vendor],
    { cwd: repository, stdio: ["ignore", "inherit", "inherit"] },
  );
  const file = `vendor/${fs.readdirSync(vendor).find((name) => name.endsWith(".tgz"))}`;
  const manifest = JSON.parse(
    fs.readFileSync(path.join(directory, "package.json"), "utf8"),
  );
  const wanted: string = manifest.dependencies[layout];
  if (wanted !== `file:./${file}`)
    throw new Error(
      `The example depends on ${wanted}, and the package packs as ${file}. Update examples/native-actions/package.json.`,
    );

  execFileSync("pnpm", ["install", "--lockfile-only"], {
    cwd: directory,
    stdio: ["ignore", "inherit", "inherit"],
  });
  const reviewed = pins(
    fs.readFileSync(path.join(repository, "pnpm-lock.yaml"), "utf8"),
  );
  const kit = pins(
    fs.readFileSync(path.join(directory, "pnpm-lock.yaml"), "utf8"),
  );
  const archive = fs.readFileSync(path.join(directory, file));
  const sha512 = `sha512-${createHash("sha512").update(archive).digest("base64")}`;
  // The archive's own entry, then the registry's.
  const packed = `${layout}@file:${file}`;
  if (!kit.get(packed)?.includes(sha512))
    throw new Error(`The kit's lockfile does not identify ${file}`);
  kit.delete(packed);
  if (kit.size === 0) throw new Error("The kit's lockfile pins no tools");
  for (const [name, resolution] of kit)
    if (reviewed.get(name) !== resolution)
      throw new Error(
        `The kit would pin ${name} to something this repository's pnpm-lock.yaml does not. Pin the example's tools to the versions the repository uses.`,
      );

  return {
    directory,
    archive: {
      file,
      bytes: archive.byteLength,
      sha256: createHash("sha256").update(archive).digest("hex"),
      sha512,
    },
  };
}

if (import.meta.main) {
  const destination = process.argv[2];
  if (!destination) {
    console.error(
      "Usage: pnpm example:kit <empty directory outside this repository and any pnpm workspace>",
    );
    process.exit(1);
  }
  let kit: ExampleKit;
  try {
    // pnpm runs a script from the package root; the path is the caller's.
    kit = createExampleKit(
      path.resolve(process.env.INIT_CWD ?? process.cwd(), destination),
    );
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  }
  console.log(`
${kit.directory}
  ${kit.archive.file}
    ${kit.archive.bytes} bytes
    sha256 ${kit.archive.sha256}
    ${kit.archive.sha512}

In that directory:
  pnpm install --frozen-lockfile
  pnpm check
  pnpm build
  pnpm start`);
}
