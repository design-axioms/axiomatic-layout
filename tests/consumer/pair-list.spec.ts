import type { Locator, Page } from "@playwright/test";
import { expect, offer, painted, test } from "./consumer.ts";

declare global {
  interface Window {
    observed: Set<Element>[];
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
  });
}

function observedCount(page: Page): Promise<number> {
  return page.evaluate(() =>
    window.observed.reduce((sum, set) => sum + set.size, 0),
  );
}

async function rowGeometry(pairList: Locator) {
  return pairList.evaluate((el) => {
    const rows = Array.from(
      el.querySelectorAll<HTMLElement>(":scope > [data-axm-pair-row]"),
    );
    return rows.map((row) => {
      const dt = row.querySelector<HTMLElement>("dt")!;
      const dd = row.querySelector<HTMLElement>("dd")!;
      const dtBox = dt.getBoundingClientRect();
      const ddBox = dd.getBoundingClientRect();
      return {
        dtLeft: dtBox.left,
        dtRight: dtBox.right,
        dtTop: dtBox.top,
        dtBottom: dtBox.bottom,
        ddLeft: ddBox.left,
        ddRight: ddBox.right,
        ddTop: ddBox.top,
        ddBottom: ddBox.bottom,
      };
    });
  });
}

test.describe("PairList CSS-first SSR defaults without JS", () => {
  test.use({ javaScriptEnabled: false });

  test("PairList renders safe 1-column stack with zero browser dt/dd/dl margins when JS is disabled", async ({
    page,
  }) => {
    await page.goto("/qualification/nojs-ssr.html");
    const list = page.locator("#ssr-pair-list");

    const info = await list.evaluate((el) => {
      const s = getComputedStyle(el);
      const dt = document.querySelector("#ssr-pair-dt-1")!;
      const dd = document.querySelector("#ssr-pair-dd-1")!;
      const dtBox = dt.getBoundingClientRect();
      const ddBox = dd.getBoundingClientRect();
      const ddStyle = getComputedStyle(dd);
      return {
        display: s.display,
        marginTop: s.marginTop,
        marginBottom: s.marginBottom,
        ddMarginStart: ddStyle.marginInlineStart,
        hasPairsAttr: el.hasAttribute("data-axm-pairs-layout"),
        stackedVertically: ddBox.top >= dtBox.bottom,
        sameLeftEdge: Math.abs(ddBox.left - dtBox.left) < 1,
      };
    });

    expect(info).toEqual({
      display: "grid",
      marginTop: "0px",
      marginBottom: "0px",
      ddMarginStart: "0px",
      hasPairsAttr: false,
      stackedVertically: true,
      sameLeftEdge: true,
    });
  });
});

test("PairList aligns short keys below 46rem via subgrid and sweeps 1px with zero flap", async ({
  page,
}) => {
  await page.goto("/qualification/pair-list.html");
  const host = page.locator("#pl-short-host");
  const shortList = page.locator("#pl-short");
  await painted(shortList);

  // At 700px (< 46rem = 736px), short keys align in shared subgrid columns.
  await expect(shortList).toHaveAttribute("data-axm-pairs-layout", "aligned");
  const alignedRows = await rowGeometry(shortList);
  expect(alignedRows).toHaveLength(3);
  const firstDdLeft = alignedRows[0]!.ddLeft;
  for (const r of alignedRows) {
    expect(Math.abs(r.ddLeft - firstDdLeft)).toBeLessThan(1);
    expect(r.ddLeft).toBeGreaterThan(r.dtRight);
  }

  // Compute exact threshold from fit-invariant CSS probes & key widths.
  const thresholdEstimate = await shortList.evaluate((el) => {
    const style = getComputedStyle(el);
    const gap = parseFloat(style.columnGap);
    const track = parseFloat(style.getPropertyValue("--axm-pair-key-track"));
    const vmin = el
      .querySelector<HTMLElement>("[data-axm-ruler='value-min']")!
      .getBoundingClientRect().width;
    return Math.round(track + gap + vmin);
  });

  // 1px sweep across 45 pixels around threshold: strictly monotonic stacked -> aligned.
  const start = Math.max(160, thresholdEstimate - 22);
  const end = thresholdEstimate + 22;
  const sequence: string[] = [];
  for (let w = start; w <= end; w++) {
    await offer(host, shortList, w);
    const mode = await shortList.getAttribute("data-axm-pairs-layout");
    expect(mode === "aligned" || mode === "stacked").toBe(true);
    sequence.push(mode!);
  }
  const firstAligned = sequence.indexOf("aligned");
  expect(firstAligned).toBeGreaterThan(0);
  expect(sequence.slice(0, firstAligned).every((m) => m === "stacked")).toBe(
    true,
  );
  expect(sequence.slice(firstAligned).every((m) => m === "aligned")).toBe(true);

  // Hold at the exact threshold pixels across 15 animation frames: 0 flaps.
  const thresholdWidth = start + firstAligned - 1;
  for (const w of [thresholdWidth, thresholdWidth + 1]) {
    await offer(host, shortList, w);
    const transitions = await shortList.evaluate(
      (el) =>
        new Promise<number>((resolve) => {
          let last = el.getAttribute("data-axm-pairs-layout");
          let changes = 0;
          let remaining = 15;
          const tick = () => {
            const cur = el.getAttribute("data-axm-pairs-layout");
            if (cur !== last) {
              changes++;
              last = cur;
            }
            if (--remaining <= 0) resolve(changes);
            else requestAnimationFrame(tick);
          };
          requestAnimationFrame(tick);
        }),
    );
    expect(transitions).toBe(0);
  }
});

test("PairList enforces D4 atomic stack for long keys and opt-in data-axm-key-wrap='allow' with 1px sweep", async ({
  page,
}) => {
  await page.goto("/qualification/pair-list.html");
  const host = page.locator("#pl-long-host");
  const longList = page.locator("#pl-long");
  await painted(longList);

  // At 720px, long TS identifier exceeds 0.4 * 720 = 288px, so ALL rows stack atomically.
  await expect(longList).toHaveAttribute("data-axm-pairs-layout", "stacked");
  const stackedRows = await rowGeometry(longList);
  for (const r of stackedRows) {
    expect(r.ddTop).toBeGreaterThanOrEqual(r.dtBottom - 1);
  }

  // Opt in to data-axm-key-wrap="allow": aligns with key track capped at ceil(0.4 * slot).
  await longList.evaluate((el) =>
    el.setAttribute("data-axm-key-wrap", "allow"),
  );
  await expect(longList).toHaveAttribute("data-axm-pairs-layout", "aligned");
  const wrapMetrics = await longList.evaluate((el) => {
    const slot = el
      .querySelector<HTMLElement>("[data-axm-mechanical='slot']")!
      .getBoundingClientRect().width;
    const track = parseFloat(
      getComputedStyle(el).getPropertyValue("--axm-pair-key-track"),
    );
    const longDt = el
      .querySelectorAll<HTMLElement>("dt")[1]!
      .getBoundingClientRect();
    const longDd = el
      .querySelectorAll<HTMLElement>("dd")[1]!
      .getBoundingClientRect();
    return {
      slot,
      track,
      expectedCap: Math.ceil(slot * 0.4),
      dtRight: longDt.right,
      ddLeft: longDd.left,
      dtHeight: longDt.height,
    };
  });
  expect(
    Math.abs(wrapMetrics.track - wrapMetrics.expectedCap),
  ).toBeLessThanOrEqual(1);
  expect(wrapMetrics.dtRight).toBeLessThanOrEqual(wrapMetrics.ddLeft);

  // 1px sweep across the wrap-mode threshold: min(maxKey, 0.4 * W) + gap + valueMin <= W
  // => W* = (gap + valueMin) / 0.6.
  const wrapThreshold = await longList.evaluate((el) => {
    const gap = parseFloat(getComputedStyle(el).columnGap);
    const vmin = el
      .querySelector<HTMLElement>("[data-axm-ruler='value-min']")!
      .getBoundingClientRect().width;
    return Math.round((gap + vmin) / 0.6);
  });
  const start = Math.max(160, wrapThreshold - 22);
  const end = wrapThreshold + 22;
  const sequence: string[] = [];
  for (let w = start; w <= end; w++) {
    await offer(host, longList, w);
    const mode = await longList.getAttribute("data-axm-pairs-layout");
    sequence.push(mode!);
  }
  const firstAligned = sequence.indexOf("aligned");
  expect(firstAligned).toBeGreaterThan(0);
  expect(sequence.slice(0, firstAligned).every((m) => m === "stacked")).toBe(
    true,
  );
  expect(sequence.slice(firstAligned).every((m) => m === "aligned")).toBe(true);
});

test("PairList integrates with data-axm-attachment, container nesting, live mutations, and clean disposal", async ({
  page,
}) => {
  await recordObservers(page);
  await page.goto("/qualification/pair-list.html");
  await painted(page.locator("#pl-distinct"));

  // 1. data-axm-attachment overrides level without leaking from parent section Stack.
  const attachmentMetrics = await page.evaluate(() => {
    const read = (sel: string) => {
      const s = getComputedStyle(document.querySelector(sel)!);
      return { rowGap: s.rowGap, columnGap: s.columnGap };
    };
    return {
      distinct: read("#pl-distinct"),
      child: read("#pl-default-child"),
    };
  });
  expect(attachmentMetrics.distinct).toEqual({
    rowGap: "16px",
    columnGap: "24px",
  });
  expect(attachmentMetrics.child).toEqual({
    rowGap: "8px",
    columnGap: "20px",
  });

  // 2. Container-nested PairList adapts alongside enclosing Switcher with zero ResizeObserver loops.
  const containerHost = page.locator("#pl-container-host");
  const outer = page.locator("#pl-container-outer");
  const nested = page.locator("#pl-nested");
  await offer(containerHost, outer, 860);
  await expect(outer).toHaveAttribute("data-axm-arrangement", "row");
  await expect(nested).toHaveAttribute("data-axm-pairs-layout", "aligned");

  await offer(containerHost, outer, 280);
  await expect(outer).toHaveAttribute("data-axm-arrangement", "column");
  await expect(nested).toHaveAttribute("data-axm-pairs-layout", "stacked");

  // 2b. Direct-child key typography selectors, custom elements inside keys (constructed
  //     exactly once — never cloned!), and empty->repopulate refresh cycles all settle cleanly.
  const liveContractResult = await page.evaluate(async () => {
    let constructions = 0;
    let connections = 0;
    if (!customElements.get("test-key-badge")) {
      customElements.define(
        "test-key-badge",
        class extends HTMLElement {
          constructor() {
            super();
            constructions++;
          }
          connectedCallback() {
            connections++;
            if (!this.textContent) this.textContent = "badge";
          }
        },
      );
    }

    const style = document.createElement("style");
    style.textContent = `#pl-direct-child > [data-axm-pair-row] > dt { font-size: 32px; }`;
    document.head.append(style);

    const host = document.createElement("div");
    host.className = "host";
    host.style.inlineSize = "480px";
    host.innerHTML = `
      <axiomatic-layout id="pl-direct-boundary">
        <dl id="pl-direct-child" data-axm="PairList">
          <div data-axm-pair-row>
            <dt><test-key-badge>longDirectChildKey</test-key-badge></dt>
            <dd>Direct-child selector typography must trigger atomic stack.</dd>
          </div>
        </dl>
      </axiomatic-layout>`;
    document.body.append(host);

    const raf = () =>
      new Promise<void>((r) =>
        requestAnimationFrame(() => requestAnimationFrame(() => r())),
      );
    await raf();

    const dl = host.querySelector<HTMLElement>("#pl-direct-child")!;
    const boundary = host.querySelector<HTMLElement & { refresh(): void }>(
      "#pl-direct-boundary",
    )!;
    const layoutWithDirectChild = dl.getAttribute("data-axm-pairs-layout");

    // Empty and repopulate identical row in one synchronous task, then shrink host.
    const row = dl.querySelector<HTMLElement>("[data-axm-pair-row]")!;
    row.remove();
    boundary.refresh();
    dl.append(row);
    boundary.refresh();
    // Shrink font so it aligns at 480px, then narrow host to 220px so it must stack again.
    style.textContent = `#pl-direct-child > [data-axm-pair-row] > dt { font-size: 14px; }`;
    await raf();
    const afterRepopulateWide = dl.getAttribute("data-axm-pairs-layout");
    host.style.inlineSize = "220px";
    await raf();
    const afterRepopulateNarrow = dl.getAttribute("data-axm-pairs-layout");

    host.remove();
    style.remove();
    return {
      constructions,
      connections,
      layoutWithDirectChild,
      afterRepopulateWide,
      afterRepopulateNarrow,
    };
  });
  expect(liveContractResult.constructions).toBe(1);
  // Connected once on initial mount, once on re-append of the exact same live node (never cloned).
  expect(liveContractResult.connections).toBe(2);
  expect(liveContractResult.layoutWithDirectChild).toBe("stacked");
  expect(liveContractResult.afterRepopulateWide).toBe("aligned");
  expect(liveContractResult.afterRepopulateNarrow).toBe("stacked");

  // 2c. Wide-to-narrow and narrow-to-wide under `data-axm-key-wrap="allow"` unwraps
  //     a previously wrapped multi-word key back to its natural width (zero latching).
  const unwrapResult = await page.evaluate(async () => {
    // Make sure the narrow host genuinely wraps the key (so ceiling < natural width),
    // then widen well past natural width / 0.4 so the key unwraps onto one line
    // regardless of OS/font metrics (Ubuntu Liberation/DejaVu vs macOS SF Pro).
    const host = document.createElement("div");
    host.className = "host";
    host.style.inlineSize = "520px";
    host.innerHTML = `
      <axiomatic-layout>
        <dl id="pl-unwrap" data-axm="PairList" data-axm-key-wrap="allow">
          <div data-axm-pair-row>
            <dt>alpha beta gamma delta epsilon zeta eta theta</dt>
            <dd>Value description alongside a multi-word wrappable key.</dd>
          </div>
        </dl>
      </axiomatic-layout>`;
    document.body.append(host);
    const raf = () =>
      new Promise<void>((r) =>
        requestAnimationFrame(() => requestAnimationFrame(() => r())),
      );
    await raf();
    const dl = host.querySelector<HTMLElement>("#pl-unwrap")!;
    const dt = dl.querySelector<HTMLElement>("dt")!;
    const narrowRect = dt.getBoundingClientRect();
    const narrowLayout = dl.getAttribute("data-axm-pairs-layout");
    host.style.inlineSize = "1400px";
    await raf();
    const wideRect = dt.getBoundingClientRect();
    const wideLayout = dl.getAttribute("data-axm-pairs-layout");
    host.remove();
    return {
      narrowLayout,
      wideLayout,
      narrowWidth: narrowRect.width,
      wideWidth: wideRect.width,
      narrowHeight: narrowRect.height,
      wideHeight: wideRect.height,
    };
  });
  expect(unwrapResult.narrowLayout).toBe("aligned");
  expect(unwrapResult.wideLayout).toBe("aligned");
  expect(unwrapResult.wideWidth).toBeGreaterThan(unwrapResult.narrowWidth);
  expect(unwrapResult.wideHeight).toBeLessThan(unwrapResult.narrowHeight);

  // 3. Live DOM mutation & key typography changes (via MutationObserver) update key width
  // through ResizeObserver probes without ever calling getBoundingClientRect() on live keys
  // or mutating live inline longhands.
  const swapList = page.locator("#pl-swap");
  await expect(swapList).toHaveAttribute("data-axm-pairs-layout", "aligned");
  expect(
    await swapList.evaluate((el) =>
      el.querySelector("dt")!.getAttribute("style"),
    ),
  ).toBe("white-space-collapse: preserve");

  // Instrument live key getBoundingClientRect() to assert zero forced-reflow reads during
  // live text/class/style mutations and value (<dd>) edits.
  await swapList.evaluate((el) => {
    const dt = el.querySelector("dt")!;
    (window as unknown as { __dtRectReads: number }).__dtRectReads = 0;
    const orig = dt.getBoundingClientRect.bind(dt);
    dt.getBoundingClientRect = () => {
      (window as unknown as { __dtRectReads: number }).__dtRectReads++;
      return orig();
    };
  });

  // Value-only (<dd>) mutations do not rebuild inert key mirrors or trigger forced reflow.
  await swapList.evaluate((el) => {
    const dd = el.querySelector("dd")!;
    dd.textContent = "Updated value text only";
  });
  await expect(swapList).toHaveAttribute("data-axm-pairs-layout", "aligned");

  // Changing key typography via class invalidates cached key width without refresh().
  await swapList.evaluate((el) => {
    const dt = el.querySelector("dt")!;
    dt.textContent = "longKeyTypographyCheck";
    dt.classList.add("grow-key");
  });
  await expect(swapList).toHaveAttribute("data-axm-pairs-layout", "stacked");

  // Restoring class returns to aligned, and inline style typography change also invalidates.
  await swapList.evaluate((el) => {
    const dt = el.querySelector("dt")!;
    dt.classList.remove("grow-key");
  });
  await expect(swapList).toHaveAttribute("data-axm-pairs-layout", "aligned");
  await swapList.evaluate((el) => {
    const dt = el.querySelector("dt")!;
    dt.style.fontSize = "44px";
  });
  await expect(swapList).toHaveAttribute("data-axm-pairs-layout", "stacked");
  expect(
    await page.evaluate(
      () => (window as unknown as { __dtRectReads: number }).__dtRectReads,
    ),
  ).toBe(0);

  // PairList inside data-axm="Switcher" data-axm-allocation="grow" shares extra row space.
  const growSwitcher = page.locator("#pl-grow-switcher");
  const growList = page.locator("#pl-grow-list");
  await expect(growSwitcher).toHaveAttribute("data-axm-arrangement", "row");
  await expect(growList).toHaveAttribute("data-axm-pairs-layout", "aligned");
  const growMetrics = await page.evaluate(() => {
    const sw = document.querySelector("#pl-grow-switcher")!;
    const atom = document.querySelector("#pl-grow-atom")!;
    const list = document.querySelector("#pl-grow-list")!;
    return {
      flexGrow: getComputedStyle(list).flexGrow,
      listWidth: list.getBoundingClientRect().width,
      availableRow:
        sw.getBoundingClientRect().width -
        atom.getBoundingClientRect().width -
        30,
    };
  });
  expect(growMetrics.flexGrow).toBe("1");
  expect(growMetrics.listWidth).toBeGreaterThan(growMetrics.availableRow);

  // Direct PairList inside non-grow Switcher keeps flex basis equal to reported requirement with zero overflow.
  const basisSwitcher = page.locator("#pl-row-basis-switcher");
  const basisList = page.locator("#pl-row-basis-list");
  await expect(basisSwitcher).toHaveAttribute("data-axm-arrangement", "row");
  await expect(basisList).toHaveAttribute("data-axm-pairs-layout", "stacked");
  const basisMetrics = await page.evaluate(() => {
    const host = document.querySelector("#pl-row-basis-host")!;
    const list = document.querySelector("#pl-row-basis-list")!;
    return {
      overflow: host.scrollWidth > host.clientWidth,
      listWidth: Math.round(list.getBoundingClientRect().width),
      startMeasure: parseFloat(
        getComputedStyle(list).getPropertyValue("--axm-pair-start-measure"),
      ),
    };
  });
  expect(basisMetrics.overflow).toBe(false);
  expect(
    Math.abs(basisMetrics.listWidth - basisMetrics.startMeasure),
  ).toBeLessThanOrEqual(1);

  // PairList inside Shelf (without enclosing Switcher) settles to stacked at its start-measure basis with zero ResizeObserver loops.
  const shelfList = page.locator("#pl-shelf-list");
  await expect(shelfList).toHaveAttribute("data-axm-pairs-layout", "stacked");
  const shelfMetrics = await page.evaluate(() => {
    const list = document.querySelector("#pl-shelf-list")!;
    return {
      listWidth: Math.round(list.getBoundingClientRect().width),
      startMeasure: parseFloat(
        getComputedStyle(list).getPropertyValue("--axm-pair-start-measure"),
      ),
    };
  });
  expect(
    Math.abs(shelfMetrics.listWidth - shelfMetrics.startMeasure),
  ).toBeLessThanOrEqual(1);

  // 4. Live swap PairList -> Stack via refresh() + boundary removal disposes cleanly.
  const swapCheck = await page.evaluate(() => {
    const boundary = document.querySelector(
      "#pl-swap-boundary",
    ) as HTMLElement & {
      refresh(): void;
    };
    const el = document.querySelector("#pl-swap")!;
    for (const row of el.querySelectorAll(":scope > [data-axm-pair-row]")) {
      row.removeAttribute("data-axm-pair-row");
      row.setAttribute("data-axm-atom", "");
    }
    el.setAttribute("data-axm", "Stack");
    boundary.refresh();
    return {
      hasPairsLayout: el.hasAttribute("data-axm-pairs-layout"),
      hasTrack: Boolean(
        (el as HTMLElement).style.getPropertyValue("--axm-pair-key-track"),
      ),
      hasMechanical: Boolean(el.querySelector("[data-axm-mechanical]")),
      level: el.getAttribute("data-axm-level"),
    };
  });
  expect(swapCheck).toEqual({
    hasPairsLayout: false,
    hasTrack: false,
    hasMechanical: false,
    level: "1",
  });

  // Dispose every boundary on the page and confirm zero retained observer targets & clean attributes.
  const disposedState = await page.evaluate(() => {
    const shortEl = document.querySelector("#pl-short")!;
    document.querySelectorAll("axiomatic-layout").forEach((b) => b.remove());
    return {
      hasLevel: shortEl.hasAttribute("data-axm-level"),
      hasPairsLayout: shortEl.hasAttribute("data-axm-pairs-layout"),
      hasStyle: shortEl.hasAttribute("style"),
      hasMechanical: Boolean(shortEl.querySelector("[data-axm-mechanical]")),
    };
  });
  expect(disposedState).toEqual({
    hasLevel: false,
    hasPairsLayout: false,
    hasStyle: false,
    hasMechanical: false,
  });
  expect(await observedCount(page)).toBe(0);
});
