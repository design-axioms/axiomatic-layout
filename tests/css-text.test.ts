import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { test } from "node:test";
import { context, type BuildResult } from "esbuild";
import { cssText } from "../scripts/css-text.ts";

async function watching(initialChild: string) {
  const directory = await mkdtemp(
    path.join(os.tmpdir(), "axiomatic-css-watch-"),
  );
  const write = (name: string, content: string) =>
    writeFile(path.join(directory, name), content);
  await write(
    "entry.ts",
    'import css from "./parent.css"; export default css;',
  );
  await write("parent.css", '@import "./child.css";');
  await write("child.css", initialChild);
  const results: BuildResult[] = [];
  const build = await context({
    absWorkingDir: directory,
    entryPoints: ["entry.ts"],
    bundle: true,
    format: "esm",
    write: false,
    logLevel: "silent",
    plugins: [
      cssText,
      {
        name: "observe-builds",
        setup(builder) {
          builder.onEnd((result) => {
            results.push(result);
          });
        },
      },
    ],
  });
  await build.watch();
  return {
    write,
    count: () => results.length,
    async next(after: number, successful: boolean) {
      const deadline = Date.now() + 5_000;
      while (Date.now() < deadline) {
        const result = results
          .slice(after)
          .find((result) => (result.errors.length === 0) === successful);
        if (result) return result;
        await delay(20);
      }
      assert.fail(
        `No ${successful ? "successful" : "failed"} rebuild after ${after} builds`,
      );
    },
    async close() {
      await build.dispose();
      await rm(directory, { recursive: true, force: true });
    },
  };
}

for (const startsBroken of [false, true]) {
  test(`CSS watch recovers after an imported file fails${startsBroken ? " on the initial build" : " after a successful build"}`, async () => {
    const missing = '@import "./missing.css";';
    const watch = await watching(
      startsBroken ? missing : ".child { color: red; }",
    );
    try {
      await watch.next(0, !startsBroken);
      if (!startsBroken) {
        const before = watch.count();
        await watch.write("child.css", missing);
        await watch.next(before, false);
      }
      const failed = watch.count();
      await watch.write("child.css", ".child { color: blue; }");
      const repaired = await watch.next(failed, true);
      assert.match(repaired.outputFiles![0]!.text, /blue/);

      // Recovery must also work when the missing dependency appears, without
      // another edit to the stylesheet that imports it.
      const valid = watch.count();
      await watch.write("child.css", missing);
      await watch.next(valid, false);
      const absent = watch.count();
      await watch.write("missing.css", ".added { color: green; }");
      const added = await watch.next(absent, true);
      assert.match(added.outputFiles![0]!.text, /green/);
    } finally {
      await watch.close();
    }
  });
}
