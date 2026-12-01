import { build } from "esbuild";
import { createHash } from "node:crypto";
import { copyFile, mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const project = resolve(process.argv[2] ?? join(here, "../../.."));
const output = resolve(process.argv[3] ?? join(project, ".local/more-browser"));
await mkdir(output, { recursive: true });
const result = await build({
  entryPoints: {
    fixture: join(here, "fixture.ts"),
    layout: join(project, "packages/layout/style.css"),
    more: join(project, "packages/layout/internal/more.css"),
  },
  outdir: output,
  bundle: true,
  format: "esm",
  target: "es2024",
  metafile: true,
  plugins: [
    {
      name: "selected-project",
      setup(builder) {
        builder.onResolve(
          { filter: /^\.\.\/\.\.\/\.\.\/packages\// },
          (args) => ({
            path: resolve(project, args.path.slice("../../../".length)),
          }),
        );
      },
    },
  ],
});
const hashes: Record<string, string> = {};
for (const input of Object.keys(result.metafile.inputs)) {
  const absolute = resolve(input);
  hashes[relative(project, absolute)] = createHash("sha256")
    .update(await readFile(absolute))
    .digest("hex");
}
await writeFile(
  join(output, "build.json"),
  JSON.stringify({ hashes, metafile: result.metafile }, null, 2),
);
await copyFile(join(here, "index.html"), join(output, "index.html"));
console.log(output);
