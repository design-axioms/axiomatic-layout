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
    entryPoints: [
      "index.ts",
      "more.ts",
      "inline.ts",
      "scroll.ts",
      "scroll.css",
      "style.css",
      "more.css",
      "shell.css",
      "inline.css",
    ],
    absWorkingDir: path.join(root, "packages/layout"),
    bundle: true,
    splitting: true,
    format: "esm",
    write: false,
    outdir: "dist",
    chunkNames: "chunks/[name]-[hash]",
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
    element.setAttribute("data-axm", "Switcher");
    element.append(...members);
    return element;
  };
  const atom = () => {
    const element = document.createElement("button");
    element.setAttribute("data-axm-atom", "");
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
  assert.match(styles, /\[data-axm-arrangement="?row"?\]/);
  // The guide's: the controlled leaves and the requirement copy.
  assert.match(styles, /\[data-axm="?Heading"?\]/);
  assert.match(styles, /\[data-axm-mechanical="?requirement"?\]/);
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

test("the archive holds the public entries, More subpaths, and shared chunks without exposing internal files or retired experimental aliases", () => {
  const nonChunkFiles = candidate.files.filter(
    (file) => !file.startsWith("dist/chunks/"),
  );
  const chunkFiles = candidate.files.filter((file) =>
    file.startsWith("dist/chunks/"),
  );
  assert.deepEqual(nonChunkFiles, [
    "LICENSE-APACHE",
    "LICENSE-MIT",
    "README.md",
    "dist/index.d.ts",
    "dist/index.js",
    "dist/inline.css",
    "dist/inline.d.ts",
    "dist/inline.js",
    "dist/more.css",
    "dist/more.d.ts",
    "dist/more.js",
    "dist/scroll.css",
    "dist/scroll.d.ts",
    "dist/scroll.js",
    "dist/shell.css",
    "dist/style.css",
    "package.json",
    "style.d.css.ts",
  ]);
  assert.ok(chunkFiles.length >= 1, "expected shared dist/chunks/*.js entries");
  assert.equal(
    candidate.files.some((file) => file.includes("internal/")),
    false,
    "archive must not contain dist/internal/ files",
  );
  assert.equal(
    candidate.files.some((file) => file.includes("experimental/")),
    false,
    "archive must not contain retired experimental/ files",
  );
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
  assert.deepEqual(Object.keys(manifest.exports), [
    ".",
    "./style.css",
    "./scroll",
    "./scroll.css",
    "./shell.css",
    "./more",
    "./more.css",
    "./inline",
    "./inline.css",
  ]);
  for (const rel of [
    "dist/index.d.ts",
    "dist/more.d.ts",
    "dist/inline.d.ts",
    "dist/scroll.d.ts",
  ]) {
    const dts = fs.readFileSync(
      path.join(consumer, "node_modules/@design-axioms/layout", rel),
      "utf8",
    );
    assert.doesNotMatch(dts, /internal\//);
  }
  inConsumer(`
    import assert from "node:assert/strict";
    import { readFileSync } from "node:fs";
    import * as layout from "@design-axioms/layout";
    import * as more from "@design-axioms/layout/more";
    import * as inline from "@design-axioms/layout/inline";
    import * as scroll from "@design-axioms/layout/scroll";
    assert.deepEqual(Object.keys(layout).sort(), [
      "AxiomaticLayout",
      "AxiomaticScroll",
      "defineAxiomaticLayout",
      "defineAxiomaticScroll",
      "registerAuthoredComposition",
      "registerScrollable",
    ]);
    assert.equal(scroll.defineAxiomaticScroll(), false);
    for (const key of ["AxiomaticScroll", "defineAxiomaticScroll", "registerScrollable"]) assert.equal(layout[key], scroll[key]);
    assert.equal(layout.defineAxiomaticLayout(), false);
    assert.deepEqual(Object.keys(more).sort(), [
      "disclosingAttribute",
      "installMore",
      "partAttribute",
    ]);
    assert.deepEqual(Object.keys(inline).sort(), [
      "installInline",
    ]);
    for (const retired of [
      "@design-axioms/layout/experimental/more",
      "@design-axioms/layout/experimental/more.css",
    ]) {
      assert.throws(
        () => import.meta.resolve(retired),
        (err) => err.code === "ERR_PACKAGE_PATH_NOT_EXPORTED",
      );
    }
    const read = (specifier) =>
      readFileSync(new URL(import.meta.resolve(specifier)), "utf8");
    // Core entries keep More and Inline CSS out.
    for (const entry of ["@design-axioms/layout", "@design-axioms/layout/style.css"])
      assert.doesNotMatch(read(entry), /data-axm-more/);
    assert.doesNotMatch(read("@design-axioms/layout/style.css"), /data-axm-inline/);
    const styleCss = read("@design-axioms/layout/style.css");
    const scrollCss = read("@design-axioms/layout/scroll.css");
    assert.doesNotMatch(scrollCss, /@import|container-type/);
    for (const css of [styleCss, scrollCss]) {
      assert.match(css, /axiomatic-scroll/);
      assert.match(css, /forced-colors: active/);
    }
    assert.match(styleCss, /axiomatic-layout\\s*\\{/);
    assert.match(styleCss, /container-type:\\s*inline-size/);
    assert.match(styleCss, /var\\(--axm-gap,\\s*var\\(--axm-space,\\s*8px\\)\\)/);
    assert.match(
      styleCss,
      /:where\\(axiomatic-layout,\\s*\\[data-axm-atom="?container"?\\]\\)\\s*>\\s*\\*/,
    );
    assert.doesNotMatch(
      styleCss,
      /(?:^|[\\s}])axiomatic-layout\\s*\\{[^}]*--axm-start-measure-resolved/,
    );
    assert.match(styleCss, /@layer\\s+axm\\.layout\\s*\\{/);
    assert.match(styleCss, /@property\\s+--axm-divider-inset/);
    assert.match(styleCss, /:where\\(\\[data-axm-level="?1"?\\]\\)/);
    assert.match(styleCss, /\\[data-axm-attachment="?none"?\\]/);
    assert.match(styleCss, /\\[data-axm-attachment="?tight"?\\]/);
    assert.match(styleCss, /\\[data-axm-attachment="?related"?\\]/);
    assert.match(styleCss, /\\[data-axm-attachment="?distinct"?\\]/);
    assert.match(styleCss, /\\[data-axm-attachment="?section"?\\]/);
    for (const cssEntry of [
      "@design-axioms/layout/shell.css",
      "@design-axioms/layout/more.css",
      "@design-axioms/layout/inline.css",
    ]) {
      assert.match(read(cssEntry), /@layer\\s+axm\\.layout\\s*\\{/);
    }
    assert.match(styleCss, /\\[data-axm-divider="?row-only"?\\]/);
    assert.match(styleCss, /\\[data-axm-enclosure="?card"?\\]/);
    assert.match(styleCss, /\\[data-axm-readable-box\\]/);
    assert.match(styleCss, /--axm-start-measure/);
    assert.match(styleCss, /--axm-readable-measure/);
    assert.match(styleCss, /\\[data-axm="?PairList"?(?:\\s+i)?\\]/);
    assert.match(styleCss, /\\[data-axm-pairs-layout="?aligned"?\\]/);
    assert.match(styleCss, /\\[data-axm-pairs-layout="?stacked"?\\]/);
    assert.match(styleCss, /\\[data-axm-pair-row\\]/);
    assert.match(styleCss, /--axm-pair-key-track/);
    assert.match(styleCss, /--axm-value-min-measure/);
    assert.match(styleCss, /--axm-key-ceiling/);
    for (const entry of [
      "@design-axioms/layout",
      "@design-axioms/layout/style.css",
      "@design-axioms/layout/shell.css",
      "@design-axioms/layout/more",
      "@design-axioms/layout/more.css",
      "@design-axioms/layout/inline",
      "@design-axioms/layout/inline.css",
    ]) {
      assert.doesNotMatch(read(entry), /data-axiomatic|--axiomatic-/);
    }
    assert.equal(
      styleCss.match(/\\[data-axm-mechanical\\]\\s*\\{/g)?.length ?? 0,
      1,
      "style.css must include [data-axm-mechanical] exactly once",
    );
    const shellCss = read("@design-axioms/layout/shell.css");
    assert.doesNotMatch(shellCss, /@import/);
    assert.doesNotMatch(shellCss, /data-axm-more/);
    assert.doesNotMatch(
      shellCss,
      /data-axm="?(?:Stack|Shelf|Switcher|PairList)"?/,
    );
    assert.match(shellCss, /\\[data-axm-mechanical\\]/);
    assert.match(shellCss, /\\[data-axm-mechanical="?slot"?\\]/);
    assert.match(shellCss, /\\[data-axm="?Shell"?(?:\\s+i)?\\]/);
    assert.match(shellCss, /\\[data-axm-shell-region\\]/);
    const moreCss = read("@design-axioms/layout/more.css");
    assert.doesNotMatch(moreCss, /@import/);
    assert.doesNotMatch(moreCss, /\\[data-axm-more="?parking"?\\]/);
    assert.match(moreCss, /\\[data-axm-more="?slot"?\\]\\s+div/);
    const inlineCss = read("@design-axioms/layout/inline.css");
    assert.doesNotMatch(inlineCss, /@import/);
    assert.match(inlineCss, /\\[data-axm-mechanical\\]/);
    assert.match(inlineCss, /\\[data-axm-mechanical="?inline-ruler-clip"?\\]/);
    assert.match(inlineCss, /\\[data-axm-mechanical="?inline-ruler"?\\]/);
    assert.match(inlineCss, /\\[data-axm-mechanical="?inline-font"?\\]/);
    assert.match(inlineCss, /\\[data-axm="?InlineSwitcher"?(?:\\s+i)?\\]/);
    assert.match(inlineCss, /\\[data-axm-inline="?group"?\\]/);
    assert.match(inlineCss, /\\[data-axm-inline="?group"?\\]\\[hidden\\]/);
    assert.match(inlineCss, /\\[data-axm-inline="?source"?\\]/);
    assert.match(inlineCss, /\\[data-axm-inline-active\\]/);
    assert.match(inlineCss, /\\[data-axm-measuring="?flat"?\\]/);
    assert.match(inlineCss, /--axm-inline-indent/);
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

test("an independent application resolves the packed declarations and stylesheets", () => {
  fs.writeFileSync(
    path.join(consumer, "consumer.ts"),
    `
    import "@design-axioms/layout/style.css";
    import "@design-axioms/layout/more.css";
    import "@design-axioms/layout/inline.css";
    import "@design-axioms/layout/scroll.css";
    import { registerScrollable, type ScrollAxis } from "@design-axioms/layout/scroll";
    import {
      AxiomaticScroll,
      type ScrollableRegistration,
      AxiomaticLayout,
      defineAxiomaticLayout,
      registerAuthoredComposition,
    } from "@design-axioms/layout";
    import {
      disclosingAttribute,
      installMore,
      partAttribute,
      type More,
      type RowParts,
    } from "@design-axioms/layout/more";
    import {
      installInline,
      type InlineGroupReport,
      type InlineMode,
      type InlineOptions,
      type InlineRegistration,
      type InlineReport,
    } from "@design-axioms/layout/inline";
    const axis: ScrollAxis = "both";
    const scroll = new AxiomaticScroll();
    scroll.setAttribute("axis", axis);
    scroll.refresh();
    const port: ScrollableRegistration = registerScrollable(document.body);
    port.refresh();
    port.dispose();
    // @ts-expect-error Scroll behavior comes from computed CSS, not options.
    registerScrollable(document.body, { axis });
    const defined: boolean = defineAxiomaticLayout();
    void defined;
    const layoutBoundary: HTMLElement = new AxiomaticLayout();
    (layoutBoundary as AxiomaticLayout).refresh();
    const actions: { refresh(): void; dispose(): void } =
      registerAuthoredComposition(document.body);
    actions.refresh();
    actions.dispose();

    declare const row: HTMLElement;
    declare const trigger: HTMLButtonElement;
    declare const slot: HTMLElement;
    declare const gapMeasure: HTMLElement;
    declare const panel: HTMLElement;
    declare const members: readonly HTMLElement[];

    const panelParts: RowParts = { row, trigger, panel, members };
    const fullParts: RowParts = { row, trigger, panel, members, slot, gapMeasure };
    const panelMore: More = installMore(panelParts, [true]);
    const fullMore: More = installMore(fullParts);
    panelMore.whenDecided(() => {});
    fullMore.mark([false]);
    panelMore.dispose();
    fullMore.dispose();
    void partAttribute;
    void disclosingAttribute;

    const inlineMode: InlineMode = "proportional";
    const inlineOpts: InlineOptions = {
      mode: inlineMode,
      onUpdate: (report: InlineReport) => {
        const first: InlineGroupReport | undefined = report.groups[0];
        void first;
      },
    };
    const inlineReg: InlineRegistration = installInline(document.body, inlineOpts);
    inlineReg.refresh();
    inlineReg.dispose();

    // @ts-expect-error Retired subpath must not resolve.
    import "@design-axioms/layout/experimental/more";
    // @ts-expect-error Retired CSS subpath must not resolve.
    import "@design-axioms/layout/experimental/more.css";

    // The coordinator a registration uses is not the application's to choose.
    // @ts-expect-error
    registerAuthoredComposition(document.body, undefined);
    // @ts-expect-error
    installMore(panelParts, undefined, undefined);
    // Parking surface was retired from the public RowParts contract.
    // @ts-expect-error
    const retiredParking: RowParts = { row, trigger, parking: panel, members };
    void retiredParking;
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
    const atom = (tag) => element(tag, "data-axm-atom", "");
    const group = (kind, ...members) =>
      element("div", "data-axm", kind, ...members);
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
          .filter(([name]) => name.startsWith("data-axm"))
          .map(([name, value]) => [name, value]),
      );
    const authored = JSON.stringify(marks());
    const elements = tree(actions).length;

    const registration = registerAuthoredComposition(actions);
    const observer = Deliveries.created.at(-1);
    // Small actions, a 16px gap and a wide slot: every Switcher is a row.
    const within = (target, role) => {
      for (let each = target; each; each = each.parentElement)
        if (each.getAttribute("data-axm-mechanical") === role) return true;
      return false;
    };
    observer.deliver(
      ...[...observer.targets].map((target) =>
        target.hasAttribute("data-axm-atom")
          ? [target, 50, 20]
          : within(target, "ruler")
            ? [target, 16, 1]
            : within(target, "enclosure")
              ? [target, 0, 1]
              : [target, 1000, 0],
      ),
    );
    assert.equal(actions.getAttribute("data-axm-arrangement"), "row");

    const added = new Set(marks().map(([name, value]) => name + "=" + value));
    for (const expected of [
      "data-axm-level=3",
      "data-axm-mechanical=slot",
      "data-axm-mechanical=ruler",
      "data-axm-mechanical=enclosure",
    ])
      assert.ok(added.has(expected), expected);
    for (const mark of added) {
      const [name, value] = mark.split("=");
      const selector = value
        ? new RegExp(
            "\\\\[" + name + '=(?:"' + value + '"|' + value + ")(?:\\\\s+i)?\\\\]",
          )
        : new RegExp("\\\\[" + name + "\\\\]");
      assert.match(css, selector, mark + " has no rule in the packed stylesheet");
    }

    registration.dispose();
    assert.equal(JSON.stringify(marks()), authored);
    assert.equal(tree(actions).length, elements);
    assert.equal(observer.targets.size, 0);

    // PairList in the packed adapter: publishes D1 attributes and cleans up completely on dispose.
    const row = document.createElement("div");
    row.setAttribute("data-axm-pair-row", "");
    const dt = document.createElement("dt");
    const dd = document.createElement("dd");
    row.append(dt, dd);
    const pairList = element("dl", "data-axm", "PairList", row);
    document.body.append(pairList);
    const pairMarksBefore = JSON.stringify(
      tree(pairList).flatMap((each) =>
        [...each.attributes]
          .filter(([name]) => name.startsWith("data-axm"))
          .map(([name, value]) => [name, value]),
      ),
    );
    const pairReg = registerAuthoredComposition(pairList);
    observer.deliver(
      ...[...observer.targets].map((target) =>
        target === dt
          ? [target, 100, 20]
          : target.getAttribute("data-axm-ruler") === "ceiling"
            ? [target, 400, 1]
            : target.getAttribute("data-axm-ruler") === "value-min"
              ? [target, 200, 1]
              : within(target, "ruler")
                ? [target, 20, 1]
                : [target, 600, 0],
      ),
    );
    assert.equal(pairList.getAttribute("data-axm-pairs-layout"), "aligned");
    const pairAdded = new Set(
      tree(pairList).flatMap((each) =>
        [...each.attributes]
          .filter(([name]) => name.startsWith("data-axm"))
          .map(([name, value]) => name + "=" + value),
      ),
    );
    for (const expected of [
      "data-axm-level=1",
      "data-axm-pairs-layout=aligned",
      "data-axm-mechanical=slot",
      "data-axm-mechanical=ruler",
    ])
      assert.ok(pairAdded.has(expected), expected);
    pairReg.dispose();
    assert.equal(
      JSON.stringify(
        tree(pairList).flatMap((each) =>
          [...each.attributes]
            .filter(([name]) => name.startsWith("data-axm"))
            .map(([name, value]) => [name, value]),
        ),
      ),
      pairMarksBefore,
    );
    assert.equal(observer.targets.size, 0);
  `);
});

test("packed @design-axioms/layout and @design-axioms/layout/more share one coordinator, one claims ledger, and one container-depth registry", () => {
  inConsumer(`
    import assert from "node:assert/strict";
    import { registerAuthoredComposition } from "@design-axioms/layout";
    import { installMore, partAttribute } from "@design-axioms/layout/more";
    import { Deliveries, FakeDocument } from ${JSON.stringify(pathToFileURL(path.join(root, "tests/more-dom.ts")).href)};

    const domDepth = (el) => {
      let depth = 0;
      for (let each = el?.parentElement ?? null; each; each = each.parentElement) depth++;
      return depth;
    };

    const document = new FakeDocument();
    const switcher = document.createElement("div");
    switcher.setAttribute("data-axm", "Switcher");
    const s1 = document.createElement("a");
    s1.setAttribute("data-axm-atom", "");
    const s2 = document.createElement("button");
    s2.setAttribute("data-axm-atom", "");
    switcher.append(s1, s2);

    const row = document.createElement("nav");
    const m1 = document.createElement("a");
    const m2 = document.createElement("a");
    const trigger = document.createElement("button");
    const panel = document.createElement("div");
    panel.setAttribute("popover", "auto");
    const slot = document.createElement("span");
    const gapMeasure = document.createElement("span");
    gapMeasure.append(document.createElement("span"), document.createElement("span"));
    row.append(m1, m2, trigger, panel, slot, gapMeasure);
    document.body.append(switcher, row);

    const before = Deliveries.created.length;
    const composition = registerAuthoredComposition(switcher);
    const more = installMore({
      row: row,
      trigger: trigger,
      panel: panel,
      members: [m1, m2],
      slot: slot,
      gapMeasure: gapMeasure,
    });
    assert.equal(
      Deliveries.created.length,
      before + 1,
      "both entrypoints share one ResizeObserver coordinator",
    );

    assert.throws(
      () => {
        for (const child of [m1, m2, trigger, panel, slot, gapMeasure])
          child.setAttribute("data-axm-atom", "");
        row.setAttribute("data-axm", "Shelf");
        registerAuthoredComposition(row);
      },
      /already belongs to a More row/,
    );
    more.dispose();
    row.setAttribute("data-axm", "Shelf");
    for (const child of [m1, m2, trigger, panel, slot, gapMeasure])
      child.setAttribute("data-axm-atom", "");
    const shelf = registerAuthoredComposition(row);
    assert.throws(
      () =>
        installMore({
          row: row,
          trigger: trigger,
          panel: panel,
          members: [m1, m2],
          slot: slot,
          gapMeasure: gapMeasure,
        }),
      /already belongs to/,
    );

    shelf.dispose();
    composition.dispose();

    // Shared ContainerHost depth registry across packed core and More entrypoints:
    const outer = document.createElement("div");
    outer.setAttribute("data-axm", "Switcher");
    const inner = document.createElement("div");
    inner.setAttribute("data-axm", "Switcher");
    const container = document.createElement("div");
    container.setAttribute("data-axm-atom", "container");
    let deepBranch = document.createElement("a");
    deepBranch.setAttribute("data-axm-atom", "");
    for (let i = 0; i < 4; i++) {
      const stack = document.createElement("div");
      stack.setAttribute("data-axm", "Stack");
      stack.append(deepBranch);
      deepBranch = stack;
    }

    const nestedRow = document.createElement("nav");
    const nm1 = document.createElement("a");
    const nm2 = document.createElement("a");
    const nestedTrigger = document.createElement("button");
    const nestedPanel = document.createElement("div");
    nestedPanel.setAttribute("popover", "auto");
    nestedRow.append(nm1, nm2, nestedTrigger, nestedPanel);
    container.append(nestedRow);
    inner.append(container);
    outer.append(inner, deepBranch);
    document.body.append(outer);

    const nestedComp = registerAuthoredComposition(outer);
    const nestedMore = installMore({
      row: nestedRow,
      trigger: nestedTrigger,
      panel: nestedPanel,
      members: [nm1, nm2],
    });
    const observer = Deliveries.created.at(-1);
    const innerSlotHolder = inner.children.find(
      (c) => c.getAttribute("data-axm-mechanical") === "slot",
    );
    const innerSlotTarget = innerSlotHolder.querySelectorAll("*").at(-1) ?? innerSlotHolder;
    const moreSlotHolder = nestedRow.children.find(
      (c) => c.getAttribute(partAttribute) === "slot",
    );
    const moreSlotTarget = [...observer.targets].find(
      (t) => t === moreSlotHolder || moreSlotHolder.contains(t),
    );
    assert.equal(moreSlotHolder.children.length, 1, "expected multi-level slot padding");
    assert.ok(
      domDepth(moreSlotTarget) > domDepth(innerSlotTarget),
      "packed entrypoints share one ContainerHost registry",
    );
    nestedComp.dispose();
    assert.equal(moreSlotHolder.children.length, 0, "expected unpadding after composition dispose");
    nestedMore.dispose();
  `);
});
