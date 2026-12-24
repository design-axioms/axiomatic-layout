import type { Locator, Page } from "@playwright/test";
import { expect, keep, painted, test } from "./consumer.ts";

declare global {
  interface Window {
    mutationObserversCreated: number;
  }
}

async function trackMutationObservers(page: Page): Promise<void> {
  await page.addInitScript(() => {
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

async function offerSlotWidth(
  host: Locator,
  shell: Locator,
  targetSlotWidth: number,
): Promise<number> {
  const around = await host.evaluate((hostEl) => {
    const shellEl = hostEl.querySelector('[data-axm="Shell"]')!;
    const slotEl = shellEl.querySelector('[data-axm-mechanical="slot"]');
    const slotW = slotEl
      ? slotEl.getBoundingClientRect().width
      : shellEl.clientWidth;
    return hostEl.getBoundingClientRect().width - slotW;
  });
  await host.evaluate((hostEl, inlineSize) => {
    (hostEl as HTMLElement).style.inlineSize = `${inlineSize}px`;
  }, targetSlotWidth + around);
  await painted(shell);
  return shell.evaluate((shellEl) => {
    const slotEl = shellEl.querySelector('[data-axm-mechanical="slot"]');
    return slotEl ? slotEl.getBoundingClientRect().width : shellEl.clientWidth;
  });
}

async function readShellState(shell: Locator) {
  return shell.evaluate((el) => {
    const primary = el.querySelector<HTMLElement>(
      '[data-axm-shell-region="primary"]',
    );
    const secondary = el.querySelector<HTMLElement>(
      '[data-axm-shell-region="secondary"]',
    );
    const main = el.querySelector<HTMLElement>(
      '[data-axm-shell-region="main"]',
    );
    return {
      regions: el.getAttribute("data-axm-shell-regions"),
      collapsed: el.hasAttribute("data-axm-shell-collapsed"),
      primaryState: primary?.getAttribute("data-axm-shell-state") ?? null,
      secondaryState: secondary?.getAttribute("data-axm-shell-state") ?? null,
      primaryPopoverOpen: primary?.matches(":popover-open") ?? false,
      secondaryPopoverOpen: secondary?.matches(":popover-open") ?? false,
      primaryDisplay: primary ? getComputedStyle(primary).display : null,
      secondaryDisplay: secondary ? getComputedStyle(secondary).display : null,
      mainDisplay: main ? getComputedStyle(main).display : null,
    };
  });
}

test("Shell transitions 3 -> 2 -> 2-outline -> 1, passes 1px zero-flap sweep, and keeps exact DOM nodes", async ({
  page,
}) => {
  await trackMutationObservers(page);
  await page.goto("/qualification/shell.html");

  const host = page.locator("#cmd-host");
  const shell = page.locator("#cmd-shell");
  const navTrigger = page.locator("#cmd-nav-trigger");
  const outlineTrigger = page.locator("#cmd-outline-trigger");
  const headerSwitcher = page.locator("#cmd-header-switcher");

  await painted(shell);
  const mutationBaseline = await page.evaluate(
    () => window.mutationObserversCreated,
  );

  const sameRegions = await keep(page, "#cmd-shell > [data-axm-shell-region]");

  // Defaults at 16px root: proseMin=384, nav=232, outline=184, gap=24
  // 2-col threshold = 232 + 384 + 24 = 640
  // 2-outline threshold = 384 + 184 + 24 = 592
  // 3-col threshold = 232 + 384 + 184 + 48 = 848
  const twoThreshold = 640;
  const threeThreshold = 848;

  // 1px sweep around 3-col threshold (848)
  const threeSweep: Array<[number, string | null]> = [];
  for (const w of [
    threeThreshold + 2,
    threeThreshold + 1,
    threeThreshold,
    threeThreshold - 1,
    threeThreshold - 2,
    threeThreshold - 1,
    threeThreshold,
    threeThreshold + 1,
    threeThreshold + 2,
  ]) {
    await offerSlotWidth(host, shell, w);
    threeSweep.push([w, (await readShellState(shell)).regions]);
  }
  expect(threeSweep).toEqual([
    [threeThreshold + 2, "3"],
    [threeThreshold + 1, "3"],
    [threeThreshold, "3"],
    [threeThreshold - 1, "2"],
    [threeThreshold - 2, "2"],
    [threeThreshold - 1, "2"],
    [threeThreshold, "3"],
    [threeThreshold + 1, "3"],
    [threeThreshold + 2, "3"],
  ]);

  // 1px sweep around 2-col threshold (640) and confirm native commandfor preserved in all states
  await expect(navTrigger).toHaveAttribute("commandfor", "cmd-nav");
  await expect(outlineTrigger).toHaveAttribute("commandfor", "cmd-outline");
  const twoSweep: Array<[number, string | null]> = [];
  for (const w of [
    twoThreshold + 2,
    twoThreshold + 1,
    twoThreshold,
    twoThreshold - 1,
    twoThreshold - 2,
    twoThreshold - 1,
    twoThreshold,
    twoThreshold + 1,
    twoThreshold + 2,
  ]) {
    await offerSlotWidth(host, shell, w);
    twoSweep.push([w, (await readShellState(shell)).regions]);
  }
  expect(twoSweep).toEqual([
    [twoThreshold + 2, "2"],
    [twoThreshold + 1, "2"],
    [twoThreshold, "2"],
    [twoThreshold - 1, "1"],
    [twoThreshold - 2, "1"],
    [twoThreshold - 1, "1"],
    [twoThreshold, "2"],
    [twoThreshold + 1, "2"],
    [twoThreshold + 2, "2"],
  ]);

  // Direct wide <-> narrow jumps + user-collapsed primary rail (2-outline)
  await offerSlotWidth(host, shell, 900);
  let state = await readShellState(shell);
  expect(state.regions).toBe("3");
  expect(state.primaryState).toBe("docked");
  expect(state.secondaryState).toBe("docked");
  expect(state.primaryDisplay).toBe("block");
  expect(state.secondaryDisplay).toBe("block");
  await expect(outlineTrigger).toBeHidden();
  await expect(navTrigger).toBeVisible();
  await expect(navTrigger).toHaveAttribute("aria-expanded", "true");

  // Clicking docked primaryTrigger collapses primary rail to 2-outline WITHOUT popping into top layer,
  // emits axm-shell-change (bubbles: false), and preserves commandfor.
  await shell.evaluate((el) => {
    (window as unknown as { __shellEvents?: unknown[] }).__shellEvents = [];
    el.addEventListener("axm-shell-change", (event) => {
      const custom = event as CustomEvent;
      (window as unknown as { __shellEvents: unknown[] }).__shellEvents.push({
        bubbles: custom.bubbles,
        regions: custom.detail.regions,
        collapsed: custom.detail.collapsed,
        primaryState: custom.detail.primaryState,
        secondaryState: custom.detail.secondaryState,
        sourceId: custom.detail?.source?.id ?? null,
      });
    });
  });

  await navTrigger.click();
  await painted(shell);
  state = await readShellState(shell);
  expect(state.collapsed).toBe(true);
  expect(state.regions).toBe("2-outline");
  expect(state.primaryState).toBe("disclosed");
  expect(state.secondaryState).toBe("docked");
  expect(state.primaryPopoverOpen).toBe(false);
  await expect(navTrigger).toHaveAttribute("aria-expanded", "false");
  await expect(navTrigger).toHaveAttribute("commandfor", "cmd-nav");
  await expect(outlineTrigger).toBeHidden();
  expect(
    await page.evaluate(
      () => (window as unknown as { __shellEvents: unknown[] }).__shellEvents,
    ),
  ).toEqual([
    {
      bubbles: false,
      regions: "2-outline",
      collapsed: true,
      primaryState: "disclosed",
      secondaryState: "docked",
      sourceId: "cmd-nav-trigger",
    },
  ]);

  // Second wide click on navTrigger symmetrically re-docks primary rail instead of opening a popover
  await navTrigger.click();
  await painted(shell);
  state = await readShellState(shell);
  expect(state.collapsed).toBe(false);
  expect(state.regions).toBe("3");
  expect(state.primaryState).toBe("docked");
  expect(state.primaryPopoverOpen).toBe(false);
  await expect(navTrigger).toHaveAttribute("aria-expanded", "true");
  expect(
    await page.evaluate(
      () => (window as unknown as { __shellEvents: unknown[] }).__shellEvents,
    ),
  ).toHaveLength(2);

  // aria-controls-only trigger is ignored by Shell
  const ariaOnlyTrigger = page.locator("#aria-only-trigger");
  expect(await ariaOnlyTrigger.getAttribute("aria-expanded")).toBeNull();
  await ariaOnlyTrigger.click();
  await painted(shell);
  expect((await readShellState(shell)).collapsed).toBe(false);

  // Narrow all the way to 1-col -> native popover opens/closes on click + Escape
  await offerSlotWidth(host, shell, 420);
  state = await readShellState(shell);
  expect(state.regions).toBe("1");
  expect(state.primaryState).toBe("disclosed");
  expect(state.secondaryState).toBe("disclosed");
  await expect(navTrigger).toBeVisible();
  await expect(outlineTrigger).toBeVisible();
  await navTrigger.click();
  await painted(shell);
  expect((await readShellState(shell)).primaryPopoverOpen).toBe(true);
  await expect(navTrigger).toHaveAttribute("aria-expanded", "true");
  await page.keyboard.press("Escape");
  await painted(shell);
  expect((await readShellState(shell)).primaryPopoverOpen).toBe(false);
  await expect(navTrigger).toHaveAttribute("aria-expanded", "false");

  // D6 Header agnosticism: Switcher inside header adapts independently
  await offerSlotWidth(host, shell, 360);
  await painted(headerSwitcher);
  expect(await headerSwitcher.getAttribute("data-axm-arrangement")).toBe(
    "column",
  );
  await offerSlotWidth(host, shell, 900);
  await painted(headerSwitcher);
  expect(await headerSwitcher.getAttribute("data-axm-arrangement")).toBe("row");

  // Exact same DOM nodes throughout, and zero MutationObservers created by Shell
  expect(await sameRegions()).toBe(true);
  expect(await page.evaluate(() => window.mutationObserversCreated)).toBe(
    mutationBaseline,
  );
});

test("supports both commandfor and popovertarget triggers, native Escape dismissal, and link dismissal", async ({
  page,
}) => {
  await page.goto("/qualification/shell.html");

  for (const prefix of ["cmd", "pop"] as const) {
    const host = page.locator(`#${prefix}-host`);
    const shell = page.locator(`#${prefix}-shell`);
    const navTrigger = page.locator(`#${prefix}-nav-trigger`);
    const outlineTrigger = page.locator(`#${prefix}-outline-trigger`);

    await painted(shell);
    await offerSlotWidth(host, shell, 420);
    expect((await readShellState(shell)).regions).toBe("1");

    // Open primary rail via trigger
    await navTrigger.click();
    await painted(shell);
    expect((await readShellState(shell)).primaryPopoverOpen).toBe(true);
    await expect(navTrigger).toHaveAttribute("aria-expanded", "true");

    // Dismiss natively with Escape
    await page.keyboard.press("Escape");
    await painted(shell);
    expect((await readShellState(shell)).primaryPopoverOpen).toBe(false);
    await expect(navTrigger).toHaveAttribute("aria-expanded", "false");

    // Open secondary rail via trigger, then click link inside to dismiss
    await outlineTrigger.click();
    await painted(shell);
    expect((await readShellState(shell)).secondaryPopoverOpen).toBe(true);
    await expect(outlineTrigger).toHaveAttribute("aria-expanded", "true");

    await page.locator(`#${prefix}-outline-link-1`).click();
    await painted(shell);
    expect((await readShellState(shell)).secondaryPopoverOpen).toBe(false);
    await expect(outlineTrigger).toHaveAttribute("aria-expanded", "false");
    await expect(outlineTrigger).not.toBeFocused();

    // Wide (900px): symmetric collapse / re-dock works for both commandfor and popovertarget triggers
    await offerSlotWidth(host, shell, 900);
    await navTrigger.click();
    await painted(shell);
    expect((await readShellState(shell)).collapsed).toBe(true);
    expect((await readShellState(shell)).primaryPopoverOpen).toBe(false);
    await expect(navTrigger).toHaveAttribute("aria-expanded", "false");

    await navTrigger.click();
    await painted(shell);
    expect((await readShellState(shell)).collapsed).toBe(false);
    expect((await readShellState(shell)).primaryState).toBe("docked");
    expect((await readShellState(shell)).primaryPopoverOpen).toBe(false);
    await expect(navTrigger).toHaveAttribute("aria-expanded", "true");
  }

  // Standalone @design-axioms/layout/shell.css export builds and is self-contained
  const shellOnlyCss = await (
    await page.request.get("/qualification/dist/shell-only.css")
  ).text();
  expect(shellOnlyCss).toMatch(/\[data-axm="?Shell"?(?:\s+i)?\]/);
  expect(shellOnlyCss).toContain("[data-axm-mechanical]");
  expect(shellOnlyCss).not.toMatch(
    /\[data-axm="?(?:Stack|Shelf|Switcher|PairList)"?\]/,
  );
});

test("Pillar 3 focus continuity (I6): preserves focus across docking, trigger hiding, and disclosing", async ({
  page,
}) => {
  await page.goto("/qualification/shell.html");
  const host = page.locator("#cmd-host");
  const shell = page.locator("#cmd-shell");
  const navTrigger = page.locator("#cmd-nav-trigger");
  const outlineTrigger = page.locator("#cmd-outline-trigger");
  const navLink1 = page.locator("#cmd-nav-link-1");
  const outlineLink1 = page.locator("#cmd-outline-link-1");

  await painted(shell);

  // 1. Open disclosed nav popover, focus link inside it, widen to 2-col -> docks & keeps focus on navLink1
  await offerSlotWidth(host, shell, 420);
  await navTrigger.click();
  await painted(shell);
  await navLink1.focus();
  await expect(navLink1).toBeFocused();

  await offerSlotWidth(host, shell, 700);
  let state = await readShellState(shell);
  expect(state.regions).toBe("2");
  expect(state.primaryPopoverOpen).toBe(false);
  await expect(navLink1).toBeFocused();

  // 2. Focus outlineTrigger while in 2-col, widen to 3-col -> outlineTrigger hides and transfers focus to outlineLink1
  await outlineTrigger.focus();
  await expect(outlineTrigger).toBeFocused();
  await offerSlotWidth(host, shell, 900);
  state = await readShellState(shell);
  expect(state.regions).toBe("3");
  await expect(outlineTrigger).toBeHidden();
  await expect(outlineLink1).toBeFocused();

  // 3. Focus inside docked secondary rail, narrow to 2-col -> opens popover and keeps focus on outlineLink1;
  //    dismissing that auto-disclosed popover with Escape returns focus to the unhidden outlineTrigger (not body).
  await offerSlotWidth(host, shell, 700);
  state = await readShellState(shell);
  expect(state.regions).toBe("2");
  expect(state.secondaryPopoverOpen).toBe(true);
  await expect(outlineTrigger).toBeVisible();
  await expect(outlineLink1).toBeFocused();
  await page.keyboard.press("Escape");
  await painted(shell);
  state = await readShellState(shell);
  expect(state.secondaryPopoverOpen).toBe(false);
  await expect(outlineTrigger).toBeFocused();

  // 4. Programmatically focused tabindex="-1" node inside disclosed rail survives docking,
  //    and nested popover close controls remain visible while docked rail's own close button hides.
  await offerSlotWidth(host, shell, 420);
  await navTrigger.click();
  await painted(shell);
  const programmaticStop = page.locator("#cmd-nav-programmatic");
  await programmaticStop.focus();
  await expect(programmaticStop).toBeFocused();

  await offerSlotWidth(host, shell, 900);
  state = await readShellState(shell);
  expect(state.regions).toBe("3");
  expect(state.primaryPopoverOpen).toBe(false);
  await expect(programmaticStop).toBeFocused();
  await expect(page.locator("#cmd-nav-close")).toBeHidden();
  expect(
    await page
      .locator("#cmd-nested-close")
      .evaluate((el) => el.hasAttribute("data-axm-shell-close")),
  ).toBe(false);
  await page.locator("#cmd-nested-pop").evaluate((el: HTMLElement) => {
    el.showPopover();
  });
  await expect(page.locator("#cmd-nested-close")).toBeVisible();
  await page.locator("#cmd-nested-pop").evaluate((el: HTMLElement) => {
    el.hidePopover();
  });
});

test("axiomatic-layout handles live swap between Shell and Stack and disposes cleanly", async ({
  page,
}) => {
  await page.goto("/qualification/shell.html");
  const boundary = page.locator("#swap-boundary");
  const swapShell = page.locator("#swap-shell");

  await painted(swapShell);
  expect(
    await swapShell.evaluate((el) => el.hasAttribute("data-axm-shell-regions")),
  ).toBe(true);

  // Swap Shell out for Stack + refresh()
  await boundary.evaluate((el) => {
    const oldShell = el.querySelector("#swap-shell")!;
    oldShell.remove();
    const stack = document.createElement("div");
    stack.id = "swapped-stack";
    stack.setAttribute("data-axm", "Stack");
    const atom = document.createElement("span");
    atom.setAttribute("data-axm-atom", "");
    atom.textContent = "Swapped";
    stack.append(atom);
    el.append(stack);
    (el as HTMLElement & { refresh(): void }).refresh();
  });
  await painted(boundary);

  expect(
    await page.locator("#swapped-stack").getAttribute("data-axm-level"),
  ).toBe("1");

  // Disconnect boundary -> disposes Stack cleanly
  await boundary.evaluate((el) => {
    const stack = el.querySelector("#swapped-stack")!;
    el.remove();
    (window as unknown as { __wasRemovedLevel: boolean }).__wasRemovedLevel =
      stack.hasAttribute("data-axm-level");
  });
  expect(
    await page.evaluate(
      () =>
        (window as unknown as { __wasRemovedLevel: boolean }).__wasRemovedLevel,
    ),
  ).toBe(false);
});

test("toggling rail hidden at a fixed width automatically re-evaluates Shell without refresh() or resize", async ({
  page,
}) => {
  await page.goto("/qualification/shell.html");
  const host = page.locator("#cmd-host");
  const shell = page.locator("#cmd-shell");
  const secondary = page.locator("#cmd-outline");
  const outlineTrigger = page.locator("#cmd-outline-trigger");

  await painted(shell);
  await offerSlotWidth(host, shell, 900);
  expect((await readShellState(shell)).regions).toBe("3");

  // Hide secondary rail at fixed 900px width without calling refresh()
  await secondary.evaluate((el: HTMLElement) => {
    el.hidden = true;
  });
  await painted(shell);
  expect((await readShellState(shell)).regions).toBe("2");
  await expect(outlineTrigger).toBeHidden();

  // Unhide secondary rail at fixed 900px width without calling refresh()
  await secondary.evaluate((el: HTMLElement) => {
    el.hidden = false;
  });
  await painted(shell);
  expect((await readShellState(shell)).regions).toBe("3");
  await expect(outlineTrigger).toBeHidden();

  // Narrow to 700px (2-col), hide secondary, then unhide secondary -> trigger appears automatically
  await offerSlotWidth(host, shell, 700);
  expect((await readShellState(shell)).regions).toBe("2");
  await expect(outlineTrigger).toBeVisible();

  await secondary.evaluate((el: HTMLElement) => {
    el.hidden = true;
  });
  await painted(shell);
  await expect(outlineTrigger).toBeHidden();

  await secondary.evaluate((el: HTMLElement) => {
    el.hidden = false;
  });
  await painted(shell);
  await expect(outlineTrigger).toBeVisible();
});

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("CSS-first SSR defaults keep 1-col prose safe and native popover triggers open/close without JS", async ({
    page,
  }) => {
    await page.goto("/qualification/shell-nojs.html");
    const shell = page.locator("#nojs-shell");
    const nav = page.locator("#nojs-nav");
    const outline = page.locator("#nojs-outline");
    const main = page.locator("#nojs-main");

    await expect(main).toBeVisible();
    expect(await shell.getAttribute("data-axm-shell-regions")).toBeNull();
    expect(await shell.evaluate((el) => getComputedStyle(el).display)).toBe(
      "grid",
    );
    expect(await nav.evaluate((el) => getComputedStyle(el).display)).toBe(
      "none",
    );
    expect(await outline.evaluate((el) => getComputedStyle(el).display)).toBe(
      "none",
    );

    // Native popovertarget works with JS disabled
    await page.locator("#nojs-nav-trigger").click();
    await expect(nav).toBeVisible();
    expect(await nav.evaluate((el) => el.matches(":popover-open"))).toBe(true);
    await page.keyboard.press("Escape");
    expect(await nav.evaluate((el) => el.matches(":popover-open"))).toBe(false);

    // Native commandfor + popovertarget works with JS disabled
    await page.locator("#nojs-outline-trigger").click();
    await expect(outline).toBeVisible();
    expect(await outline.evaluate((el) => el.matches(":popover-open"))).toBe(
      true,
    );
    await page.keyboard.press("Escape");
    expect(await outline.evaluate((el) => el.matches(":popover-open"))).toBe(
      false,
    );
  });
});
