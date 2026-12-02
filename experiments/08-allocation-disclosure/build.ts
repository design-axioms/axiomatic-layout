// Builds the page as one standalone HTML file, creating its folder:
//   node experiments/08-allocation-disclosure/build.ts /path/to/sizing.html
// `pnpm docs:build` writes it into the site at studies/sizing/index.html.
import { build } from "esbuild";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { chapterRows } from "./chapter-rows.ts";

const directory = new URL("./", import.meta.url);
const output = process.argv[2];
if (!output) throw new Error("Pass a destination HTML file");

const bundle = async (file: string) => {
  const result = await build({
    entryPoints: [fileURLToPath(new URL(file, directory))],
    bundle: true,
    format: "esm",
    target: "es2024",
    write: false,
  });
  return result.outputFiles[0]!.text;
};
const [html, css, script] = await Promise.all([
  readFile(new URL("index.html", directory), "utf8"),
  bundle("study.css"),
  bundle("study.ts"),
]);
// Each placeholder in index.html is filled once. The chapter rows are
// written here, at build time; the page's script never creates them.
let page = html;
for (const [placeholder, content] of [
  ["<!-- chapter-rows -->", chapterRows()],
  ["<!-- styles -->", `<style>${css}</style>`],
  ["<!-- script -->", `<script type="module">${script}</script>`],
] as const) {
  if (!page.includes(placeholder))
    throw new Error(`index.html has no ${placeholder}`);
  page = page.replace(placeholder, () => content);
}
await mkdir(dirname(output), { recursive: true });
await writeFile(output, page);
