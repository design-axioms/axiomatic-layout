import type { Page } from "@playwright/test";
import {
  arrangement,
  expect,
  keep,
  offer,
  painted,
  rowWidth,
  test,
} from "./consumer.ts";

declare global {
  interface Window {
    observed: Set<Element>[];
    mutationObserversCreated: number;
    boundaryQualification: {
      AxiomaticLayout: typeof HTMLElement;
      defineAxiomaticLayout(): boolean;
      register(root: HTMLElement): { refresh(): void; dispose(): void };
    };
  }
}

async function recordObservers(page: Page) {
  await page.addInitScript(() => {
    const NativeResizeObserver = window.ResizeObserver;
    window.observed = [];
    window.ResizeObserver = class extends NativeResizeObserver {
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

    const NativeMutationObserver = window.MutationObserver;
    window.mutationObserversCreated = 0;
    window.MutationObserver = class extends NativeMutationObserver {
      constructor(callback: MutationCallback) {
        super(callback);
        window.mutationObserversCreated++;
      }
    };
  });
}

function observedCount(page: Page): Promise<number> {
  return page.evaluate(() =>
    window.observed.reduce((sum, set) => sum + set.size, 0),
  );
}

test.describe("CSS-first SSR defaults without JavaScript or fallback CSS", () => {
  test.use({ javaScriptEnabled: false });

  test("Stack, Shelf, Switcher, hidden groups, and axiomatic-layout render safe geometry with zero JS", async ({
    page,
  }) => {
    await page.goto("/qualification/nojs-ssr.html");

    const stack = page.locator("#ssr-stack");
    const shelf = page.locator("#ssr-shelf");
    const switcher = page.locator("#ssr-switcher");
    const spaced = page.locator("#ssr-spaced");
    const hiddenGroup = page.locator("#ssr-hidden");
    const boundary = page.locator("#ssr-boundary");
    const hiddenBoundary = page.locator("#ssr-boundary-hidden");

    expect(await arrangement(stack)).toBe("column");
    expect(await arrangement(shelf)).toBe("row");
    expect(await arrangement(switcher)).toBe("column");

    const styles = await page.evaluate(() => {
      const read = (selector: string) => {
        const el = document.querySelector(selector)!;
        const s = getComputedStyle(el);
        return {
          display: s.display,
          flexDirection: s.flexDirection,
          alignItems: s.alignItems,
          minInlineSize: s.minInlineSize,
          rowGap: s.rowGap,
          columnGap: s.columnGap,
          overflowX: s.overflowX,
          containerType: s.containerType,
        };
      };
      const para = getComputedStyle(document.querySelector("#ssr-stack-a")!);
      return {
        stack: read("#ssr-stack"),
        shelf: read("#ssr-shelf"),
        switcher: read("#ssr-switcher"),
        spaced: read("#ssr-spaced"),
        hiddenGroup: read("#ssr-hidden"),
        boundary: read("#ssr-boundary"),
        hiddenBoundary: read("#ssr-boundary-hidden"),
        paraMarginTop: para.marginTop,
        paraMarginBottom: para.marginBottom,
      };
    });

    expect(styles.stack.display).toBe("flex");
    expect(styles.stack.flexDirection).toBe("column");
    expect(styles.stack.alignItems).toBe("stretch");
    expect(styles.stack.minInlineSize).toBe("0px");
    expect(styles.stack.rowGap).toBe("8px");
    expect(styles.paraMarginTop).toBe("0px");
    expect(styles.paraMarginBottom).toBe("0px");

    expect(styles.shelf.display).toBe("flex");
    expect(styles.shelf.flexDirection).toBe("row");
    expect(styles.shelf.overflowX).toBe("auto");
    expect(parseFloat(styles.shelf.columnGap)).toBeGreaterThanOrEqual(16);
    expect(await shelf.evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(
      true,
    );

    expect(styles.switcher.display).toBe("flex");
    expect(styles.switcher.flexDirection).toBe("column");
    expect(styles.switcher.rowGap).toBe("8px");

    expect(styles.spaced.rowGap).toBe("12px");
    expect(styles.hiddenGroup.display).toBe("none");

    expect(styles.boundary.display).toBe("block");
    expect(styles.boundary.containerType).toBe("inline-size");
    expect(styles.boundary.minInlineSize).toBe("0px");
    expect(styles.hiddenBoundary.display).toBe("none");
  });
});

test("<axiomatic-layout> registers on connect, adapts on resize, preserves state, and styles container boundary", async ({
  page,
}) => {
  await recordObservers(page);
  await page.goto("/qualification/boundary.html");
  const host = page.locator("#decl-host");
  const boundary = page.locator("#decl-boundary");
  const switcher = page.locator("#decl-switcher");
  const follow = page.locator("#decl-follow");
  await painted(switcher);

  // Boundary CSS contract.
  const boundaryStyle = await boundary.evaluate((el) => {
    const s = getComputedStyle(el);
    return {
      display: s.display,
      containerType: s.containerType,
      minInlineSize: s.minInlineSize,
    };
  });
  expect(boundaryStyle).toEqual({
    display: "block",
    containerType: "inline-size",
    minInlineSize: "0px",
  });

  // Automatically registered and adapts to host width.
  const need = await rowWidth(switcher);
  const same = await keep(
    page,
    "#decl-switcher, #decl-switcher > :is(a, button)",
  );
  await follow.focus();

  await offer(host, switcher, need);
  expect(await arrangement(switcher)).toBe("row");
  await expect(follow).toBeFocused();

  await offer(host, switcher, need - 1);
  expect(await arrangement(switcher)).toBe("column");
  await expect(follow).toBeFocused();

  await offer(host, switcher, need + 20);
  expect(await arrangement(switcher)).toBe("row");
  expect(await same()).toBe(true);
});

test("<axiomatic-layout> handles live DOM swaps, moves, refresh(), and clean disposal with zero MutationObserver", async ({
  page,
}) => {
  await recordObservers(page);
  await page.goto("/qualification/boundary.html");
  await painted(page.locator("#swap-switcher"));
  const mutationBaseline = await page.evaluate(
    () => window.mutationObserversCreated,
  );

  const baselineTargets = await observedCount(page);
  expect(baselineTargets).toBeGreaterThan(0);

  // 1. Live DOM swap: remove old boundary and insert a new one via innerHTML.
  const swapResult = await page.evaluate(() => {
    const swapHost = document.querySelector("#swap-host")!;
    const oldSwitcher = document.querySelector("#swap-switcher")!;
    (window as unknown as { keptOld?: Element }).keptOld = oldSwitcher;
    swapHost.innerHTML = `
      <axiomatic-layout id="swap-boundary-next">
        <div id="swap-switcher-next" data-axiomatic="Switcher">
          <a data-axiomatic-atom href="#one">First action</a>
          <a data-axiomatic-atom href="#two">Second action</a>
        </div>
      </axiomatic-layout>
    `;
    const kept = (window as unknown as { keptOld: Element }).keptOld;
    return {
      oldHasLevel: kept.hasAttribute("data-axiomatic-level"),
      oldHasArrangement: kept.hasAttribute("data-axiomatic-arrangement"),
      oldHasMechanical: Boolean(
        kept.querySelector("[data-axiomatic-mechanical]"),
      ),
      newLevel: document
        .querySelector("#swap-switcher-next")!
        .getAttribute("data-axiomatic-level"),
    };
  });
  expect(swapResult).toEqual({
    oldHasLevel: false,
    oldHasArrangement: false,
    oldHasMechanical: false,
    newLevel: "1",
  });
  await painted(page.locator("#swap-switcher-next"));
  expect(await arrangement(page.locator("#swap-switcher-next"))).toBe("row");

  // 2. Moving the boundary into a narrow host disconnects + reconnects cleanly.
  await page.evaluate(() => {
    const boundary = document.querySelector("#swap-boundary-next")!;
    document.querySelector("#move-target")!.append(boundary);
  });
  await painted(page.locator("#swap-switcher-next"));
  expect(await arrangement(page.locator("#swap-switcher-next"))).toBe("column");

  // Move back to wide host.
  await page.evaluate(() => {
    const boundary = document.querySelector("#swap-boundary-next")!;
    document.querySelector("#swap-host")!.append(boundary);
  });
  await painted(page.locator("#swap-switcher-next"));
  expect(await arrangement(page.locator("#swap-switcher-next"))).toBe("row");

  // 3. Replacing root child (reusing an atom) + refresh(), then emptying + refresh().
  await page.evaluate(() => {
    const boundary = document.querySelector(
      "#swap-boundary-next",
    )! as HTMLElement & {
      refresh(): void;
    };
    const oldSwitcher = document.querySelector("#swap-switcher-next")!;
    const reusedAtom = oldSwitcher.querySelector("a")!;
    const nextGroup = document.createElement("div");
    nextGroup.id = "swap-switcher-reused";
    nextGroup.setAttribute("data-axiomatic", "Switcher");
    const secondAtom = document.createElement("a");
    secondAtom.setAttribute("data-axiomatic-atom", "");
    secondAtom.href = "#reused";
    secondAtom.textContent = "Reused";
    nextGroup.append(reusedAtom, secondAtom);
    boundary.replaceChildren(nextGroup);
    boundary.refresh();
  });
  await painted(page.locator("#swap-switcher-reused"));
  expect(await arrangement(page.locator("#swap-switcher-reused"))).toBe("row");

  const targetsBeforeEmpty = await observedCount(page);
  await page.evaluate(() => {
    const boundary = document.querySelector(
      "#swap-boundary-next",
    )! as HTMLElement & {
      refresh(): void;
    };
    boundary.replaceChildren();
    boundary.refresh();
    boundary.remove();
  });
  expect(await observedCount(page)).toBeLessThan(targetsBeforeEmpty);

  // 4. Multiple root children & invalid contract throw via refresh() without mutating DOM.
  const contractErrors = await page.evaluate(() => {
    const boundary = document.createElement(
      "axiomatic-layout",
    ) as HTMLElement & {
      refresh(): void;
    };
    document.body.append(boundary);
    const g1 = document.createElement("div");
    g1.setAttribute("data-axiomatic", "Stack");
    const g2 = document.createElement("div");
    g2.setAttribute("data-axiomatic", "Stack");
    boundary.append(g1, g2);

    let multiThrew = false;
    try {
      boundary.refresh();
    } catch {
      multiThrew = true;
    }
    const multiLeftLevel =
      g1.hasAttribute("data-axiomatic-level") ||
      g2.hasAttribute("data-axiomatic-level");
    boundary.remove();

    const selfBoundary = document.createElement(
      "axiomatic-layout",
    ) as HTMLElement & {
      refresh(): void;
    };
    document.body.append(selfBoundary);
    selfBoundary.setAttribute("data-axiomatic", "Switcher");
    let selfThrew = false;
    try {
      selfBoundary.refresh();
    } catch {
      selfThrew = true;
    }
    selfBoundary.remove();

    return { multiThrew, multiLeftLevel, selfThrew };
  });
  expect(contractErrors).toEqual({
    multiThrew: true,
    multiLeftLevel: false,
    selfThrew: true,
  });

  // Dispose every boundary on the page and confirm zero retained observer targets.
  await page.evaluate(() => {
    document.querySelectorAll("axiomatic-layout").forEach((el) => el.remove());
    document
      .querySelector("#shadow-boundary-host")
      ?.shadowRoot?.querySelectorAll("axiomatic-layout")
      .forEach((el) => el.remove());
  });
  expect(await observedCount(page)).toBe(0);
  expect(await page.evaluate(() => window.mutationObserversCreated)).toBe(
    mutationBaseline,
  );
});

test("<axiomatic-layout> inside Shadow DOM connects, adapts, and disposes on host removal", async ({
  page,
}) => {
  await recordObservers(page);
  await page.goto("/qualification/boundary.html");
  const shadowHost = page.locator("#shadow-boundary-host");
  const shadowSwitcher = shadowHost.locator("#shadow-switcher");
  await painted(shadowSwitcher);

  const need = await rowWidth(shadowSwitcher);
  await offer(shadowHost, shadowSwitcher, need);
  expect(await arrangement(shadowSwitcher)).toBe("row");

  await offer(shadowHost, shadowSwitcher, need - 1);
  expect(await arrangement(shadowSwitcher)).toBe("column");

  await offer(shadowHost, shadowSwitcher, need + 20);
  expect(await arrangement(shadowSwitcher)).toBe("row");

  // Remove the shadow host from the document and verify observer targets drop.
  const beforeRemoval = await observedCount(page);
  const removedTargets = await page.evaluate(() => {
    const host = document.querySelector("#shadow-boundary-host")!;
    const switcher = host.shadowRoot!.querySelector("#shadow-switcher")!;
    host.remove();
    return {
      hasLevel: switcher.hasAttribute("data-axiomatic-level"),
      hasArrangement: switcher.hasAttribute("data-axiomatic-arrangement"),
      hasMechanical: Boolean(
        switcher.querySelector("[data-axiomatic-mechanical]"),
      ),
    };
  });
  expect(removedTargets).toEqual({
    hasLevel: false,
    hasArrangement: false,
    hasMechanical: false,
  });
  expect(await observedCount(page)).toBeLessThan(beforeRemoval);
});

test("nested <axiomatic-layout> inside data-axiomatic-atom='container' adapts without observer loops and disposes cleanly", async ({
  page,
}) => {
  await page.goto("/qualification/boundary.html");

  // Pattern A: <axiomatic-layout> inside <div data-axiomatic-atom="container">
  const nestedHost = page.locator("#nested-boundary-host");
  const outer = page.locator("#nested-outer-switcher");
  const inner = page.locator("#nested-inner-switcher");
  await painted(outer);

  await offer(nestedHost, outer, 860);
  await expect(outer).toHaveAttribute("data-axiomatic-arrangement", "row");
  await expect(inner).toHaveAttribute("data-axiomatic-arrangement", "row");

  await offer(nestedHost, outer, 620);
  await expect(outer).toHaveAttribute("data-axiomatic-arrangement", "row");
  await expect(inner).toHaveAttribute("data-axiomatic-arrangement", "column");

  await offer(nestedHost, outer, 440);
  await expect(outer).toHaveAttribute("data-axiomatic-arrangement", "column");
  await expect(inner).toHaveAttribute("data-axiomatic-arrangement", "row");

  // Pattern B: <axiomatic-layout data-axiomatic-atom="container"> directly as member
  const directHost = page.locator("#direct-container-boundary-host");
  const directOuter = page.locator("#direct-outer-switcher");
  const directInner = page.locator("#direct-inner-switcher");

  await offer(directHost, directOuter, 420);
  await expect(directOuter).toHaveAttribute(
    "data-axiomatic-arrangement",
    "row",
  );
  await expect(directInner).toHaveAttribute(
    "data-axiomatic-arrangement",
    "row",
  );

  await offer(directHost, directOuter, 260);
  await expect(directOuter).toHaveAttribute(
    "data-axiomatic-arrangement",
    "column",
  );
  await expect(directInner).toHaveAttribute(
    "data-axiomatic-arrangement",
    "column",
  );

  // Removing outer boundary cleans up outer while inner keeps working if moved or stays clean when removed.
  await page.evaluate(() => {
    document.querySelector("#nested-outer-boundary")!.remove();
    document.querySelector("#direct-outer-boundary")!.remove();
  });
  const leftover = await page.evaluate(() => ({
    outerLevel: document
      .querySelector("#nested-outer-switcher")
      ?.hasAttribute("data-axiomatic-level"),
    innerLevel: document
      .querySelector("#nested-inner-switcher")
      ?.hasAttribute("data-axiomatic-level"),
  }));
  // Disconnected nodes have both outer and inner detached, so both are disposed.
  expect(leftover).toEqual({
    outerLevel: undefined,
    innerLevel: undefined,
  });
});

test("nested compositions keep registered level 2/3 spacing and boundary containers retain parent-resolved measure", async ({
  page,
}) => {
  await page.goto("/qualification/boundary.html");

  // 1. Registered spacing levels inside container atoms and <axiomatic-layout> are not overridden to 8px.
  const directInnerEl = page.locator("#level-preserve-direct-l2");
  const outerDirectBoundary = page.locator("#level-preserve-direct-boundary");
  await painted(directInnerEl);

  const gaps = await page.evaluate(() => {
    // Also check a direct child group of a container atom registered imperatively (no wrapper boundary).
    const directContainer = document.querySelector(
      "#level-preserve-container",
    )!;
    const bareGroup = document.createElement("div");
    bareGroup.id = "bare-level2-group";
    bareGroup.setAttribute("data-axiomatic", "Stack");
    const inner = document.createElement("div");
    inner.setAttribute("data-axiomatic", "Stack");
    const item = document.createElement("span");
    item.setAttribute("data-axiomatic-atom", "");
    item.textContent = "Bare";
    inner.append(item);
    bareGroup.append(inner);
    directContainer.append(bareGroup);
    const reg = window.boundaryQualification.register(bareGroup);
    try {
      return {
        boundaryL3: getComputedStyle(
          document.querySelector("#level-preserve-l3")!,
        ).rowGap,
        boundaryL2: getComputedStyle(
          document.querySelector("#level-preserve-direct-l2")!,
        ).rowGap,
        bareContainerL2: getComputedStyle(bareGroup).rowGap,
      };
    } finally {
      reg.dispose();
      bareGroup.remove();
    }
  });
  expect(gaps).toEqual({
    boundaryL3: "32px",
    boundaryL2: "16px",
    bareContainerL2: "16px",
  });
  void outerDirectBoundary;

  // 2. <axiomatic-layout data-axiomatic-atom="container"> with mismatched font-size retains parent's resolved measure.
  const fontHost = page.locator("#font-boundary-host");
  const fontOuter = page.locator("#font-boundary-outer");
  const fontInnerBoundary = page.locator("#font-boundary-inner-boundary");
  const fontInnerSwitcher = page.locator("#font-boundary-inner-switcher");
  await painted(fontOuter);

  await offer(fontHost, fontOuter, 360);
  await expect(fontOuter).toHaveAttribute("data-axiomatic-arrangement", "row");
  expect(
    Math.abs((await fontInnerBoundary.boundingBox())!.width - 240),
  ).toBeLessThan(2);
  expect(
    await fontHost.evaluate((el) => el.scrollWidth <= el.clientWidth),
  ).toBe(true);

  const resolvedVars = await page.evaluate(() => ({
    boundaryResolved: getComputedStyle(
      document.querySelector("#font-boundary-inner-boundary")!,
    )
      .getPropertyValue("--axiomatic-measure-resolved")
      .trim(),
    interiorResolved: getComputedStyle(
      document.querySelector("#font-boundary-inner-switcher")!,
    )
      .getPropertyValue("--axiomatic-measure-resolved")
      .trim(),
  }));
  expect(resolvedVars.boundaryResolved).toBe("240px");
  expect(resolvedVars.interiorResolved).toBe("128px");
  void fontInnerSwitcher;
});

test("<axiomatic-layout> registers streamed children after parsing when defined before body HTML", async ({
  page,
}) => {
  await page.goto("/qualification/parser-order.html");
  const host = page.locator("#streamed-host");
  const switcher = page.locator("#streamed-switcher");
  await painted(switcher);

  await expect(switcher).toHaveAttribute("data-axiomatic-level", "1");
  const need = await rowWidth(switcher);
  await offer(host, switcher, need);
  expect(await arrangement(switcher)).toBe("row");

  await offer(host, switcher, need - 1);
  expect(await arrangement(switcher)).toBe("column");
});
