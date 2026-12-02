// The example page exactly as a reader copies it: `examples/native-actions`,
// built in the isolated consumer from the installed archive.
import type { Locator, Page } from "@playwright/test";
import {
  arrangement,
  available,
  expect,
  keep,
  painted,
  rowWidth,
  test,
} from "./consumer.ts";

/** The application's group and its three actions. */
const authored = ".actions, .actions > :is(a, button)";

function example(page: Page) {
  return {
    slot: page.locator(".slot"),
    actions: page.getByRole("navigation", { name: "Session" }),
    session: page.getByRole("link", { name: "Open session" }),
    follow: page.getByRole("button", { name: "Follow" }),
    runs: page.getByRole("link", { name: "Other runs" }),
    state: page.getByRole("status"),
  };
}

/**
 * Follows `link` as the browser does and checks where that led: the section
 * the link names is the document's target, on screen. A URL that merely ends
 * with the fragment would not be enough.
 */
async function follows(
  page: Page,
  link: Locator,
  section: "session" | "runs",
  activate: () => Promise<void> = () => link.click(),
) {
  const reached = page.locator(`section#${section}:target`);
  await expect(reached).toHaveCount(0);
  await activate();
  await expect(reached).toBeInViewport();
}

test("the actions share a row exactly while they fit the slot, as the window narrows and widens", async ({
  page,
}) => {
  await page.goto("/index.html");
  const { slot, actions, session } = example(page);
  await painted(actions);
  const need = await rowWidth(actions);
  const maximumAvailable = Math.floor(await available(actions));

  // In a narrow window the slot follows the window. What the page and the
  // slot spend around the actions is measured there.
  await page.setViewportSize({ width: 300, height: 720 });
  await painted(actions);
  const around = 300 - (await available(actions));
  const at = async (width: number) => {
    await page.setViewportSize({ width: width + around, height: 720 });
    await painted(actions);
    expect(await available(actions)).toBeCloseTo(width, 3);
    return arrangement(actions);
  };
  const fits = Math.ceil(need);
  expect(await at(fits)).toBe("row");
  expect(await at(fits - 1)).toBe("column");
  expect(await at(fits)).toBe("row");
  expect(await at(fits - 120)).toBe("column");
  // The slot stops growing at 26rem, including padding, border and any
  // classic scrollbar gutter. A wider window cannot offer more than that.
  expect(await at(Math.min(fits + 40, maximumAvailable))).toBe("row");

  // Narrower than one action: the slot scrolls, and nothing is squeezed.
  const width = () =>
    session.evaluate((element) => element.getBoundingClientRect().width);
  const widest = await width();
  expect(await at(Math.floor(widest) - 20)).toBe("column");
  expect(
    await slot.evaluate((element) => element.scrollWidth - element.clientWidth),
  ).toBeGreaterThan(0);
  expect(await width()).toBe(widest);
});

test("focus, the Follow state and the elements themselves survive every rearrangement", async ({
  page,
  browserName,
}) => {
  await page.goto("/index.html");
  const { actions, session, follow, runs, state } = example(page);
  await painted(actions);
  const same = await keep(page, authored);
  const resize = async (width: number, expected: "row" | "column") => {
    await page.setViewportSize({ width, height: 720 });
    await painted(actions);
    expect(await arrangement(actions)).toBe(expected);
    expect(await same()).toBe(true);
  };
  expect(await arrangement(actions)).toBe("row");
  await expect(state).toHaveText("Not following");

  // From the keyboard, in the row.
  await follow.focus();
  await page.keyboard.press("Enter");
  await expect(follow).toHaveAttribute("aria-pressed", "true");
  await expect(state).toHaveText("Following");

  await resize(300, "column");
  await expect(follow).toBeFocused();
  await expect(follow).toHaveAttribute("aria-pressed", "true");
  await expect(state).toHaveText("Following");

  // The same listener still answers the keyboard and the pointer.
  await page.keyboard.press("Space");
  await expect(follow).toHaveAttribute("aria-pressed", "false");
  await expect(state).toHaveText("Not following");
  await follow.click();
  await expect(follow).toHaveAttribute("aria-pressed", "true");

  await resize(1280, "row");
  await expect(follow).toHaveAttribute("aria-pressed", "true");
  await expect(state).toHaveText("Following");

  // Keyboard order is the authored order in both arrangements. Safari on
  // macOS moves between links and buttons with Option-Tab by default.
  const next =
    browserName === "webkit" && process.platform === "darwin"
      ? "Alt+Tab"
      : "Tab";
  for (const [width, expected] of [
    [1280, "row"],
    [300, "column"],
  ] as const) {
    await resize(width, expected);
    await session.focus();
    await page.keyboard.press(next);
    await expect(follow).toBeFocused();
    await page.keyboard.press(next);
    await expect(runs).toBeFocused();
  }

  // Each link leads to its section, from the keyboard and the pointer.
  await session.focus();
  await follows(page, session, "session", () => page.keyboard.press("Enter"));
  await follows(page, runs, "runs");
  expect(await same()).toBe(true);
});

test("before the module runs, the same actions are a column that offers only what works", async ({
  page,
}) => {
  let run!: () => void;
  const held = new Promise<void>((resolve) => (run = resolve));
  await page.route("**/dist/main.js", async (route) => {
    await held;
    await route.continue();
  });
  await page.goto("/index.html", { waitUntil: "commit" });
  const { slot, actions, session, follow, runs, state } = example(page);

  await expect(runs).toBeVisible();
  await expect.poll(() => arrangement(actions)).toBe("column");
  const same = await keep(page, authored);
  for (const action of [session, follow, runs])
    await expect(action).toBeVisible();
  expect(
    await slot.evaluate((element) => element.scrollWidth - element.clientWidth),
  ).toBe(0);

  // Follow has no handler yet, and says so: a click on it changes nothing.
  await expect(follow).toBeDisabled();
  await follow.click({ force: true });
  await expect(follow).toHaveAttribute("aria-pressed", "false");
  await expect(state).toHaveText("Not following");
  // The links already lead where they say.
  await follows(page, session, "session");
  await follows(page, runs, "runs");

  // The module wires Follow, enables it, and gives the actions their row.
  run();
  await expect.poll(() => arrangement(actions)).toBe("row");
  expect(await same()).toBe(true);
  await expect(follow).toBeEnabled();
  await follow.click();
  await expect(follow).toHaveAttribute("aria-pressed", "true");
  await expect(state).toHaveText("Following");
});

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("the actions stay a column at any width, the links work and Follow stays disabled", async ({
    page,
  }) => {
    await page.goto("/index.html");
    const { slot, actions, session, follow, runs, state } = example(page);
    for (const width of [1280, 300]) {
      await page.setViewportSize({ width, height: 720 });
      for (const action of [session, follow, runs])
        await expect(action).toBeVisible();
      await expect.poll(() => arrangement(actions)).toBe("column");
      expect(
        await slot.evaluate(
          (element) => element.scrollWidth - element.clientWidth,
        ),
      ).toBe(0);
    }
    await expect(follow).toBeDisabled();
    await expect(follow).toHaveAttribute("aria-pressed", "false");
    await expect(state).toHaveText("Not following");
    await follows(page, session, "session");
    await follows(page, runs, "runs");
  });
});
