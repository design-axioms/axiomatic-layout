import { expect, test } from "@playwright/test";
import { build } from "esbuild";

test("the controlled guide watches real Shelves, not Switcher copies, and releases them on edit", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (/ResizeObserver/.test(message.text())) errors.push(message.text());
  });
  const { outputFiles } = await build({
    stdin: {
      resolveDir: process.cwd(),
      contents: `import {mountComposition} from './documentation/components/source/primitives.ts';
        import {Shelf, Stack, Switcher} from './documentation/components/source/composition.ts';
        import './documentation/components/source/primitives.css';
        const leaf = {kind:'Text', text:'A long action label'};
        window.mounted = mountComposition(document.querySelector('main'), Switcher(Shelf(leaf, leaf), leaf));
        window.change = () => window.mounted.update(Stack(leaf));`,
    },
    bundle: true,
    write: false,
    outdir: "dist",
  });
  await page.setContent(`<main style="width:100px"></main>`);
  const watched = await page.evaluateHandle(() => {
    const targets = new Set<Element>();
    window.ResizeObserver = class extends ResizeObserver {
      override observe(el: Element, options?: ResizeObserverOptions) {
        targets.add(el);
        super.observe(el, options);
      }
      override unobserve(el: Element) {
        targets.delete(el);
        super.unobserve(el);
      }
    };
    return targets;
  });
  await page.addStyleTag({
    content: outputFiles.find((f) => f.path.endsWith(".css"))!.text,
  });
  await page.addScriptTag({
    content: outputFiles.find((f) => f.path.endsWith(".js"))!.text,
  });
  const real = page.locator('[data-kind="Shelf"]');
  const copy = page.locator('[data-axm-mechanical] [data-axm="Shelf"]');
  await expect(real).toHaveAttribute("tabindex", "0");
  await expect(copy).toHaveCount(1);
  await expect(copy).not.toHaveAttribute("tabindex");
  await expect(real).not.toHaveAttribute("role");
  await expect(real).not.toHaveAttribute("aria-label");
  expect(
    await watched.evaluate((targets) =>
      [...targets]
        .filter((el) => el.matches('[data-axm="Shelf"]'))
        .map((el) => el.getAttribute("data-kind")),
    ),
  ).toEqual(["Shelf"]);
  for (const width of [800, 100]) {
    await page
      .locator("main")
      .evaluate((el, width) => (el.style.width = `${width}px`), width);
    if (width === 100) await expect(real).toHaveAttribute("tabindex", "0");
    else await expect(real).not.toHaveAttribute("tabindex");
  }
  const old = await real.elementHandle();
  await page.evaluate(() => (window as unknown as { change(): void }).change());
  expect(await old.getAttribute("tabindex")).toBeNull();
  expect(await watched.evaluate((targets) => targets.size)).toBe(0);
  expect(errors).toEqual([]);
});
