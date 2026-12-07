// The fixture page (`tests/consumer/fixture`), built in the isolated consumer
// from the installed archive: compositions the small example does not have.
import type { Locator, Page } from "@playwright/test";
import {
  arrangement,
  boxes,
  expect,
  keep,
  members,
  offer,
  painted,
  rowWidth,
  test,
} from "./consumer.ts";

interface Registration {
  refresh(): void;
  dispose(): void;
}
declare global {
  interface Window {
    /** What `fixture/fixture.ts` offers the checks. */
    qualification: {
      authored: string;
      register(root: HTMLElement): Registration;
      nested: Registration;
      shadowed: Registration;
      mixed: Registration;
      shelf: Registration;
      heading: Registration;
      wrapShelf: Registration;
    };
    /** A registration a check makes after the page has loaded. */
    later: Registration;
    /** What each ResizeObserver the page constructed is observing. */
    observed: Set<Element>[];
  }
}

/** Has the page record what every ResizeObserver it constructs observes. */
async function recordObservers(page: Page) {
  await page.addInitScript(() => {
    const Native = window.ResizeObserver;
    window.observed = [];
    window.ResizeObserver = class extends Native {
      readonly targets = new Set<Element>();
      constructor(callback: ResizeObserverCallback) {
        super(callback);
        window.observed.push(this.targets);
      }
      override observe(target: Element, options?: ResizeObserverOptions) {
        this.targets.add(target);
        super.observe(target, options);
      }
      override unobserve(target: Element) {
        this.targets.delete(target);
        super.unobserve(target);
      }
      override disconnect() {
        this.targets.clear();
        super.disconnect();
      }
    };
  });
}

/** How many elements each of the page's ResizeObservers is observing. */
function observedCounts(page: Page): Promise<number[]> {
  return page.evaluate(() => window.observed.map((each) => each.size));
}

async function open(page: Page) {
  await page.goto("/qualification/index.html");
  const nested = page.locator("#nested");
  await painted(nested);
  return {
    host: page.locator("#nested-host"),
    nested,
    inner: page.locator("#inner"),
    shadowHost: page.locator("#shadow-host"),
    shadowed: page.locator("#shadowed"),
    mixedHost: page.locator("#mixed-host"),
    mixed: page.locator("#mixed"),
    shelfHost: page.locator("#shelf-host"),
    shelf: page.locator("#shelf"),
  };
}

test("nested action groups give up their rows outside-in, each at its exact fit", async ({
  page,
}) => {
  const { host, nested, inner } = await open(page);
  const outerNeed = await rowWidth(nested);
  const innerNeed = await rowWidth(inner);
  expect(outerNeed).toBeGreaterThan(innerNeed);
  const at = async (width: number) => {
    await offer(host, nested, width);
    return `${await arrangement(nested)} around ${await arrangement(inner)}`;
  };
  expect([
    await at(outerNeed),
    await at(outerNeed - 1),
    await at(innerNeed),
    await at(innerNeed - 1),
    // Straight from the narrowest to the widest, and back.
    await at(outerNeed + 100),
    await at(innerNeed - 1),
    await at(innerNeed),
  ]).toEqual([
    "row around row",
    "column around row",
    "column around row",
    "column around column",
    "row around row",
    "column around column",
    "column around row",
  ]);
});

test("a label or a hidden member changes the arrangement at a fixed width, with no refresh", async ({
  page,
}) => {
  const { host, nested } = await open(page);
  const need = await rowWidth(nested);
  const runs = page.locator("#runs");
  const alert = page.locator("#alert");

  await offer(host, nested, need + 1);
  await runs.evaluate((element) => (element.textContent = "Other runs today"));
  await painted(nested);
  expect(await arrangement(nested)).toBe("column");
  await runs.evaluate((element) => (element.textContent = "Other runs"));
  await painted(nested);
  expect(await arrangement(nested)).toBe("row");

  // One pixel short, until a member is hidden.
  await offer(host, nested, need - 1);
  expect(await arrangement(nested)).toBe("column");
  await alert.evaluate((element: HTMLElement) => (element.hidden = true));
  await painted(nested);
  expect(await arrangement(nested)).toBe("row");

  // A hidden member takes no room and no gap: the row fits exactly without it.
  const without = await rowWidth(nested);
  expect(without).toBeLessThan(need);
  await offer(host, nested, without);
  expect(await arrangement(nested)).toBe("row");
  await offer(host, nested, without - 1);
  expect(await arrangement(nested)).toBe("column");

  await offer(host, nested, need - 1);
  expect(await arrangement(nested)).toBe("row");
  await alert.evaluate((element: HTMLElement) => (element.hidden = false));
  await painted(nested);
  expect(await arrangement(nested)).toBe("column");
});

test("refresh() takes up an added and a removed member, and refuses an unmarked one intact", async ({
  page,
}) => {
  const { host, nested } = await open(page);
  const before = await rowWidth(nested);
  const at = async (width: number) => {
    await offer(host, nested, width);
    return arrangement(nested);
  };
  expect(await at(before)).toBe("row");

  await page.evaluate(() => {
    const added = document.createElement("a");
    added.id = "added";
    added.href = "#added";
    added.textContent = "Added later";
    added.setAttribute("data-axiomatic-atom", "");
    document.querySelector("#inner")!.append(added);
    window.qualification.nested.refresh();
  });
  await painted(nested);
  expect(await arrangement(nested)).toBe("column");
  expect(await at(before + 400)).toBe("row");
  const after = await rowWidth(nested);
  expect(after).toBeGreaterThan(before);
  expect(await at(after)).toBe("row");
  expect(await at(after - 1)).toBe("column");

  const refused = await page.evaluate(() => {
    const stray = document.createElement("span");
    stray.textContent = "unmarked";
    document.querySelector("#inner")!.append(stray);
    try {
      window.qualification.nested.refresh();
      return false;
    } catch {
      return true;
    } finally {
      stray.remove();
    }
  });
  expect(refused).toBe(true);
  expect(await at(after)).toBe("row");
  expect(await at(after - 1)).toBe("column");

  await page.evaluate(() => {
    document.querySelector("#added")!.remove();
    window.qualification.nested.refresh();
  });
  await painted(nested);
  expect(await at(before)).toBe("row");
  expect(await at(before - 1)).toBe("column");
});

test("dispose() returns the elements as authored, and the same elements register again", async ({
  page,
}) => {
  const { host, nested } = await open(page);
  const need = await rowWidth(nested);
  const same = await keep(
    page,
    "#nested, #nested :is([data-axiomatic], [data-axiomatic-atom])",
  );

  const disposed = await page.evaluate(() => {
    window.qualification.nested.dispose();
    window.qualification.nested.dispose();
    return {
      now: document.querySelector("#nested")!.outerHTML,
      authored: window.qualification.authored,
    };
  });
  expect(disposed.now).toBe(disposed.authored);

  await page.evaluate(() => {
    window.qualification.nested = window.qualification.register(
      document.querySelector<HTMLElement>("#nested")!,
    );
  });
  await offer(host, nested, need);
  expect(await arrangement(nested)).toBe("row");
  await offer(host, nested, need - 1);
  expect(await arrangement(nested)).toBe("column");
  expect(await same()).toBe(true);
});

test("registrations share one observer and one record of ownership, and stay independent", async ({
  page,
}) => {
  await recordObservers(page);
  const { host, nested, shadowed } = await open(page);
  const targets = () => observedCounts(page);
  const [first] = await targets();
  expect(await targets()).toEqual([first]);
  expect(first).toBeGreaterThan(0);

  // Another registration, made later, joins the same observer.
  const owned = await page.evaluate(() => {
    const later = document.createElement("div");
    later.id = "later";
    later.setAttribute("data-axiomatic", "Switcher");
    for (const label of ["One", "Two"]) {
      const button = document.createElement("button");
      button.setAttribute("data-axiomatic-atom", "");
      button.textContent = label;
      later.append(button);
    }
    document.querySelector("main")!.append(later);
    window.later = window.qualification.register(later);
    // A group one registration holds is refused by another.
    try {
      window.qualification.register(document.querySelector("#inner")!);
      return false;
    } catch {
      return true;
    }
  });
  const later = page.locator("#later");
  await painted(later);
  expect(owned).toBe(true);
  const [second] = await targets();
  expect(await targets()).toEqual([second]);
  expect(second).toBeGreaterThan(first!);

  // Narrowing one host rearranges that composition alone.
  await offer(host, nested, (await rowWidth(nested)) - 1);
  expect(await arrangement(nested)).toBe("column");
  expect(await arrangement(shadowed)).toBe("row");
  expect(await arrangement(later)).toBe("row");

  await page.evaluate(() => {
    for (const name of [
      "nested",
      "shadowed",
      "mixed",
      "shelf",
      "heading",
      "wrapShelf",
    ] as const)
      window.qualification[name].dispose();
    window.later.dispose();
  });
  expect(await targets()).toEqual([0]);
});

test("a group registered inside a shadow root arranges from the stylesheet loaded in that root", async ({
  page,
}) => {
  const { nested, shadowHost, shadowed } = await open(page);
  const follow = page.locator("#shadowed-follow");
  const inRoot = await shadowHost.evaluate((host) => {
    const root = host.shadowRoot!;
    return {
      registered: root.querySelector("#shadowed") !== null,
      reachableFromDocument: document.querySelector("#shadowed") !== null,
      stylesheets: [...root.styleSheets].map(
        (sheet) => sheet.cssRules.length > 0,
      ),
    };
  });
  expect(inRoot).toEqual({
    registered: true,
    reachableFromDocument: false,
    stylesheets: [true, true],
  });

  const need = await rowWidth(shadowed);
  await follow.focus();
  await offer(shadowHost, shadowed, need);
  expect(await arrangement(shadowed)).toBe("row");
  await offer(shadowHost, shadowed, need - 1);
  expect(await arrangement(shadowed)).toBe("column");
  await expect(follow).toBeFocused();
  // The composition in the document is a separate registration.
  expect(await arrangement(nested)).toBe("row");
  await offer(shadowHost, shadowed, need);
  expect(await arrangement(shadowed)).toBe("row");
});

test("a Switcher of a Stack, a Shelf, an empty group and a single-member group adapts as one", async ({
  page,
}) => {
  const { mixedHost, mixed } = await open(page);
  const stack = page.locator("#mixed-stack");
  const shelf = page.locator("#mixed-shelf");
  const hidden = page.locator("#mixed-hidden");
  const same = await keep(
    page,
    "#mixed, #mixed :is([data-axiomatic], [data-axiomatic-atom])",
  );
  const show = async (member: Locator, shown: boolean) => {
    await member.evaluate(
      (element: HTMLElement, hide) => (element.hidden = hide),
      !shown,
    );
    await painted(mixed);
  };
  /** The row's exact fit as the composition now stands. Whichever way the
   * Switcher goes, its Stack stays a column and its Shelf a row. */
  const fit = async () => {
    await offer(mixedHost, mixed, 1600);
    const need = await rowWidth(mixed);
    for (const [width, expected] of [
      [need, "row"],
      [need - 1, "column"],
    ] as const) {
      await offer(mixedHost, mixed, width);
      expect(await arrangement(mixed)).toBe(expected);
      expect(await arrangement(stack)).toBe("column");
      if (await shelf.isVisible()) expect(await arrangement(shelf)).toBe("row");
    }
    return need;
  };
  const first = await fit();

  // An empty group is still a member of the row: no width, and its own gap.
  await offer(mixedHost, mixed, first);
  const [stackBox, shelfBox, emptyBox, singleBox, ...others] =
    await boxes(mixed);
  expect(others).toEqual([]);
  const gap = shelfBox!.left - stackBox!.right;
  expect(gap).toBeGreaterThan(0);
  expect(emptyBox!.right - emptyBox!.left).toBe(0);
  expect(singleBox!.left - shelfBox!.right).toBeCloseTo(2 * gap, 3);

  // A member hidden from the start, shown at a width that fit without it.
  await show(hidden, true);
  expect(await arrangement(mixed)).toBe("column");
  expect(await fit()).toBeGreaterThan(first);

  // A hidden group takes no room and no gap.
  await show(hidden, false);
  await show(shelf, false);
  expect(await fit()).toBeCloseTo(
    first - (shelfBox!.right - shelfBox!.left) - gap,
    3,
  );
  await show(shelf, true);
  expect(await fit()).toBeCloseTo(first, 3);

  // Through all of it, and a refresh, the application's groups are the ones
  // it authored: the empty one still empty, the single one still single.
  await page.evaluate(() => window.qualification.mixed.refresh());
  expect(await fit()).toBeCloseTo(first, 3);
  expect(await same()).toBe(true);
  expect(await page.locator("#mixed-empty").locator(members).count()).toBe(0);
  expect(await page.locator("#mixed-single").locator(members).count()).toBe(1);
});

test("a Stack or a Shelf with no Switcher is arranged by the packed stylesheet alone", async ({
  page,
}) => {
  await recordObservers(page);
  const { shelfHost, shelf } = await open(page);
  const stack = page.locator("#later");
  const children = (group: Locator) =>
    group.evaluate((element) => element.children.length);
  const scrolls = (box: Locator) =>
    box.evaluate((element) => element.scrollWidth - element.clientWidth);

  // With every Switcher released, the registered Shelf is still arranged and
  // nothing is observed for it. A Stack registered now is not observed
  // either, and neither group has gained a child.
  await page.evaluate(() => {
    for (const name of ["nested", "shadowed", "mixed", "heading"] as const)
      window.qualification[name].dispose();
    const later = document.createElement("div");
    later.id = "later";
    later.setAttribute("data-axiomatic", "Stack");
    for (const label of ["One", "Two"]) {
      const button = document.createElement("button");
      button.setAttribute("data-axiomatic-atom", "");
      button.textContent = label;
      later.append(button);
    }
    document.querySelector("main")!.append(later);
    window.later = window.qualification.register(later);
  });
  await painted(shelf);
  expect(await observedCounts(page)).toEqual([0]);
  expect(await children(shelf)).toBe(3);
  expect(await children(stack)).toBe(2);
  expect(await arrangement(stack)).toBe("column");

  // The Shelf keeps its row at its members' own widths, and scrolls inside
  // itself when that row is wider than its host.
  const widths = async () =>
    (await boxes(shelf)).map((box) => box.right - box.left);
  const need = await rowWidth(shelf);
  const natural = await widths();
  expect(await scrolls(shelf)).toBe(0);
  await offer(shelfHost, shelf, need - 40);
  expect(await arrangement(shelf)).toBe("row");
  expect(await widths()).toEqual(natural);
  expect(await scrolls(shelf)).toBeGreaterThan(0);
  expect(await scrolls(shelfHost)).toBe(0);

  // The stylesheet is complete: it leaves nothing for the browser to fetch.
  expect(
    await page.evaluate(
      () =>
        [...document.styleSheets]
          .flatMap((sheet) => [...sheet.cssRules])
          .filter((rule) => rule instanceof CSSImportRule).length,
    ),
  ).toBe(0);
});

test("wrapping atoms adapt cleanly in nested Switchers without hysteresis or overflow, and scroll in a Shelf", async ({
  page,
}) => {
  await page.goto("/qualification/index.html");
  const host = page.locator("#heading-host");
  const heading = page.locator("#heading");
  const actions = page.locator("#heading-actions");
  const docLink = page.locator("#heading-doc");
  await painted(heading);

  const headingNeed = await rowWidth(heading);
  const wide = Math.ceil(headingNeed) + 40;
  await offer(host, heading, wide);
  expect(await arrangement(heading)).toBe("row");
  expect(await arrangement(actions)).toBe("row");
  const actRowWidth = await rowWidth(actions);

  // Narrower than outer row, wide enough for actions row: outer stacks while actions remain one row.
  const intermediate = Math.max(
    Math.ceil(actRowWidth) + 20,
    Math.floor(headingNeed) - 10,
  );
  await offer(host, heading, intermediate);
  expect(await arrangement(heading)).toBe("column");
  expect(await arrangement(actions)).toBe("row");

  // Narrower than the long link's single-line width: inner Switcher stacks and both wrap inside host without overflowing.
  await offer(host, heading, 200);
  expect(await arrangement(heading)).toBe("column");
  expect(await arrangement(actions)).toBe("column");
  expect(await host.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(
    true,
  );
  expect(
    await docLink.evaluate((el) => el.getBoundingClientRect().width),
  ).toBeLessThanOrEqual(200.5);
  expect(
    await docLink.evaluate((el) => el.getBoundingClientRect().height),
  ).toBeGreaterThan(36);

  // Returning to the same intermediate width from below converges to the identical arrangement.
  await offer(host, heading, intermediate);
  expect(await arrangement(heading)).toBe("column");
  expect(await arrangement(actions)).toBe("row");

  await offer(host, heading, wide);
  expect(await arrangement(heading)).toBe("row");
  expect(await arrangement(actions)).toBe("row");

  // Direct wide -> narrow -> wide jumps skip intermediate widths cleanly without ResizeObserver errors.
  await offer(host, heading, 200);
  expect(await arrangement(heading)).toBe("column");
  expect(await arrangement(actions)).toBe("column");
  await offer(host, heading, wide);
  expect(await arrangement(heading)).toBe("row");
  expect(await arrangement(actions)).toBe("row");

  // A Shelf keeps data-axiomatic-atom="wrap" unwrapped and scrollable.
  const wrapShelfHost = page.locator("#wrap-shelf-host");
  const wrapShelf = page.locator("#wrap-shelf");
  const shelfNeed = await rowWidth(wrapShelf);
  const firstNatural = await wrapShelf
    .locator("a")
    .first()
    .evaluate((el) => el.getBoundingClientRect().width);
  await offer(wrapShelfHost, wrapShelf, shelfNeed - 40);
  expect(await arrangement(wrapShelf)).toBe("row");
  expect(
    await wrapShelf
      .locator("a")
      .first()
      .evaluate((el) => el.getBoundingClientRect().width),
  ).toBeCloseTo(firstNatural, 1);
  expect(
    await wrapShelf.evaluate((el) => el.scrollWidth - el.clientWidth),
  ).toBeGreaterThan(0);
});

test("wrapping atoms inside singleton nested Stack and Switcher settle without oscillation or ResizeObserver loops", async ({
  page,
}) => {
  await page.goto("/qualification/index.html");
  await page.evaluate(() => {
    const stack = document.querySelector<HTMLElement>("#wrap-stack")!;
    const singleton = document.querySelector<HTMLElement>("#wrap-singleton")!;
    (
      window as typeof window & {
        wrapTargets?: Registration[];
      }
    ).wrapTargets = [
      window.qualification.register(stack),
      window.qualification.register(singleton),
    ];
  });
  try {
    const sampleFrames = (group: Locator) =>
      group.evaluate(
        (el) =>
          new Promise<(string | null)[]>((resolve) => {
            const seen: (string | null)[] = [];
            const tick = () => {
              seen.push(el.getAttribute("data-axiomatic-arrangement"));
              if (seen.length === 6) resolve(seen);
              else requestAnimationFrame(tick);
            };
            requestAnimationFrame(tick);
          }),
      );

    for (const [hostId, groupId, linkId] of [
      ["#wrap-stack-host", "#wrap-stack", "#wrap-stack-link"],
      ["#wrap-singleton-host", "#wrap-singleton", "#wrap-singleton-link"],
    ] as const) {
      const host = page.locator(hostId);
      const group = page.locator(groupId);
      const link = page.locator(linkId);
      await painted(group);

      await offer(host, group, 600);
      await offer(host, group, 200);
      const frames = await sampleFrames(group);
      expect(new Set(frames).size).toBe(1);
      expect(
        await host.evaluate((el) => el.scrollWidth <= el.clientWidth),
      ).toBe(true);
      expect(
        await link.evaluate((el) => el.getBoundingClientRect().width),
      ).toBeLessThanOrEqual(200.5);
      expect(
        await link.evaluate((el) => el.getBoundingClientRect().height),
      ).toBeGreaterThan(36);

      await offer(host, group, 600);
      expect(
        await link.evaluate((el) => el.getBoundingClientRect().width),
      ).toBeGreaterThan(200);
      expect(
        await host.evaluate((el) => el.scrollWidth <= el.clientWidth),
      ).toBe(true);
    }

    // Also confirm registering #wrap-stack while already narrow settles with zero ResizeObserver errors.
    const stackHost = page.locator("#wrap-stack-host");
    const stackGroup = page.locator("#wrap-stack");
    await page.evaluate(() => {
      const w = window as typeof window & { wrapTargets?: Registration[] };
      w.wrapTargets?.[0]?.dispose();
    });
    await offer(stackHost, stackGroup, 200);
    await page.evaluate(() => {
      const w = window as typeof window & { wrapTargets?: Registration[] };
      const stack = document.querySelector<HTMLElement>("#wrap-stack")!;
      if (w.wrapTargets)
        w.wrapTargets[0] = window.qualification.register(stack);
    });
    await painted(stackGroup);
    const narrowStartFrames = await sampleFrames(stackGroup);
    expect(new Set(narrowStartFrames).size).toBe(1);
  } finally {
    await page.evaluate(() => {
      const w = window as typeof window & { wrapTargets?: Registration[] };
      for (const reg of w.wrapTargets ?? []) reg.dispose();
    });
  }
});

test("equal allocation, enclosed cards, asymmetric grow, and container containment settle cleanly without ResizeObserver loops", async ({
  page,
}) => {
  await page.goto("/qualification/index.html");
  await page.evaluate(() => {
    const w = window as typeof window & { phase4b?: Registration[] };
    w.phase4b = [
      window.qualification.register(
        document.querySelector<HTMLElement>("#chapters-equal")!,
      ),
      window.qualification.register(
        document.querySelector<HTMLElement>("#chapters-three")!,
      ),
      window.qualification.register(
        document.querySelector<HTMLElement>("#grow-asym")!,
      ),
      window.qualification.register(
        document.querySelector<HTMLElement>("#grow-diff")!,
      ),
      window.qualification.register(
        document.querySelector<HTMLElement>("#nested-container-outer")!,
      ),
      window.qualification.register(
        document.querySelector<HTMLElement>("#nested-container-inner")!,
      ),
    ];
  });
  try {
    // 1. Two enclosed equal-track cards match widths in row, stack in column, and jump directly without hysteresis.
    const eqHost = page.locator("#chapters-equal-host");
    const eq = page.locator("#chapters-equal");
    await painted(eq);
    const [prevBox, nextBox] = await boxes(eq);
    expect(await arrangement(eq)).toBe("row");
    expect(
      Math.abs(
        prevBox!.right - prevBox!.left - (nextBox!.right - nextBox!.left),
      ),
    ).toBeLessThan(1.5);

    const eqNeed = await eq.evaluate((el) => {
      const measure = el
        .querySelector<HTMLElement>(
          "[data-axiomatic='Stack'] [data-axiomatic-ruler='measure']",
        )!
        .getBoundingClientRect().width;
      const enc = el
        .querySelector<HTMLElement>(
          "[data-axiomatic='Stack'] [data-axiomatic-mechanical='enclosure']",
        )!
        .getBoundingClientRect().width;
      const gap = el
        .querySelector<HTMLElement>(
          ":scope > [data-axiomatic-mechanical='ruler'] > :first-child",
        )!
        .getBoundingClientRect().width;
      return 2 * (measure + enc) + gap;
    });
    await offer(eqHost, eq, Math.floor(eqNeed) - 4);
    expect(await arrangement(eq)).toBe("column");
    // Direct column -> wide jump and wide -> 220 -> wide convergence.
    await offer(eqHost, eq, 760);
    expect(await arrangement(eq)).toBe("row");
    await offer(eqHost, eq, 220);
    expect(await arrangement(eq)).toBe("column");
    expect(
      await eqHost.evaluate((el) => el.scrollWidth <= el.clientWidth),
    ).toBe(true);
    await offer(eqHost, eq, 760);
    expect(await arrangement(eq)).toBe("row");

    // 2. Three equal tracks follow n * max + 2 * gap cleanly.
    const threeHost = page.locator("#chapters-three-host");
    const three = page.locator("#chapters-three");
    await painted(three);
    await offer(threeHost, three, 900);
    expect(await arrangement(three)).toBe("row");
    const threeWidths = (await boxes(three)).map((b) => b.right - b.left);
    expect(Math.max(...threeWidths) - Math.min(...threeWidths)).toBeLessThan(2);
    await offer(threeHost, three, 560);
    expect(await arrangement(three)).toBe("column");

    // 3. Asymmetric grow ignores wide unbroken <code> inside container atom; button stays natural width while card takes remaining space.
    const asymHost = page.locator("#grow-asym-host");
    const asym = page.locator("#grow-asym");
    const asymBtn = page.locator("#grow-asym-btn");
    const btnNatural = await asymBtn.evaluate(
      (el) => el.getBoundingClientRect().width,
    );
    await offer(asymHost, asym, 700);
    expect(await arrangement(asym)).toBe("row");
    const [btnBox, cardBox] = await boxes(asym);
    const btnW = btnBox!.right - btnBox!.left;
    const cardW = cardBox!.right - cardBox!.left;
    expect(btnW).toBeCloseTo(btnNatural, 1);
    expect(cardW).toBeGreaterThan(btnW + 40);
    await offer(asymHost, asym, 200);
    expect(await arrangement(asym)).toBe("column");
    expect(
      await asymHost.evaluate((el) => el.scrollWidth <= el.clientWidth),
    ).toBe(true);
    const [, narrowCardBox] = await boxes(asym);
    expect(narrowCardBox!.right - narrowCardBox!.left).toBeLessThanOrEqual(
      200.5,
    );

    // Asymmetric measures across two Stacks share surplus equally without clamping/overflow.
    const diffHost = page.locator("#grow-diff-host");
    const diff = page.locator("#grow-diff");
    await offer(diffHost, diff, 700);
    expect(await arrangement(diff)).toBe("row");
    const [narrowCard, wideCard] = await boxes(diff);
    const diffDelta =
      wideCard!.right - wideCard!.left - (narrowCard!.right - narrowCard!.left);
    expect(diffDelta).toBeGreaterThan(20);
    await offer(diffHost, diff, 340);
    expect(await arrangement(diff)).toBe("column");

    // 4. Independent Switcher nested inside a container atom adapts to the card's width in both outer modes.
    const nestedHost = page.locator("#nested-container-host");
    const outer = page.locator("#nested-container-outer");
    const inner = page.locator("#nested-container-inner");
    await offer(nestedHost, outer, 860);
    await expect(outer).toHaveAttribute("data-axiomatic-arrangement", "row");
    await expect(inner).toHaveAttribute("data-axiomatic-arrangement", "row");

    // Outer stays row while each equal track (~302px - 34px = 268px) is narrower than inner row (~325px):
    await offer(nestedHost, outer, 620);
    await expect(outer).toHaveAttribute("data-axiomatic-arrangement", "row");
    await expect(inner).toHaveAttribute("data-axiomatic-arrangement", "column");

    // Outer stacks at 440px, freeing the whole card width (~406px) so inner returns to row inside column!
    await offer(nestedHost, outer, 440);
    await expect(outer).toHaveAttribute("data-axiomatic-arrangement", "column");
    await expect(inner).toHaveAttribute("data-axiomatic-arrangement", "row");

    // 5. Equal allocation inside a fitting parent Switcher row still renders equal Grid tracks.
    const neqHost = page.locator("#nested-equal-row-host");
    const neqOuter = page.locator("#nested-equal-outer");
    const neqInner = page.locator("#nested-equal-inner");
    const neqSmall = page.locator("#nested-equal-small");
    const neqWide = page.locator("#nested-equal-wide");
    await page.evaluate(() => {
      const w = window as typeof window & { phase4b?: Registration[] };
      w.phase4b!.push(
        window.qualification.register(
          document.querySelector("#nested-equal-outer")!,
        ),
      );
    });
    await offer(neqHost, neqOuter, 420);
    await expect(neqOuter).toHaveAttribute("data-axiomatic-arrangement", "row");
    await expect
      .poll(() => neqInner.evaluate((el) => getComputedStyle(el).display))
      .toBe("grid");
    const neqBoxes = await Promise.all([
      neqInner.boundingBox(),
      neqSmall.boundingBox(),
      neqWide.boundingBox(),
    ]);
    expect(neqBoxes[0]!.width).toBeGreaterThanOrEqual(215);
    expect(neqBoxes[2]!.x - neqBoxes[0]!.x).toBeGreaterThanOrEqual(115);

    await offer(neqHost, neqOuter, 280);
    await expect(neqOuter).toHaveAttribute(
      "data-axiomatic-arrangement",
      "column",
    );
    await expect(neqInner).toHaveAttribute("data-axiomatic-arrangement", "row");
    await expect
      .poll(() => neqInner.evaluate((el) => getComputedStyle(el).display))
      .toBe("grid");

    await offer(neqHost, neqOuter, 180);
    await expect(neqOuter).toHaveAttribute(
      "data-axiomatic-arrangement",
      "column",
    );
    await expect(neqInner).toHaveAttribute(
      "data-axiomatic-arrangement",
      "column",
    );
    await expect
      .poll(() => neqInner.evaluate((el) => getComputedStyle(el).display))
      .toBe("flex");

    // 6. Deeply nested container atoms inside Shelf / Switcher > Stack > Stack preserve their starting measure.
    const deepHost = page.locator("#deep-stack-container-host");
    const deepShelf = page.locator("#deep-shelf");
    const deepShelfContainer = page.locator("#deep-shelf-container");
    const deepSw = page.locator("#deep-switcher");
    const deepSwContainer = page.locator("#deep-switcher-container");
    await page.evaluate(() => {
      const w = window as typeof window & { phase4b?: Registration[] };
      w.phase4b!.push(
        window.qualification.register(document.querySelector("#deep-shelf")!),
        window.qualification.register(
          document.querySelector("#deep-switcher")!,
        ),
      );
    });
    await painted(deepSw);
    await offer(deepHost, deepShelf, 180);
    expect(
      (await deepShelfContainer.boundingBox())!.width,
    ).toBeGreaterThanOrEqual(179.5);
    await offer(deepHost, deepSw, 500);
    await expect(deepSw).toHaveAttribute("data-axiomatic-arrangement", "row");
    expect((await deepSwContainer.boundingBox())!.width).toBeGreaterThanOrEqual(
      179.5,
    );
    await offer(deepHost, deepSw, 140);
    await expect(deepSw).toHaveAttribute(
      "data-axiomatic-arrangement",
      "column",
    );
    expect((await deepSwContainer.boundingBox())!.width).toBeLessThanOrEqual(
      140.5,
    );
    expect(
      await deepHost.evaluate((el) => el.scrollWidth <= el.clientWidth),
    ).toBe(true);

    // 7. Nested Switcher > Switcher > container > independent Switcher settles without ResizeObserver loop errors in both registration orders.
    const nswHost = page.locator("#nested-switcher-container-host");
    const nswOuter = page.locator("#nested-sw-outer");
    const nswMiddle = page.locator("#nested-sw-middle");
    const nswIndep = page.locator("#nested-sw-indep");
    for (const order of ["outer-first", "inner-first"] as const) {
      await nswHost.evaluate((el) => {
        el.style.inlineSize = "440px";
      });
      await page.evaluate((registrationOrder) => {
        const outerEl =
          document.querySelector<HTMLElement>("#nested-sw-outer")!;
        const indepEl =
          document.querySelector<HTMLElement>("#nested-sw-indep")!;
        const w = window as typeof window & {
          nswRegs?: Registration[];
        };
        w.nswRegs =
          registrationOrder === "outer-first"
            ? [
                window.qualification.register(outerEl),
                window.qualification.register(indepEl),
              ]
            : [
                window.qualification.register(indepEl),
                window.qualification.register(outerEl),
              ];
      }, order);

      await expect(nswOuter).toHaveAttribute(
        "data-axiomatic-arrangement",
        "row",
      );
      await expect(nswMiddle).toHaveAttribute(
        "data-axiomatic-arrangement",
        "row",
      );
      await expect(nswIndep).toHaveAttribute(
        "data-axiomatic-arrangement",
        "column",
      );

      await offer(nswHost, nswOuter, 280);
      await expect(nswOuter).toHaveAttribute(
        "data-axiomatic-arrangement",
        "column",
      );
      await expect(nswMiddle).toHaveAttribute(
        "data-axiomatic-arrangement",
        "column",
      );
      await expect(nswIndep).toHaveAttribute(
        "data-axiomatic-arrangement",
        "row",
      );

      await offer(nswHost, nswOuter, 440);
      await expect(nswOuter).toHaveAttribute(
        "data-axiomatic-arrangement",
        "row",
      );
      await expect(nswIndep).toHaveAttribute(
        "data-axiomatic-arrangement",
        "column",
      );

      await page.evaluate(() => {
        const w = window as typeof window & { nswRegs?: Registration[] };
        for (const r of w.nswRegs ?? []) r.dispose();
        w.nswRegs = [];
      });
    }

    // 8. Font-relative --axiomatic-measure resolves in the enclosing group's font context even when the container atom changes font-size.
    const fmHost = page.locator("#font-mismatch-measure-host");
    const fmOuter = page.locator("#font-mismatch-outer");
    const fmCard = page.locator("#font-mismatch-card");
    await page.evaluate(() => {
      const w = window as typeof window & { phase4b?: Registration[] };
      w.phase4b!.push(
        window.qualification.register(
          document.querySelector("#font-mismatch-outer")!,
        ),
      );
    });
    await painted(fmOuter);
    await offer(fmHost, fmOuter, 360);
    await expect(fmOuter).toHaveAttribute("data-axiomatic-arrangement", "row");
    expect(Math.abs((await fmCard.boundingBox())!.width - 240)).toBeLessThan(2);
    expect(
      await fmHost.evaluate((el) => el.scrollWidth <= el.clientWidth),
    ).toBe(true);

    await fmCard.evaluate((el) => {
      el.style.fontSize = "48px";
    });
    await painted(fmOuter);
    await expect(fmOuter).toHaveAttribute("data-axiomatic-arrangement", "row");
    expect(Math.abs((await fmCard.boundingBox())!.width - 240)).toBeLessThan(2);
    expect(
      await fmHost.evaluate((el) => el.scrollWidth <= el.clientWidth),
    ).toBe(true);

    await fmOuter.evaluate((el) => {
      el.style.fontSize = "24px";
    });
    await expect(fmOuter).toHaveAttribute(
      "data-axiomatic-arrangement",
      "column",
    );
    expect((await fmCard.boundingBox())!.width).toBeLessThanOrEqual(360.5);
  } finally {
    await page.evaluate(() => {
      const w = window as typeof window & {
        phase4b?: Registration[];
        nswRegs?: Registration[];
      };
      for (const reg of w.phase4b ?? []) reg.dispose();
      for (const reg of w.nswRegs ?? []) reg.dispose();
    });
  }
});
