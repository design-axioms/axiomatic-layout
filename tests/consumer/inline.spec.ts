import type { Page } from "@playwright/test";
import { expect, painted, test } from "./consumer.ts";

declare global {
  interface Window {
    inlineObserved?: Set<Element>[];
    inlineQualification?: {
      propReg: { refresh(): void; dispose(): void };
      monoReg: { refresh(): void; dispose(): void };
      shadowReg: { refresh(): void; dispose(): void };
    };
  }
}

async function trackResizeObservers(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const NativeResizeObserver = window.ResizeObserver;
    window.inlineObserved = [];
    window.ResizeObserver = class extends NativeResizeObserver {
      readonly targets = new Set<Element>();
      constructor(callback: ResizeObserverCallback) {
        super(callback);
        window.inlineObserved!.push(this.targets);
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

test.describe("Zero-JS SSR defaults for @design-axioms/layout/inline.css", () => {
  test.use({ javaScriptEnabled: false });

  test("groups render inline, flat separators are visible, and source stays hidden without JS", async ({
    page,
  }) => {
    await page.goto("/qualification/inline-nojs.html");

    const state = await page.evaluate(() => {
      const group = document.getElementById("ssr-group")!;
      const source = document.getElementById("ssr-source")!;
      const flat = document.getElementById("ssr-flat")!;
      const br = document.getElementById("ssr-br")!;
      return {
        groupDisplay: getComputedStyle(group).display,
        sourceDisplay: getComputedStyle(source).display,
        flatDisplay: getComputedStyle(flat).display,
        beforeContent: getComputedStyle(br, "::before").content,
        stateAttr: group.getAttribute("data-axm-inline-state"),
      };
    });

    expect(state).toEqual({
      groupDisplay: "inline",
      sourceDisplay: "none",
      flatDisplay: "inline",
      beforeContent: "none",
      stateAttr: null,
    });
  });
});

test("InlineSwitcher proportional 1px zero-flap sweep, nested span breaks, Shadow DOM, <axiomatic-layout>, and dispose()", async ({
  page,
}) => {
  await trackResizeObservers(page);
  await page.goto("/qualification/inline.html");
  await painted(page.locator("#prop-root"));

  const propTextBefore = await page.locator("#prop-root").textContent();

  // Wide: both outer and inner groups fit flat.
  await expect
    .poll(() =>
      page.evaluate(() => [
        document
          .getElementById("prop-outer")!
          .getAttribute("data-axm-inline-state"),
        document
          .getElementById("prop-inner")!
          .getAttribute("data-axm-inline-state"),
      ]),
    )
    .toEqual(["flat", "flat"]);

  // 1px sweep across both the inner and outer transition thresholds: 0 flaps, monotonic!
  const sweep = await page.evaluate(async () => {
    const host = document.getElementById("prop-host")!;
    const outer = document.getElementById("prop-outer")!;
    const inner = document.getElementById("prop-inner")!;
    const setW = async (w: number) => {
      host.style.inlineSize = `${w}px`;
      await new Promise((r) =>
        requestAnimationFrame(() =>
          requestAnimationFrame(() => requestAnimationFrame(r)),
        ),
      );
      return `${outer.getAttribute("data-axm-inline-state")}/${inner.getAttribute("data-axm-inline-state")}`;
    };

    const runBracket = async (
      start: number,
      end: number,
    ): Promise<{
      flaps: number;
      sequence: Array<{ w: number; state: string }>;
    }> => {
      let flaps = 0;
      const sequence: Array<{ w: number; state: string }> = [];
      for (let w = start; w <= end; w++) {
        const state = await setW(w);
        let localFlaps = 0;
        const mo = new MutationObserver(() => {
          localFlaps++;
        });
        mo.observe(outer, {
          attributes: true,
          subtree: true,
          attributeFilter: ["data-axm-inline-state", "data-axm-inline-active"],
        });
        for (let f = 0; f < 4; f++) {
          await new Promise((r) => requestAnimationFrame(r));
        }
        mo.disconnect();
        flaps += localFlaps;
        sequence.push({ w, state });
      }
      return { flaps, sequence };
    };

    let innerLastBreak = 180;
    let innerFirstFlat = 640;
    let outerLastBreak = 180;
    let outerFirstFlat = 640;
    for (let w = 180; w <= 640; w += 10) {
      const st = await setW(w);
      if (st.endsWith("/break")) innerLastBreak = w;
      else if (st.endsWith("/flat") && innerFirstFlat === 640)
        innerFirstFlat = w;
      if (!st.startsWith("flat/")) outerLastBreak = w;
      else if (st === "flat/flat") {
        outerFirstFlat = w;
        break;
      }
    }

    const b1 = await runBracket(
      Math.max(160, innerLastBreak - 6),
      Math.min(640, innerFirstFlat + 6),
    );
    const b2Start = Math.max(
      Math.min(640, innerFirstFlat + 7),
      outerLastBreak - 6,
    );
    const b2 =
      b2Start <= Math.min(640, outerFirstFlat + 6)
        ? await runBracket(b2Start, Math.min(640, outerFirstFlat + 6))
        : { flaps: 0, sequence: [] };
    return {
      flaps: b1.flaps + b2.flaps,
      sequence: [...b1.sequence, ...b2.sequence],
    };
  });

  expect(sweep.flaps).toBe(0);
  const firstFlatIdx = sweep.sequence.findIndex((s) => s.state === "flat/flat");
  const lastBreakIdx = sweep.sequence.findLastIndex(
    (s) => s.state === "break/break",
  );
  expect(firstFlatIdx).toBeGreaterThan(lastBreakIdx);

  // At narrow width (220px): nested break inside syntax span gets data-axm-inline-active,
  // flat child hides, indent grows for nested group, and textContent stays identical.
  await page.evaluate(() => {
    document.getElementById("prop-host")!.style.inlineSize = "220px";
  });
  await painted(page.locator("#prop-root"));

  const brokenState = await page.evaluate(() => {
    const brOuter = document.getElementById("prop-br-outer")!;
    const brNested = document.getElementById("prop-br-inner-2")!;
    const flatNested = document.getElementById("prop-flat-nested")!;
    return {
      outerActive: brOuter.hasAttribute("data-axm-inline-active"),
      nestedActive: brNested.hasAttribute("data-axm-inline-active"),
      flatNestedDisplay: getComputedStyle(flatNested).display,
      outerIndent: brOuter.style.getPropertyValue("--axm-inline-indent"),
      nestedIndent: brNested.style.getPropertyValue("--axm-inline-indent"),
      outerAfterW: parseFloat(getComputedStyle(brOuter, "::after").width),
      nestedAfterW: parseFloat(getComputedStyle(brNested, "::after").width),
      text: document.getElementById("prop-root")!.textContent,
    };
  });
  expect(brokenState.outerActive).toBe(true);
  expect(brokenState.nestedActive).toBe(true);
  expect(brokenState.flatNestedDisplay).toBe("none");
  expect(brokenState.outerIndent).toBe(
    "calc(1 * var(--axm-inline-indent-step, 1.25em))",
  );
  expect(brokenState.nestedIndent).toBe(
    "calc(2 * var(--axm-inline-indent-step, 1.25em))",
  );
  expect(brokenState.nestedAfterW).toBeGreaterThan(brokenState.outerAfterW);
  expect(brokenState.text).toBe(propTextBefore);

  // <axiomatic-layout> declarative boundary wraps InlineSwitcher cleanly.
  await page.evaluate(() => {
    document.getElementById("decl-host")!.style.inlineSize = "160px";
  });
  await painted(page.locator("#decl-inline-root"));
  expect(
    await page.locator("#decl-group").getAttribute("data-axm-inline-state"),
  ).toBe("break");

  // Shadow DOM InlineSwitcher breaks inside shadow root.
  await page.evaluate(() => {
    document.getElementById("shadow-inline-host")!.style.inlineSize = "160px";
  });
  await painted(page.locator("#shadow-inline-host"));
  expect(
    await page.evaluate(() =>
      document
        .getElementById("shadow-inline-host")!
        .shadowRoot!.getElementById("shadow-group")!
        .getAttribute("data-axm-inline-state"),
    ),
  ).toBe("break");

  // Clean dispose removes all owned attrs, probes, and RO targets.
  await page.evaluate(() => {
    window.inlineQualification!.propReg.dispose();
    window.inlineQualification!.monoReg.dispose();
    window.inlineQualification!.shadowReg.dispose();
    document.getElementById("decl-inline-boundary")!.remove();
  });
  await painted(page.locator("#prop-root"));

  const afterDispose = await page.evaluate(() => ({
    propState: document
      .getElementById("prop-outer")!
      .hasAttribute("data-axm-inline-state"),
    propActive: document
      .getElementById("prop-br-inner-2")!
      .hasAttribute("data-axm-inline-active"),
    propIndent: document
      .getElementById("prop-br-inner-2")!
      .style.getPropertyValue("--axm-inline-indent"),
    propMeasuring: document
      .getElementById("prop-root")!
      .hasAttribute("data-axm-measuring"),
    propProbes: document.querySelectorAll("#prop-root [data-axm-mechanical]")
      .length,
    monoProbes: document.querySelectorAll("#mono-pre [data-axm-mechanical]")
      .length,
    monoState: document
      .getElementById("mono-group-1")!
      .hasAttribute("data-axm-inline-state"),
    observedTargets: (window.inlineObserved ?? []).reduce(
      (sum, set) => sum + set.size,
      0,
    ),
  }));

  expect(afterDispose).toEqual({
    propState: false,
    propActive: false,
    propIndent: "",
    propMeasuring: false,
    propProbes: 0,
    monoProbes: 0,
    monoState: false,
    observedTargets: 0,
  });
});

test("InlineSwitcher monospace 1px zero-flap sweep, 100ch ruler, explicit ch indent, and observeTargets fold", async ({
  page,
}) => {
  await page.goto("/qualification/inline.html");
  await painted(page.locator("#mono-pre"));

  // Mechanical 100ch ruler present with aria-hidden and data-uncopied.
  const initialMono = await page.evaluate(() => {
    const ruler = document.querySelector(
      "#mono-pre [data-axm-mechanical='inline-ruler']",
    );
    return {
      hasRuler: Boolean(ruler),
      ariaHidden: ruler?.getAttribute("aria-hidden"),
      uncopied: ruler?.hasAttribute("data-uncopied"),
      line1State: document
        .getElementById("mono-group-1")!
        .getAttribute("data-axm-inline-state"),
      foldLineState: document
        .getElementById("mono-group-2")!
        .getAttribute("data-axm-inline-state"),
    };
  });
  expect(initialMono).toEqual({
    hasRuler: true,
    ariaHidden: "true",
    uncopied: true,
    line1State: "flat",
    foldLineState: null, // collapsed fold skipped!
  });

  // 1px zero-flap sweep around monospace transition threshold.
  const monoSweep = await page.evaluate(async () => {
    const host = document.getElementById("mono-host")!;
    const group = document.getElementById("mono-group-1")!;
    const setW = async (w: number) => {
      host.style.inlineSize = `${w}px`;
      await new Promise((r) =>
        requestAnimationFrame(() =>
          requestAnimationFrame(() => requestAnimationFrame(r)),
        ),
      );
      return group.getAttribute("data-axm-inline-state");
    };

    let lastBreak = 220;
    let firstFlat = 560;
    for (let w = 220; w <= 560; w += 8) {
      const st = await setW(w);
      if (st === "break") lastBreak = w;
      else if (st === "flat") {
        firstFlat = w;
        break;
      }
    }

    const start = Math.max(200, lastBreak - 10);
    const end = Math.min(580, firstFlat + 10);
    let flaps = 0;
    const sequence: Array<{ w: number; state: string | null }> = [];
    for (let w = start; w <= end; w++) {
      const state = await setW(w);
      let localFlaps = 0;
      const mo = new MutationObserver(() => {
        localFlaps++;
      });
      mo.observe(group, {
        attributes: true,
        attributeFilter: ["data-axm-inline-state"],
      });
      for (let f = 0; f < 4; f++) {
        await new Promise((r) => requestAnimationFrame(r));
      }
      mo.disconnect();
      flaps += localFlaps;
      sequence.push({ w, state });
    }
    return { flaps, sequence };
  });

  expect(monoSweep.flaps).toBe(0);
  const firstFlatMono = monoSweep.sequence.findIndex((s) => s.state === "flat");
  const lastBreakMono = monoSweep.sequence.findLastIndex(
    (s) => s.state === "break",
  );
  expect(firstFlatMono).toBeGreaterThan(lastBreakMono);

  // At narrow 240px width: nested break inside .hl-space gets active + 2ch indent,
  // flat[data-uncopied] hides, and opening <details> fold triggers fold line reflow.
  await page.evaluate(() => {
    document.getElementById("mono-host")!.style.inlineSize = "240px";
  });
  await painted(page.locator("#mono-pre"));

  const narrowMono = await page.evaluate(() => {
    const pre = document.getElementById("mono-pre")!;
    const br2 = document.getElementById("mono-br-2")!;
    const flat2 = document.getElementById("mono-flat-2")!;
    return {
      state: document
        .getElementById("mono-group-1")!
        .getAttribute("data-axm-inline-state"),
      br2Active: br2.hasAttribute("data-axm-inline-active"),
      br2Indent: br2.style.getPropertyValue("--axm-inline-indent"),
      flat2Display: getComputedStyle(flat2).display,
      overflowX: pre.scrollWidth > pre.clientWidth,
    };
  });
  expect(narrowMono).toEqual({
    state: "break",
    br2Active: true,
    br2Indent: "2ch",
    flat2Display: "none",
    overflowX: false,
  });

  await page.click("#mono-fold > summary");
  await expect(page.locator("#mono-group-2")).toHaveAttribute(
    "data-axm-inline-state",
    "break",
  );
});
