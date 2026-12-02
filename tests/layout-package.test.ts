import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { after, before, test } from "node:test";
import { pathToFileURL } from "node:url";
import { build } from "esbuild";
import { registerAuthoredComposition as registerThroughGuide } from "../documentation/components/source/authored-elements.ts";
import { registerAuthoredComposition as registerThroughEntry } from "../packages/layout/index.ts";
import { cssText } from "../scripts/css-text.ts";
import {
  createCandidate,
  rehearse,
  type Candidate,
} from "../scripts/release.ts";
import { Deliveries, FakeDocument, type FakeElement } from "./more-dom.ts";

const root = path.resolve(import.meta.dirname, "..");

// ---- Ownership, from the sources -------------------------------------------

test("the package is built only from its own sources", async () => {
  const result = await build({
    entryPoints: ["index.ts", "style.css"],
    absWorkingDir: path.join(root, "packages/layout"),
    bundle: true,
    write: false,
    outdir: "dist",
    metafile: true,
    logLevel: "silent",
  });
  const packageRoot = path.join(root, "packages/layout");
  const inputs = Object.keys(result.metafile.inputs);
  assert.ok(inputs.length > 0);
  for (const input of inputs) {
    const relative = path.relative(
      packageRoot,
      path.resolve(packageRoot, input),
    );
    assert.ok(
      relative !== ".." &&
        !relative.startsWith(`..${path.sep}`) &&
        !path.isAbsolute(relative),
      `Implementation input is outside the package: ${input}`,
    );
  }
});

test("the guide's path and the package entry are one adapter, with one observer and one record of ownership", () => {
  const document = new FakeDocument();
  const group = (...members: FakeElement[]) => {
    const element = document.createElement("div");
    element.setAttribute("data-axiomatic", "Switcher");
    element.append(...members);
    return element;
  };
  const atom = () => {
    const element = document.createElement("button");
    element.setAttribute("data-axiomatic-atom", "");
    return element;
  };
  const nested = group(atom(), atom());
  const card = group(atom(), nested);
  const rail = group(atom(), atom());
  document.body.append(card, rail);
  const as = (element: FakeElement) => element as unknown as HTMLElement;

  const observers = Deliveries.created.length;
  const throughEntry = registerThroughEntry(as(card));
  const throughGuide = registerThroughGuide(as(rail));
  assert.equal(Deliveries.created.length, observers + 1);

  assert.throws(
    () => registerThroughGuide(as(nested)),
    /already belongs to another authored composition/,
  );
  throughEntry.dispose();
  registerThroughGuide(as(nested)).dispose();
  throughGuide.dispose();
});

test("a guide stylesheet embedded as text carries the package geometry it imports", async () => {
  const source = path.join(root, "documentation/components/source");
  const result = await build({
    stdin: {
      contents: `import styles from "./primitives.css"; export default styles;`,
      resolveDir: source,
    },
    bundle: true,
    write: false,
    format: "esm",
    plugins: [cssText],
    logLevel: "silent",
  });
  const module = await import(
    `data:text/javascript,${encodeURIComponent(result.outputFiles[0]!.text)}`
  );
  const styles: string = module.default;
  // The embedded stylesheet carries its imported rules.
  assert.doesNotMatch(styles, /@import/);
  // The package's: a Switcher's published arrangement.
  assert.match(styles, /\[data-axiomatic-arrangement="?row"?\]/);
  // The guide's: the controlled leaves and the requirement copy.
  assert.match(styles, /\[data-axiomatic="?Heading"?\]/);
  assert.match(styles, /\[data-axiomatic-mechanical="?requirement"?\]/);
});

// ---- The archive, as an independent application receives it ----------------

let consumer: string;
/** What this checkout packs for a release, which is what is installed here. */
let candidate: Candidate;

before(() => {
  consumer = fs.mkdtempSync(
    path.join(os.tmpdir(), "axiomatic-layout-consumer-"),
  );
  candidate = createCandidate(path.join(consumer, "candidate"));
  fs.writeFileSync(
    path.join(consumer, "package.json"),
    JSON.stringify({
      private: true,
      type: "module",
      dependencies: {
        "@design-axioms/layout": `file:${path.relative(consumer, candidate.archive)}`,
      },
    }),
  );
  execFileSync("pnpm", ["install", "--offline", "--ignore-scripts"], {
    cwd: consumer,
  });
});
after(() => fs.rmSync(consumer, { recursive: true, force: true }));

/** Runs a module in the consumer's directory, where the only way to the
 * package is its installed archive. */
function inConsumer(source: string) {
  execFileSync(process.execPath, ["--input-type=module", "--eval", source], {
    cwd: consumer,
    stdio: ["ignore", "inherit", "inherit"],
  });
}

test("the archive holds the two public entries and nothing internal", () => {
  assert.deepEqual(candidate.files, [
    "LICENSE-APACHE",
    "LICENSE-MIT",
    "README.md",
    "dist/index.d.ts",
    "dist/index.js",
    "dist/style.css",
    "package.json",
    "style.d.css.ts",
  ]);
  const manifest = JSON.parse(
    fs.readFileSync(
      path.join(consumer, "node_modules/@design-axioms/layout/package.json"),
      "utf8",
    ),
  );
  assert.equal(manifest.license, "(MIT OR Apache-2.0)");
  for (const name of ["LICENSE-MIT", "LICENSE-APACHE"]) {
    assert.equal(
      fs.readFileSync(
        path.join(consumer, "node_modules/@design-axioms/layout", name),
        "utf8",
      ),
      fs.readFileSync(path.join(root, name), "utf8"),
      `The installed package preserves ${name}`,
    );
  }
  assert.deepEqual(Object.keys(manifest.exports), [".", "./style.css"]);
  inConsumer(`
    import assert from "node:assert/strict";
    import { readFileSync } from "node:fs";
    import * as layout from "@design-axioms/layout";
    assert.deepEqual(Object.keys(layout), ["registerAuthoredComposition"]);
    const read = (specifier) =>
      readFileSync(new URL(import.meta.resolve(specifier)), "utf8");
    // More stays internal: neither entry carries its controller or rules.
    for (const entry of ["@design-axioms/layout", "@design-axioms/layout/style.css"])
      assert.doesNotMatch(read(entry), /data-axiomatic-more/);
  `);
});

test("the archive a publication hands to npm is the candidate's, and a repeat pack in this environment matches", () => {
  // release-plan's publication packs the package again. The rehearsal is
  // npm's own reading of that second archive, compared with the candidate.
  assert.match(
    rehearse(candidate),
    new RegExp(`with tag ${candidate.tag} and public access$`),
  );
  assert.throws(
    () => rehearse({ ...candidate, integrity: "sha512-another" }),
    /reads the published archive's hash/,
  );

  // Repeatability in this environment does not establish that independent
  // runners or platforms pack identical bytes. A release keeps its own archive.
  const again = createCandidate(path.join(consumer, "packed again"));
  assert.equal(again.sha256, candidate.sha256);

  // The example names the archive it installs, so it follows the version.
  const example = JSON.parse(
    fs.readFileSync(
      path.join(root, "examples/native-actions/package.json"),
      "utf8",
    ),
  );
  assert.equal(
    example.dependencies[candidate.name],
    `file:./vendor/${path.basename(candidate.archive)}`,
  );
});

test("an independent application resolves the packed declarations and stylesheet", () => {
  fs.writeFileSync(
    path.join(consumer, "consumer.ts"),
    `
    import "@design-axioms/layout/style.css";
    import { registerAuthoredComposition } from "@design-axioms/layout";
    const actions: { refresh(): void; dispose(): void } =
      registerAuthoredComposition(document.body);
    actions.refresh();
    actions.dispose();
    // The coordinator a registration uses is not the application's to choose.
    // @ts-expect-error
    registerAuthoredComposition(document.body, undefined);
  `,
  );
  execFileSync(
    "pnpm",
    [
      "exec",
      "tsc",
      "--noEmit",
      "--strict",
      "--module",
      "NodeNext",
      "--noUncheckedSideEffectImports",
      "--target",
      "ES2024",
      "--ignoreConfig",
      path.join(consumer, "consumer.ts"),
    ],
    { cwd: root, stdio: ["ignore", "inherit", "inherit"] },
  );
});

test("the packed stylesheet styles everything the packed adapter adds, and disposal removes it", () => {
  inConsumer(`
    import assert from "node:assert/strict";
    import { readFileSync } from "node:fs";
    import { registerAuthoredComposition } from "@design-axioms/layout";
    import { Deliveries, FakeDocument } from ${JSON.stringify(pathToFileURL(path.join(root, "tests/more-dom.ts")).href)};

    const css = readFileSync(
      new URL(import.meta.resolve("@design-axioms/layout/style.css")),
      "utf8",
    );
    // The stylesheet is complete in itself.
    assert.doesNotMatch(css, /@import/);

    const document = new FakeDocument();
    const element = (tag, name, value, ...members) => {
      const made = document.createElement(tag);
      made.setAttribute(name, value);
      made.append(...members);
      return made;
    };
    const atom = (tag) => element(tag, "data-axiomatic-atom", "");
    const group = (kind, ...members) =>
      element("div", "data-axiomatic", kind, ...members);
    // Every kind of group, at every spacing level, with a nested Switcher.
    const actions = group(
      "Switcher",
      atom("a"),
      group("Shelf", group("Stack", atom("a"), atom("a")), atom("button")),
      group("Switcher", atom("a"), atom("button")),
    );
    document.body.append(actions);
    const tree = (from) => [from, ...from.children.flatMap(tree)];
    const marks = () =>
      tree(actions).flatMap((each) =>
        [...each.attributes]
          .filter(([name]) => name.startsWith("data-axiomatic"))
          .map(([name, value]) => [name, value]),
      );
    const authored = JSON.stringify(marks());
    const elements = tree(actions).length;

    const registration = registerAuthoredComposition(actions);
    const observer = Deliveries.created.at(-1);
    // Small actions, a 16px gap and a wide slot: every Switcher is a row.
    const within = (target, role) => {
      for (let each = target; each; each = each.parentElement)
        if (each.getAttribute("data-axiomatic-mechanical") === role) return true;
      return false;
    };
    observer.deliver(
      ...[...observer.targets].map((target) =>
        target.hasAttribute("data-axiomatic-atom")
          ? [target, 50, 20]
          : within(target, "ruler")
            ? [target, 16, 1]
            : [target, 1000, 0],
      ),
    );
    assert.equal(actions.getAttribute("data-axiomatic-arrangement"), "row");

    const added = new Set(marks().map(([name, value]) => name + "=" + value));
    for (const expected of [
      "data-axiomatic-level=3",
      "data-axiomatic-mechanical=slot",
      "data-axiomatic-mechanical=ruler",
    ])
      assert.ok(added.has(expected), expected);
    for (const mark of added) {
      const [name, value] = mark.split("=");
      const selector = value
        ? new RegExp("\\\\[" + name + '=(?:"' + value + '"|' + value + ")\\\\]")
        : new RegExp("\\\\[" + name + "\\\\]");
      assert.match(css, selector, mark + " has no rule in the packed stylesheet");
    }

    registration.dispose();
    assert.equal(JSON.stringify(marks()), authored);
    assert.equal(tree(actions).length, elements);
    assert.equal(observer.targets.size, 0);
  `);
});
