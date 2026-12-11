// Builds the Living Architecture Showcase as one standalone HTML file:
//   node experiments/09-architecture-showcase/build.ts /path/to/showcase.html
// `pnpm docs:build` writes it into the site at studies/showcase/index.html.
import { build } from "esbuild";
import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  axiomaticColorCSS,
  colorPolarityCSS,
  geistFontFaces,
  wrapInLayer,
} from "../../scripts/color-css.ts";

const directory = new URL("./", import.meta.url);
const output = process.argv[2];
if (!output) throw new Error("Pass a destination HTML file");

const bundle = async (file: string): Promise<string> => {
  const result = await build({
    entryPoints: [fileURLToPath(new URL(file, directory))],
    bundle: true,
    format: "esm",
    target: "es2024",
    write: false,
  });
  return result.outputFiles[0]!.text;
};

const bundleLayoutCss = async (): Promise<string> => {
  const result = await build({
    stdin: {
      contents: [
        '@import "../../packages/layout/style.css";',
        '@import "../../packages/layout/more.css";',
        '@import "../../packages/layout/inline.css";',
      ].join("\n"),
      resolveDir: fileURLToPath(directory),
      loader: "css",
    },
    bundle: true,
    write: false,
  });
  return result.outputFiles[0]!.text;
};

const [html, layoutCss, showcaseCss, script] = await Promise.all([
  readFile(new URL("index.html", directory), "utf8"),
  bundleLayoutCss(),
  bundle("showcase.css"),
  bundle("showcase.ts"),
]);

// Include relative Geist @font-face declarations when building into the docs site
// where Typebook has already emitted `_reader/fonts/Geist-Variable.woff2`.
const fontsDir = resolve(dirname(output), "../../_reader/fonts");
const fontCss = existsSync(resolve(fontsDir, "Geist-Variable.woff2"))
  ? geistFontFaces("../../_reader/fonts")
  : "";

const css = [
  axiomaticColorCSS(),
  fontCss,
  wrapInLayer("axm.layout", layoutCss),
  colorPolarityCSS,
  wrapInLayer("lab.base", showcaseCss),
].join("\n");

let page = html;
for (const [placeholder, content] of [
  ["<!-- styles -->", `<style>${css}</style>`],
  ["<!-- script -->", `<script type="module">${script}</script>`],
] as const) {
  if (!page.includes(placeholder)) {
    throw new Error(`index.html has no ${placeholder}`);
  }
  page = page.replace(placeholder, () => content);
}

await mkdir(dirname(output), { recursive: true });
await writeFile(output, page);
