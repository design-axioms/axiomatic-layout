import {
  test as base,
  expect,
  type Locator,
  type Page,
} from "@playwright/test";
import fs from "node:fs";
import http from "node:http";
import type { AddressInfo } from "node:net";
import path from "node:path";

/**
 * The isolated consumer: a copy of `examples/native-actions` with the packed
 * archive installed, plus `tests/consumer/fixture` as `qualification/`.
 * `consumer.setup.ts` fills it before any browser project runs.
 */
export const consumer = process.env.AXIOMATIC_CONSUMER!;

const types: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
};

export const test = base.extend<{ problems: string[] }, { origin: string }>({
  /** Serves the consumer's files as they are on disk. */
  origin: [
    async ({}, use) => {
      const server = http.createServer((request, response) => {
        const { pathname } = new URL(request.url!, "http://consumer");
        const file = path.join(consumer, path.normalize(pathname));
        fs.readFile(file, (error, body) => {
          if (error) return void response.writeHead(404).end();
          response.writeHead(200, {
            "content-type": types[path.extname(file)] ?? "text/plain",
            "cache-control": "no-store",
          });
          response.end(body);
        });
      });
      await new Promise<void>((ready) => server.listen(0, "127.0.0.1", ready));
      const { port } = server.address() as AddressInfo;
      await use(`http://127.0.0.1:${port}`);
      server.close();
    },
    { scope: "worker" },
  ],
  baseURL: async ({ origin }, use) => use(origin),
  /** Everything the browser reported as wrong. Every test ends with none. */
  problems: [
    async ({ page }, use) => {
      const problems: string[] = [];
      page.on("pageerror", (error) => problems.push(`error: ${error.message}`));
      page.on("console", (message) => {
        if (message.type() === "error" || /ResizeObserver/.test(message.text()))
          problems.push(`console: ${message.text()}`);
      });
      page.on("requestfailed", (request) =>
        problems.push(`failed: ${request.url()}`),
      );
      page.on("response", (response) => {
        if (response.status() >= 400)
          problems.push(`${response.status()}: ${response.url()}`);
      });
      await use(problems);
      expect(problems).toEqual([]);
    },
    { auto: true },
  ],
});
export { expect };

/**
 * Holds the elements that match `selector`, to ask later whether the page
 * still has exactly those elements in that order.
 */
export async function keep(page: Page, selector: string) {
  const kept = await page.evaluateHandle(
    (selector) => [...document.querySelectorAll(selector)],
    selector,
  );
  return () =>
    kept.evaluate((before, selector) => {
      const now = [...document.querySelectorAll(selector)];
      return (
        before.length > 0 &&
        now.length === before.length &&
        now.every((element, index) => element === before[index])
      );
    }, selector);
}

/** A group's members: the groups and atoms the application authored. */
export const members = ":scope > :is([data-axiomatic], [data-axiomatic-atom])";

export interface Box {
  readonly left: number;
  readonly right: number;
  readonly top: number;
  readonly bottom: number;
}

/** The boxes of the group's rendered members, in authored order. */
export function boxes(group: Locator): Promise<Box[]> {
  return group.locator(members).evaluateAll((elements) =>
    elements
      .map((element) => element.getBoundingClientRect())
      .filter((box) => box.width > 0 || box.height > 0)
      .map(({ left, right, top, bottom }) => ({ left, right, top, bottom })),
  );
}

/**
 * How the group's rendered members sit, read from where they are on the
 * page: a `row` when each starts beside the one before it, a `column` when
 * each starts beneath the one before it.
 */
export async function arrangement(
  group: Locator,
): Promise<"row" | "column" | "neither"> {
  const found = await boxes(group);
  const each = (follows: (box: Box, previous: Box) => boolean) =>
    found.every((box, index) => index === 0 || follows(box, found[index - 1]!));
  if (found.length < 2) return "neither";
  if (each((box, previous) => box.left >= previous.right)) return "row";
  if (each((box, previous) => box.top >= previous.bottom)) return "column";
  return "neither";
}

/**
 * The width the group's row takes: its members at their own widths with the
 * row's gaps between them. Read while the group is a row.
 */
export async function rowWidth(group: Locator): Promise<number> {
  expect(await arrangement(group)).toBe("row");
  const found = await boxes(group);
  return found.at(-1)!.right - found[0]!.left;
}

/** The group's content-box width: what it has available for a row. */
export function available(group: Locator): Promise<number> {
  return group.evaluate((element) => {
    const style = getComputedStyle(element);
    return (
      element.getBoundingClientRect().width -
      parseFloat(style.borderLeftWidth) -
      parseFloat(style.borderRightWidth) -
      parseFloat(style.paddingLeft) -
      parseFloat(style.paddingRight)
    );
  });
}

/** Waits until the browser has laid out and painted the last change. */
export function painted(target: Locator): Promise<void> {
  return target.evaluate(
    () =>
      new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      ),
  );
}

/**
 * Gives `group` exactly `width` pixels to arrange in by sizing `host`, the
 * element that decides its available width. Whatever lies between the two
 * boxes is measured: padding, borders and any scrollbar gutter.
 */
export async function offer(host: Locator, group: Locator, width: number) {
  const around =
    (await host.evaluate((element) => element.getBoundingClientRect().width)) -
    (await available(group));
  await host.evaluate((element, inline) => {
    (element as HTMLElement).style.inlineSize = `${inline}px`;
  }, width + around);
  await painted(group);
}
