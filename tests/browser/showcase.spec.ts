import { expect, test } from "@playwright/test";
import { showcaseAddress } from "./sizing/build-study.ts";

test.describe("Living Architecture Showcase", () => {
  test("micro → meso → macro specimens verify shipped primitives and working studies", async ({
    page,
  }) => {
    // Runs 6 specimens including 3 full 1px-stepped zero-flap sweeps; Linux WebKit CI can exceed 30s.
    test.slow();
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(`console.error: ${msg.text()}`);
    });

    await page.goto(showcaseAddress, { waitUntil: "load" });
    await expect(page.locator("#s1-file-heading")).toHaveAttribute(
      "data-axm-arrangement",
      "row",
    );

    // -------------------------------------------------------------------------
    // 1. Shipped Specimen 1: Split File Heading (real <axiomatic-layout>)
    //    - Exact -gap/2 divider centering on nested related actions
    //    - Dynamic 1px zero-flap sweep around the actual transition threshold
    // -------------------------------------------------------------------------
    await expect(async () => {
      const s1Wide = await page.evaluate(() => {
        const fh = document.getElementById("s1-file-heading")!;
        const actions = document.getElementById("s1-file-actions")!;
        const gapPx = Number.parseFloat(getComputedStyle(fh).columnGap);
        const inset = Number.parseFloat(
          getComputedStyle(actions, "::before").insetInlineStart,
        );
        return {
          arr: fh.getAttribute("data-axm-arrangement"),
          gapPx,
          inset,
        };
      });
      expect(s1Wide.arr).toBe("row");
      expect(Math.abs(s1Wide.inset + s1Wide.gapPx / 2)).toBeLessThan(0.5);
    }).toPass();

    const sweepResult = await page.evaluate(async () => {
      const slider = document.querySelector<HTMLInputElement>(
        "#specimen-1 [data-width-slider]",
      )!;
      const fh = document.getElementById("s1-file-heading")!;
      const setAndWait = async (w: number): Promise<string | null> => {
        slider.value = String(w);
        slider.dispatchEvent(new Event("input", { bubbles: true }));
        await new Promise((r) =>
          requestAnimationFrame(() => requestAnimationFrame(r)),
        );
        return fh.getAttribute("data-axm-arrangement");
      };

      // Locate transition bracket in 10px steps
      let lastCol = 400;
      let firstRow = 960;
      for (let w = 400; w <= 960; w += 10) {
        const arr = await setAndWait(w);
        if (arr === "column") lastCol = w;
        else if (arr === "row") {
          firstRow = w;
          break;
        }
      }

      // Sweep 1px-by-1px around [lastCol - 12, firstRow + 12]
      const start = Math.max(280, lastCol - 12);
      const end = Math.min(1040, firstRow + 12);
      let totalFlaps = 0;
      const sequence: Array<{ w: number; arr: string | null }> = [];
      for (let w = start; w <= end; w++) {
        const arr = await setAndWait(w);
        let flaps = 0;
        const mo = new MutationObserver(() => {
          flaps++;
        });
        mo.observe(fh, {
          attributes: true,
          attributeFilter: ["data-axm-arrangement"],
        });
        const frames = w === firstRow || w === firstRow - 1 ? 14 : 4;
        for (let f = 0; f < frames; f++) {
          await new Promise((r) => requestAnimationFrame(r));
        }
        mo.disconnect();
        totalFlaps += flaps;
        sequence.push({ w, arr });
      }
      return { start, end, totalFlaps, sequence };
    });

    expect(sweepResult.totalFlaps).toBe(0);
    const firstRowStep = sweepResult.sequence.find((s) => s.arr === "row");
    const lastColStep = [...sweepResult.sequence]
      .reverse()
      .find((s) => s.arr === "column");
    expect(firstRowStep).toBeDefined();
    expect(lastColStep).toBeDefined();
    expect(firstRowStep!.w).toBeGreaterThan(lastColStep!.w);
    await page.click("#specimen-1 [data-width-preset='860']");

    // -------------------------------------------------------------------------
    // 2. Shipped Specimen 2: Chapter Navigation Cards (real <axiomatic-layout>)
    // -------------------------------------------------------------------------
    await page.click("#specimen-2 [data-s2-ceiling='24ch']");
    await page.waitForTimeout(100);
    const box24 = await page.evaluate(() => {
      const cards = Array.from(
        document.querySelectorAll<HTMLElement>("#s2-chapter-nav a"),
      ).map((c) => Math.round(c.getBoundingClientRect().width));
      const titleW = Math.round(
        document
          .querySelector<HTMLElement>(
            "#s2-chapter-nav [data-axm-readable-box]",
          )!
          .getBoundingClientRect().width,
      );
      return { cards, titleW };
    });

    await page.click("#specimen-2 [data-s2-ceiling='65ch']");
    await page.waitForTimeout(100);
    const box65 = await page.evaluate(() => {
      const cards = Array.from(
        document.querySelectorAll<HTMLElement>("#s2-chapter-nav a"),
      ).map((c) => Math.round(c.getBoundingClientRect().width));
      const titleW = Math.round(
        document
          .querySelector<HTMLElement>(
            "#s2-chapter-nav [data-axm-readable-box]",
          )!
          .getBoundingClientRect().width,
      );
      return { cards, titleW };
    });

    expect(Math.abs(box24.cards[0]! - box24.cards[1]!)).toBeLessThanOrEqual(1);
    expect(box24.cards[0]).toBe(box65.cards[0]);
    expect(box65.titleW).toBeGreaterThan(box24.titleW);

    await page.click("#specimen-2 [data-width-preset='340']");
    await page.waitForTimeout(120);
    expect(
      await page
        .locator("#s2-chapter-nav")
        .getAttribute("data-axm-arrangement"),
    ).toBe("column");

    // -------------------------------------------------------------------------
    // 3. Shipped Specimen 3: Overflow Tab Bar (real @design-axioms/layout/more)
    // -------------------------------------------------------------------------
    await page.click("#specimen-3 [data-width-preset='960']");
    await expect(async () => {
      const moreWide = await page.evaluate(() => ({
        disclosing: document
          .getElementById("s3-more-row")!
          .hasAttribute("data-axm-more-disclosing"),
        inlineTabs: document.querySelectorAll("#s3-more-row > .more-tab")
          .length,
      }));
      expect(moreWide.disclosing).toBe(false);
      expect(moreWide.inlineTabs).toBe(5);
    }).toPass();

    await page.click("#specimen-3 [data-width-preset='300']");
    await expect(async () => {
      const moreNarrow = await page.evaluate(() => ({
        disclosing: document
          .getElementById("s3-more-row")!
          .hasAttribute("data-axm-more-disclosing"),
        panelTabs: document.querySelectorAll("#s3-more-panel > .more-tab")
          .length,
      }));
      expect(moreNarrow.disclosing).toBe(true);
      expect(moreNarrow.panelTabs).toBeGreaterThan(0);
    }).toPass();

    await page.click("#s3-more-trigger");
    await page.waitForTimeout(100);
    expect(
      await page.evaluate(() =>
        document.getElementById("s3-more-panel")!.matches(":popover-open"),
      ),
    ).toBe(true);
    await page.keyboard.press("Escape");
    await page.waitForTimeout(100);
    expect(
      await page.evaluate(() =>
        document.getElementById("s3-more-panel")!.matches(":popover-open"),
      ),
    ).toBe(false);

    // -------------------------------------------------------------------------
    // 4. Shipped Specimen 4: Unified 1/2/3-Region Shell + D3/D6 header options
    // -------------------------------------------------------------------------
    await expect(page.locator("#specimen-4 .status-badge")).toHaveAttribute(
      "data-status",
      "shipped",
    );
    await expect(page.locator("#s4-shell")).toHaveAttribute(
      "data-axm-shell-regions",
      "3",
    );
    await expect(page.locator("#s4-shell-nav")).toHaveAttribute(
      "data-axm-shell-state",
      "docked",
    );
    await expect(page.locator("#s4-shell-outline")).toHaveAttribute(
      "data-axm-shell-state",
      "docked",
    );
    expect(
      await page
        .locator("#s4-header-switcher-wrap .shell-sections")
        .getAttribute("data-axm-arrangement"),
    ).toBe("row");
    expect(await page.locator("#s4-header-more-wrap").isVisible()).toBe(false);

    await page.click("#specimen-4 [data-width-preset='820']");
    await expect(page.locator("#s4-shell")).toHaveAttribute(
      "data-axm-shell-regions",
      "2",
    );
    await expect(page.locator("#s4-shell-outline")).toHaveAttribute(
      "data-axm-shell-state",
      "disclosed",
    );
    expect(
      await page.locator("#s4-outline-trigger").getAttribute("command"),
    ).toBe("toggle-popover");
    expect(
      await page.locator("#s4-outline-trigger").getAttribute("commandfor"),
    ).toBe("s4-shell-outline");

    await page.click("#s4-outline-trigger");
    await expect
      .poll(() =>
        page.evaluate(() =>
          document.getElementById("s4-shell-outline")!.matches(":popover-open"),
        ),
      )
      .toBe(true);
    await page.keyboard.press("Escape");
    await expect
      .poll(() =>
        page.evaluate(() =>
          document.getElementById("s4-shell-outline")!.matches(":popover-open"),
        ),
      )
      .toBe(false);

    await page.click("#specimen-4 [data-width-preset='360']");
    await expect(page.locator("#s4-shell")).toHaveAttribute(
      "data-axm-shell-regions",
      "1",
    );
    expect(await page.locator("#s4-identity-telemetry").textContent()).toBe(
      "true (0 clones)",
    );

    // Topbar controls must never overlap at narrow or intermediate widths.
    for (const width of [360, 480, 620, 820, 1120]) {
      await page.evaluate((w) => {
        const slider = document.querySelector<HTMLInputElement>(
          "#specimen-4 [data-width-slider]",
        )!;
        slider.value = String(w);
        slider.dispatchEvent(new Event("input", { bubbles: true }));
      }, width);
      await page.evaluate(
        () =>
          new Promise<void>((r) =>
            requestAnimationFrame(() => requestAnimationFrame(() => r())),
          ),
      );
      const overlap = await page.evaluate(() => {
        const topbar = document.querySelector<HTMLElement>(
          "#specimen-4 .shell-topbar",
        )!;
        const controls = Array.from(
          topbar.querySelectorAll<HTMLElement>("a, button"),
        ).filter((el) => {
          const r = el.getBoundingClientRect();
          return r.width > 0 && r.height > 0 && !el.closest("[hidden]");
        });
        const hits: string[] = [];
        for (let i = 0; i < controls.length; i++) {
          const a = controls[i]!.getBoundingClientRect();
          for (let j = i + 1; j < controls.length; j++) {
            const b = controls[j]!.getBoundingClientRect();
            const dx = Math.min(a.right, b.right) - Math.max(a.left, b.left);
            const dy = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
            if (dx > 1 && dy > 1) {
              hits.push(
                `${controls[i]!.textContent?.trim()} overlaps ${controls[j]!.textContent?.trim()}`,
              );
            }
          }
        }
        return {
          hits,
          overflow: topbar.scrollWidth > topbar.clientWidth + 1,
        };
      });
      expect(overlap, `topbar collision at ${width}px`).toEqual({
        hits: [],
        overflow: false,
      });
    }

    // Focus continuity across docked <-> disclosed transitions:
    // Focusing a link inside the docked primary nav and shrinking to disclosed
    // (without blurring the link by clicking another button) keeps the popover
    // open and focus on the exact same DOM node; expanding back to docked
    // closes the popover while retaining focus on that node.
    await page.click("#specimen-4 [data-width-preset='1120']");
    await expect(page.locator("#s4-shell")).toHaveAttribute(
      "data-axm-shell-regions",
      "3",
    );
    await page.evaluate(() => {
      const link = document.querySelector<HTMLAnchorElement>(
        "#s4-shell-nav a[aria-current='page']",
      )!;
      (window as unknown as { __s4FocusedLink?: Element }).__s4FocusedLink =
        link;
      link.focus();
      const slider = document.querySelector<HTMLInputElement>(
        "#specimen-4 [data-width-slider]",
      )!;
      slider.value = "360";
      slider.dispatchEvent(new Event("input", { bubbles: true }));
    });
    await expect
      .poll(() =>
        page.evaluate(() => {
          const nav = document.getElementById("s4-shell-nav")!;
          const ref = (window as unknown as { __s4FocusedLink?: Element })
            .__s4FocusedLink;
          return {
            popoverOpen: nav.matches(":popover-open"),
            sameActive: document.activeElement === ref,
          };
        }),
      )
      .toEqual({ popoverOpen: true, sameActive: true });

    await page.evaluate(() => {
      const slider = document.querySelector<HTMLInputElement>(
        "#specimen-4 [data-width-slider]",
      )!;
      slider.value = "1120";
      slider.dispatchEvent(new Event("input", { bubbles: true }));
    });
    await expect
      .poll(() =>
        page.evaluate(() => {
          const nav = document.getElementById("s4-shell-nav")!;
          const ref = (window as unknown as { __s4FocusedLink?: Element })
            .__s4FocusedLink;
          return {
            popoverOpen: nav.matches(":popover-open"),
            sameActive: document.activeElement === ref,
          };
        }),
      )
      .toEqual({ popoverOpen: false, sameActive: true });

    // Trigger -> docked outline focus transfer: focusing the outline trigger
    // in 2-region disclosed layout and widening to 3-region docked layout must
    // move focus into the newly docked outline before hiding the trigger.
    await page.click("#specimen-4 [data-width-preset='820']");
    await expect(page.locator("#s4-shell")).toHaveAttribute(
      "data-axm-shell-regions",
      "2",
    );
    await page.evaluate(() => {
      const trigger = document.getElementById("s4-outline-trigger")!;
      trigger.focus();
      const slider = document.querySelector<HTMLInputElement>(
        "#specimen-4 [data-width-slider]",
      )!;
      slider.value = "1120";
      slider.dispatchEvent(new Event("input", { bubbles: true }));
    });
    await expect
      .poll(() =>
        page.evaluate(() => {
          const trigger = document.getElementById("s4-outline-trigger")!;
          const outline = document.getElementById("s4-shell-outline")!;
          const active = document.activeElement;
          return {
            triggerHidden: trigger.hidden,
            focusInsideOutline: Boolean(active && outline.contains(active)),
            activeTag: active?.tagName.toLowerCase(),
          };
        }),
      )
      .toEqual({
        triggerHidden: true,
        focusInsideOutline: true,
        activeTag: "a",
      });

    await page.click("#specimen-4 [data-s4-header='more']");
    await expect
      .poll(() =>
        page.evaluate(() =>
          document
            .getElementById("s4-header-more-row")!
            .hasAttribute("data-axm-more"),
        ),
      )
      .toBe(true);

    // Collapse toggle & section toggle (Shipped Shell signals)
    await page.click("#s4-collapse-toggle");
    await expect(page.locator("#s4-shell")).toHaveAttribute(
      "data-axm-shell-regions",
      "2-outline",
    );
    await page.click("#s4-collapse-toggle");
    await expect(page.locator("#s4-shell")).toHaveAttribute(
      "data-axm-shell-regions",
      "3",
    );
    await page.click("#specimen-4 [data-s4-section='api']");
    await expect(page.locator("#s4-shell")).toHaveAttribute(
      "data-axm-shell-regions",
      "2",
    );
    await page.click("#specimen-4 [data-s4-section='getting-started']");
    await expect(page.locator("#s4-shell")).toHaveAttribute(
      "data-axm-shell-regions",
      "3",
    );

    // -------------------------------------------------------------------------
    // 5. Shipped Specimen 5: PairList (atomic stack vs D4 opt-in key wrap)
    // -------------------------------------------------------------------------
    await expect(page.locator("#specimen-5 .status-badge")).toHaveAttribute(
      "data-status",
      "shipped",
    );
    await expect(page.locator("#s5-api-index")).toHaveAttribute(
      "data-axm-pairs-layout",
      "aligned",
    );

    await page.click("#specimen-5 [data-s5-preset='long']");
    await expect(page.locator("#s5-api-index")).toHaveAttribute(
      "data-axm-pairs-layout",
      "stacked",
    );

    await page.click("#specimen-5 [data-s5-wrap='allow']");
    await expect(page.locator("#s5-api-index")).toHaveAttribute(
      "data-axm-pairs-layout",
      "aligned",
    );

    // -------------------------------------------------------------------------
    // 6. Shipped Specimen 6: Proportional InlineSwitcher (6/6 shipped, 0 studies)
    // -------------------------------------------------------------------------
    await expect(
      page.locator(".status-badge[data-status='shipped']"),
    ).toHaveCount(6);
    await expect(
      page.locator(".status-badge[data-status='study']"),
    ).toHaveCount(0);
    await expect(page.locator("#specimen-6 .status-badge")).toHaveAttribute(
      "data-status",
      "shipped",
    );
    await expect(page.locator("#specimen-6 .status-badge")).toHaveText(
      "Shipped · packages/layout/inline",
    );
    const sigTextBefore = await page.locator("#s6-sig").textContent();
    await page.click("#specimen-6 [data-width-preset='1140']");
    await expect
      .poll(() =>
        page.evaluate(() =>
          Array.from(
            document.querySelectorAll("#s6-sig [data-axm-inline='group']"),
          ).map((g) => g.getAttribute("data-axm-inline-state")),
        ),
      )
      .toEqual(["flat", "flat", "flat"]);

    // 1px zero-flap sweep around #s6-sig outer transition threshold
    const s6Sweep = await page.evaluate(async () => {
      const slider = document.querySelector<HTMLInputElement>(
        "#specimen-6 [data-width-slider]",
      )!;
      const sig = document.getElementById("s6-sig")!;
      const outerGroup = sig.querySelector<HTMLElement>(
        "[data-axm-inline='group']",
      )!;
      const setAndWait = async (w: number): Promise<string | null> => {
        slider.value = String(w);
        slider.dispatchEvent(new Event("input", { bubbles: true }));
        await new Promise((r) =>
          requestAnimationFrame(() =>
            requestAnimationFrame(() => requestAnimationFrame(r)),
          ),
        );
        return outerGroup.getAttribute("data-axm-inline-state");
      };

      let lastBreak = 320;
      let firstFlat = 1140;
      for (let w = 320; w <= 1140; w += 10) {
        const st = await setAndWait(w);
        if (st === "break") lastBreak = w;
        else if (st === "flat") {
          firstFlat = w;
          break;
        }
      }

      const start = Math.max(250, lastBreak - 10);
      const end = Math.min(1180, firstFlat + 10);
      let totalFlaps = 0;
      const sequence: Array<{ w: number; state: string | null }> = [];
      for (let w = start; w <= end; w++) {
        const state = await setAndWait(w);
        let flaps = 0;
        const mo = new MutationObserver(() => {
          flaps++;
        });
        mo.observe(outerGroup, {
          attributes: true,
          attributeFilter: ["data-axm-inline-state"],
        });
        const frames = w === firstFlat || w === firstFlat - 1 ? 10 : 4;
        for (let f = 0; f < frames; f++) {
          await new Promise((r) => requestAnimationFrame(r));
        }
        mo.disconnect();
        totalFlaps += flaps;
        sequence.push({ w, state });
      }
      return { totalFlaps, sequence };
    });

    expect(s6Sweep.totalFlaps).toBe(0);
    const s6FirstFlat = s6Sweep.sequence.find((s) => s.state === "flat");
    const s6LastBreak = [...s6Sweep.sequence]
      .reverse()
      .find((s) => s.state === "break");
    expect(s6FirstFlat).toBeDefined();
    expect(s6LastBreak).toBeDefined();
    expect(s6FirstFlat!.w).toBeGreaterThan(s6LastBreak!.w);

    await page.click("#specimen-6 [data-width-preset='310']");
    await expect
      .poll(() =>
        page.evaluate(() => {
          const sig = document.getElementById("s6-sig")!;
          const frame = document.querySelector<HTMLElement>(
            "#specimen-6 [data-resizable-frame]",
          )!;
          return {
            states: Array.from(
              sig.querySelectorAll("[data-axm-inline='group']"),
            ).map((g) => g.getAttribute("data-axm-inline-state")),
            text: sig.textContent,
            overflow: frame.scrollWidth > frame.clientWidth + 1,
          };
        }),
      )
      .toEqual({
        states: ["break", "break", "break"],
        text: sigTextBefore,
        overflow: false,
      });

    // Font size toggle refreshes cached measurements cleanly
    await page.click("#specimen-6 [data-width-preset='760']");
    await page.click("#specimen-6 [data-s6-size='20px']");
    await expect
      .poll(() => page.locator("#s6-sig").evaluate((el) => el.style.fontSize))
      .toBe("20px");
    await page.click("#specimen-6 [data-s6-size='16px']");

    // 7. Theme toggle (--axm-* light-dark)
    await page.click("[data-theme-choice='dark']");
    expect(
      await page.evaluate(() => document.documentElement.dataset.theme),
    ).toBe("dark");

    expect(errors).toEqual([]);
  });
});
