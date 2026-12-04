import { readFile } from "node:fs/promises";
import { dirname, isAbsolute, resolve } from "node:path";
import { build, type BuildFailure, type Plugin } from "esbuild";

/**
 * Loads a stylesheet as the text a component places in its shadow root.
 * Stylesheet imports are bundled before embedding. Stylesheets without an
 * import are embedded as written.
 */
export const cssText: Plugin = {
  name: "css-text",
  setup(builder) {
    builder.onLoad({ filter: /\.css$/ }, async ({ path }) => {
      const source = await readFile(path, "utf8");
      if (!source.includes("@import"))
        return { contents: source, loader: "text" };

      // A failed nested build has no metafile. Keep the dependencies seen on
      // the way to the failure, so repairing an imported stylesheet or adding
      // its missing import can trigger the outer watcher again.
      const files = new Set([path]);
      const directories = new Set([dirname(path)]);
      const dependencies: Plugin = {
        name: "css-text-dependencies",
        setup(css) {
          css.onResolve({ filter: /.*/ }, (args) => {
            if (args.resolveDir) directories.add(args.resolveDir);
            if (isAbsolute(args.path) || args.path.startsWith(".")) {
              const candidate = resolve(args.resolveDir, args.path);
              files.add(candidate);
              directories.add(dirname(candidate));
            }
            return undefined;
          });
          css.onLoad({ filter: /.*/, namespace: "file" }, (args) => {
            files.add(args.path);
            directories.add(dirname(args.path));
            return undefined;
          });
        },
      };
      try {
        const bundled = await build({
          entryPoints: [path],
          bundle: true,
          write: false,
          logLevel: "silent",
          plugins: [dependencies],
        });
        return {
          contents: bundled.outputFiles[0]!.text,
          loader: "text",
          warnings: bundled.warnings,
          watchFiles: [...files],
          watchDirs: [...directories],
        };
      } catch (error) {
        const failure = error as BuildFailure;
        if (!Array.isArray(failure.errors) || !Array.isArray(failure.warnings))
          throw error;
        return {
          errors: failure.errors,
          warnings: failure.warnings,
          watchFiles: [...files],
          watchDirs: [...directories],
        };
      }
    });
  },
};
