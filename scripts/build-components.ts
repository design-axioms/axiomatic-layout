import { writeFile, readdir, readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { build, context } from "esbuild";
import type { BuildOptions } from "esbuild";
import { compositionTokens } from "./composition-theme.ts";
import { axiomaticColorCSS, colorPolarityCSS } from "./color-css.ts";
import { cssText } from "./css-text.ts";

export async function buildComponents(watch = false) {
  const sample = compositionTokens('Stack(Text("content"))')[0]!;
  const primitive = sample.find((token) => token.content === "Stack")!;
  const string = sample.find((token) => token.content.includes("content"))!;
  const rule = (name: string, token: typeof primitive) =>
    `.token.${name}{--shiki-light:${token.variants.light!.color};--shiki-dark:${token.variants.dark!.color}}`;
  await writeFile(
    "documentation/components/source/composition-palette.generated.css",
    "/* Generated from reader-compatible Shiki GitHub themes. */\n" +
      rule("primitive", primitive) +
      "\n" +
      rule("string", string) +
      "\n",
  );
  await writeFile(
    "documentation/playground/color.generated.css",
    "/* Generated from @design-axioms/color. Do not edit. */\n" +
      axiomaticColorCSS() +
      colorPolarityCSS,
  );
  const options: BuildOptions = {
    entryPoints: ["documentation/components/source/layout-examples.ts"],
    outfile: "documentation/components/layout-examples.js",
    bundle: true,
    format: "esm",
    platform: "browser",
    target: "es2024",
    minify: true,
    legalComments: "linked",
    plugins: [
      cssText,
      {
        name: "component-revision",
        setup(builder) {
          builder.onResolve({ filter: /^axiomatic:revision$/ }, () => ({
            path: "revision",
            namespace: "axiomatic",
          }));
          builder.onLoad({ filter: /.*/, namespace: "axiomatic" }, async () => {
            // Package-owned runtime changes must also refresh the live guide.
            const dirs = [
              "documentation/components/source",
              "packages/layout/internal",
            ];
            const files: string[] = [];
            const hash = createHash("sha256");
            for (const dir of dirs) {
              for (const name of (await readdir(dir)).sort()) {
                const path = `${dir}/${name}`;
                files.push(path);
                hash.update(path);
                hash.update(await readFile(path));
              }
            }
            const marker = `axiomatic-revision:${hash.digest("hex").slice(0, 16)}`;
            return {
              contents: `export const revision=${JSON.stringify(marker)};`,
              loader: "js",
              watchFiles: files,
              watchDirs: dirs,
            };
          });
        },
      },
    ],
  };
  if (watch) {
    const watcher = await context(options);
    await watcher.watch();
    return watcher;
  }
  await build(options);
  return undefined;
}
if (import.meta.main) await buildComponents(process.argv.includes("--watch"));
