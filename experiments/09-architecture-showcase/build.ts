// Builds the Living Architecture Showcase as one standalone HTML file:
//   node experiments/09-architecture-showcase/build.ts /path/to/showcase.html
// `pnpm docs:build` writes it into the site at studies/showcase/index.html.
import { build } from "esbuild";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";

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

const [html, css, script] = await Promise.all([
  readFile(new URL("index.html", directory), "utf8"),
  bundle("showcase.css"),
  bundle("showcase.ts"),
]);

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
