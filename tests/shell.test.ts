import assert from "node:assert/strict";
import { test } from "node:test";
import { inspect } from "node:util";
import {
  registerAuthoredComposition,
  AxiomaticLayout as SsrAxiomaticLayout,
  defineAxiomaticLayout as ssrDefineAxiomaticLayout,
} from "../packages/layout/index.ts";
import { registerShell } from "../packages/layout/internal/shell.ts";
import { shellRegionsFor } from "../packages/layout/internal/shell-layout.ts";
import {
  Deliveries,
  FakeDocument,
  FakeElement,
  FakeEvent,
} from "./more-dom.ts";

class ShellFakeElement extends FakeElement {
  get id(): string {
    return this.getAttribute("id") ?? "";
  }
  set id(value: string) {
    this.setAttribute("id", value);
  }
  closest(selector: string): ShellFakeElement | null {
    if (selector === "a[href]") {
      for (let each: FakeElement | null = this; each; each = each.parentNode) {
        if (each.localName === "a" && each.hasAttribute("href")) {
          return each as ShellFakeElement;
        }
      }
      return null;
    }
    return null;
  }
  dispatchEvent(event: Event): boolean {
    const custom = event as Partial<CustomEvent>;
    const dispatched = this.ownerDocument.dispatch(this, event.type, {
      bubbles: Boolean(event.bubbles),
      detail: custom.detail,
    } as unknown as Partial<FakeEvent>);
    return !dispatched.defaultPrevented;
  }
}

class ShellFakeDocument extends FakeDocument {
  readyState: DocumentReadyState = "complete";
  override createElement(tagName: string): ShellFakeElement {
    return new ShellFakeElement(tagName, this);
  }
}

function describeNode(node: FakeElement | null | undefined): string {
  if (node === null) return "null";
  if (node === undefined) return "undefined";
  const id = node.getAttribute("id");
  const region = node.getAttribute("data-axm-shell-region");
  const role = region ? `[${region}]` : "";
  return `<${node.constructor.name} ${node.localName}${id ? `#${id}` : ""}${role}>`;
}

function assertSameNode(
  actual: FakeElement | null,
  expected: FakeElement | null,
  label?: string,
): void {
  if (actual === expected) return;
  const prefix = label ? `${label}: ` : "";
  assert.fail(
    `${prefix}expected ${describeNode(expected)}, got ${describeNode(actual)}`,
  );
}

interface ShellHarness {
  doc: ShellFakeDocument;
  shell: ShellFakeElement;
  primary: ShellFakeElement;
  main: ShellFakeElement;
  secondary: ShellFakeElement;
  primaryTrigger: ShellFakeElement;
  secondaryTrigger: ShellFakeElement;
  closePrimaryBtn: ShellFakeElement;
  navLink: ShellFakeElement;
  outlineLink: ShellFakeElement;
  mainLink: ShellFakeElement;
  deliver(widths: {
    slot: number;
    proseMin?: number;
    navRail?: number;
    outlineRail?: number;
    gap?: number;
  }): void;
}

function makeShellHarness(
  triggerMode: "commandfor" | "popovertarget" | "both" | "aria-only" = "both",
): ShellHarness {
  const doc = new ShellFakeDocument();
  const header = doc.createElement("header");
  const primaryTrigger = doc.createElement("button");
  primaryTrigger.id = "nav-btn";

  const secondaryTrigger = doc.createElement("button");
  secondaryTrigger.id = "outline-btn";

  if (triggerMode === "aria-only") {
    primaryTrigger.setAttribute("aria-controls", "shell-nav");
    secondaryTrigger.setAttribute("aria-controls", "shell-outline");
  }
  if (triggerMode === "commandfor" || triggerMode === "both") {
    primaryTrigger.setAttribute("command", "toggle-popover");
    primaryTrigger.setAttribute("commandfor", "shell-nav");
    secondaryTrigger.setAttribute("command", "toggle-popover");
    secondaryTrigger.setAttribute("commandfor", "shell-outline");
  }
  if (triggerMode === "popovertarget" || triggerMode === "both") {
    primaryTrigger.setAttribute("popovertarget", "shell-nav");
    secondaryTrigger.setAttribute("popovertarget", "shell-outline");
  }
  header.append(primaryTrigger, secondaryTrigger);

  const shell = doc.createElement("div");
  shell.setAttribute("data-axm", "Shell");

  const primary = doc.createElement("aside");
  primary.id = "shell-nav";
  primary.setAttribute("popover", "auto");
  primary.setAttribute("data-axm-shell-region", "primary");
  const closePrimaryBtn = doc.createElement("button");
  closePrimaryBtn.setAttribute("command", "hide-popover");
  closePrimaryBtn.setAttribute("commandfor", "shell-nav");
  const navLink = doc.createElement("a");
  navLink.setAttribute("href", "#intro");
  primary.append(closePrimaryBtn, navLink);

  const main = doc.createElement("main");
  main.setAttribute("data-axm-shell-region", "main");
  const mainLink = doc.createElement("a");
  mainLink.setAttribute("href", "#body-sec");
  main.append(mainLink);

  const secondary = doc.createElement("aside");
  secondary.id = "shell-outline";
  secondary.setAttribute("popover", "auto");
  secondary.setAttribute("data-axm-shell-region", "secondary");
  const outlineLink = doc.createElement("a");
  outlineLink.setAttribute("href", "#sec-a");
  secondary.append(outlineLink);

  shell.append(primary, main, secondary);
  doc.body.append(header, shell);

  const deliver = (widths: {
    slot: number;
    proseMin?: number;
    navRail?: number;
    outlineRail?: number;
    gap?: number;
  }) => {
    const observer = Deliveries.created.at(-1)!;
    const slotHolder = shell.children.find(
      (c) => c.getAttribute("data-axm-mechanical") === "slot",
    )!;
    const metricsHolder = shell.children.find(
      (c) => c.getAttribute("data-axm-mechanical") === "shell-metrics",
    )!;
    const probe = (name: string) =>
      metricsHolder.children.find(
        (c) => c.getAttribute("data-axm-shell-probe") === name,
      )!;
    observer.deliver(
      [slotHolder, widths.slot, 0],
      [probe("prose-min"), widths.proseMin ?? 384, 1],
      [probe("nav-rail"), widths.navRail ?? 232, 1],
      [probe("outline-rail"), widths.outlineRail ?? 184, 1],
      [probe("gap"), widths.gap ?? 24, 1],
    );
  };

  return {
    doc,
    shell,
    primary,
    main,
    secondary,
    primaryTrigger,
    secondaryTrigger,
    closePrimaryBtn,
    navLink,
    outlineLink,
    mainLink,
    deliver,
  };
}

function flushMicrotasks(): Promise<void> {
  return new Promise((resolve) => queueMicrotask(() => resolve()));
}

test("Node/SSR import of index.ts and shell.ts never touches DOM globals", () => {
  assert.equal(typeof globalThis.HTMLElement, "undefined");
  assert.equal(typeof globalThis.customElements, "undefined");
  assert.equal(typeof SsrAxiomaticLayout, "function");
  assert.equal(ssrDefineAxiomaticLayout(), false);
  assert.equal(typeof registerShell, "function");
});

test("Shell transitions cleanly across 3 -> 2 -> 2-outline -> 1 with 1px threshold precision and zero DOM cloning", () => {
  const h = makeShellHarness("both");
  const reg = registerAuthoredComposition(h.shell as unknown as HTMLElement);

  // Thresholds with defaults: proseMin=384, nav=232, outline=184, gap=24
  // 2-col = 232 + 384 + 24 = 640
  // 2-outline = 384 + 184 + 24 = 592
  // 3-col = 232 + 384 + 184 + 48 = 848
  h.deliver({ slot: 848 });
  assert.equal(h.shell.getAttribute("data-axm-shell-regions"), "3");
  assert.equal(h.primary.getAttribute("data-axm-shell-state"), "docked");
  assert.equal(h.secondary.getAttribute("data-axm-shell-state"), "docked");
  assert.equal(h.secondaryTrigger.hidden, true);
  assert.equal(h.primaryTrigger.hidden, false);
  assert.equal(h.primaryTrigger.getAttribute("commandfor"), "shell-nav");
  assert.equal(h.primaryTrigger.getAttribute("popovertarget"), "shell-nav");
  assert.equal(h.secondaryTrigger.getAttribute("commandfor"), "shell-outline");
  assert.equal(
    h.secondaryTrigger.getAttribute("popovertarget"),
    "shell-outline",
  );
  assert.equal(h.primaryTrigger.getAttribute("aria-expanded"), "true");

  // 1px below 3-col -> 2-col
  h.deliver({ slot: 847 });
  assert.equal(h.shell.getAttribute("data-axm-shell-regions"), "2");
  assert.equal(h.primary.getAttribute("data-axm-shell-state"), "docked");
  assert.equal(h.secondary.getAttribute("data-axm-shell-state"), "disclosed");
  assert.equal(h.secondaryTrigger.hidden, false);
  assert.equal(h.secondaryTrigger.getAttribute("commandfor"), "shell-outline");
  assert.equal(
    h.secondaryTrigger.getAttribute("popovertarget"),
    "shell-outline",
  );
  assert.equal(h.secondaryTrigger.getAttribute("aria-expanded"), "false");

  // Back 1px up -> 3-col
  h.deliver({ slot: 848 });
  assert.equal(h.shell.getAttribute("data-axm-shell-regions"), "3");

  // Exact 2-col -> 1px below 2-col -> 1-col
  h.deliver({ slot: 640 });
  assert.equal(h.shell.getAttribute("data-axm-shell-regions"), "2");
  h.deliver({ slot: 639 });
  assert.equal(h.shell.getAttribute("data-axm-shell-regions"), "1");
  assert.equal(h.primary.getAttribute("data-axm-shell-state"), "disclosed");
  assert.equal(h.secondary.getAttribute("data-axm-shell-state"), "disclosed");
  assert.equal(h.primaryTrigger.getAttribute("command"), "toggle-popover");
  assert.equal(h.primaryTrigger.getAttribute("commandfor"), "shell-nav");
  assert.equal(h.primaryTrigger.getAttribute("popovertarget"), "shell-nav");
  assert.equal(h.primaryTrigger.getAttribute("aria-expanded"), "false");

  // Exact same DOM nodes, never detached
  assert.equal(h.primary.detached, 0);
  assert.equal(h.main.detached, 0);
  assert.equal(h.secondary.detached, 0);

  reg.dispose();
});

test("commandfor progressive fallback works without HTMLButtonElement.commandForElement and does not pop docked rails", async () => {
  const h = makeShellHarness("commandfor");
  const reg = registerAuthoredComposition(h.shell as unknown as HTMLElement);

  // Narrow: disclosed
  h.deliver({ slot: 500 });
  assert.equal(h.primaryTrigger.getAttribute("command"), "toggle-popover");
  assert.equal(h.primaryTrigger.getAttribute("commandfor"), "shell-nav");
  assert.equal(h.primaryTrigger.hasAttribute("popovertarget"), false);

  // Click primary trigger via progressive fallback -> opens popover
  const clickOpen = h.doc.dispatch(h.primaryTrigger, "click");
  assert.equal(clickOpen.defaultPrevented, true);
  assert.equal(h.primary.matches(":popover-open"), true);
  await flushMicrotasks();
  assert.equal(h.primaryTrigger.getAttribute("aria-expanded"), "true");

  // Click close button inside primary (command="hide-popover") -> closes popover
  h.doc.dispatch(h.closePrimaryBtn, "click");
  assert.equal(h.primary.matches(":popover-open"), false);
  await flushMicrotasks();
  assert.equal(h.primaryTrigger.getAttribute("aria-expanded"), "false");

  // If host claims native commandForElement support, fallback does not intercept
  class MockButtonWithCommand {
    get commandForElement(): Element | null {
      return null;
    }
  }
  const prevBtn = (globalThis as { HTMLButtonElement?: unknown })
    .HTMLButtonElement;
  try {
    (globalThis as { HTMLButtonElement: unknown }).HTMLButtonElement =
      MockButtonWithCommand;
    const nativeHandled = h.doc.dispatch(h.primaryTrigger, "click");
    assert.equal(nativeHandled.defaultPrevented, false);
    assert.equal(h.primary.matches(":popover-open"), false);
  } finally {
    (globalThis as { HTMLButtonElement?: unknown }).HTMLButtonElement = prevBtn;
  }

  // Wide: docked. Symmetric collapse / re-dock via primaryTrigger without popping into top layer
  h.deliver({ slot: 900 });
  assert.equal(h.shell.getAttribute("data-axm-shell-regions"), "3");
  assert.equal(h.primary.matches(":popover-open"), false);

  const events: Array<{ bubbles: boolean; detail: unknown }> = [];
  h.shell.addEventListener("axm-shell-change", (event) => {
    const custom = event as unknown as { bubbles: boolean; detail: unknown };
    events.push({ bubbles: custom.bubbles, detail: custom.detail });
  });

  h.doc.dispatch(h.primaryTrigger, "click");
  assert.equal(h.shell.hasAttribute("data-axm-shell-collapsed"), true);
  assert.equal(h.shell.getAttribute("data-axm-shell-regions"), "2-outline");
  assert.equal(h.primary.getAttribute("data-axm-shell-state"), "disclosed");
  assert.equal(h.secondary.getAttribute("data-axm-shell-state"), "docked");
  assert.equal(h.primary.matches(":popover-open"), false);
  assert.equal(h.primaryTrigger.getAttribute("aria-expanded"), "false");
  assert.equal(events.length, 1);
  assert.equal(events[0]!.bubbles, false);
  assert.deepEqual(events[0]!.detail, {
    regions: "2-outline",
    collapsed: true,
    primaryState: "disclosed",
    secondaryState: "docked",
    source: h.primaryTrigger,
  });

  // Second wide click symmetrically re-docks primary rail instead of opening a popover
  h.doc.dispatch(h.primaryTrigger, "click");
  assert.equal(h.shell.hasAttribute("data-axm-shell-collapsed"), false);
  assert.equal(h.shell.getAttribute("data-axm-shell-regions"), "3");
  assert.equal(h.primary.getAttribute("data-axm-shell-state"), "docked");
  assert.equal(h.primary.matches(":popover-open"), false);
  assert.equal(h.primaryTrigger.getAttribute("aria-expanded"), "true");
  assert.equal(events.length, 2);
  assert.deepEqual(events[1]!.detail, {
    regions: "3",
    collapsed: false,
    primaryState: "docked",
    secondaryState: "docked",
    source: h.primaryTrigger,
  });

  reg.dispose();
});

test("CommandEvent drives symmetric wide collapse/re-dock and leaves native popover open at narrow width", () => {
  const h = makeShellHarness("commandfor");
  const initialEvents: unknown[] = [];
  h.shell.addEventListener("axm-shell-change", (event) => {
    initialEvents.push((event as unknown as { detail: unknown }).detail);
  });

  const reg = registerAuthoredComposition(h.shell as unknown as HTMLElement);
  // Initial hydration must NOT fire axm-shell-change
  h.deliver({ slot: 900 });
  assert.equal(initialEvents.length, 0);

  // CommandEvent toggle-popover at wide width cancels native popover and toggles collapsed
  const evCollapse = h.doc.dispatch(h.primary, "command", {
    command: "toggle-popover",
    source: h.primaryTrigger,
  } as unknown as Partial<FakeEvent>);
  assert.equal(evCollapse.defaultPrevented, true);
  assert.equal(h.shell.hasAttribute("data-axm-shell-collapsed"), true);
  assert.equal(h.shell.getAttribute("data-axm-shell-regions"), "2-outline");
  assert.equal(h.primaryTrigger.getAttribute("aria-expanded"), "false");
  assert.equal(initialEvents.length, 1);

  // Second CommandEvent toggle-popover at wide width re-docks symmetrically
  const evExpand = h.doc.dispatch(h.primary, "command", {
    command: "toggle-popover",
    source: h.primaryTrigger,
  } as unknown as Partial<FakeEvent>);
  assert.equal(evExpand.defaultPrevented, true);
  assert.equal(h.shell.hasAttribute("data-axm-shell-collapsed"), false);
  assert.equal(h.shell.getAttribute("data-axm-shell-regions"), "3");
  assert.equal(h.primaryTrigger.getAttribute("aria-expanded"), "true");
  assert.equal(initialEvents.length, 2);

  // hide-popover / show-popover CommandEvents work symmetrically at wide width
  h.doc.dispatch(h.primary, "command", {
    command: "hide-popover",
    source: h.primaryTrigger,
  } as unknown as Partial<FakeEvent>);
  assert.equal(h.shell.hasAttribute("data-axm-shell-collapsed"), true);
  h.doc.dispatch(h.primary, "command", {
    command: "show-popover",
    source: h.primaryTrigger,
  } as unknown as Partial<FakeEvent>);
  assert.equal(h.shell.hasAttribute("data-axm-shell-collapsed"), false);

  // Narrow width: CommandEvent is NOT canceled
  h.deliver({ slot: 500 });
  const evNarrow = h.doc.dispatch(h.primary, "command", {
    command: "toggle-popover",
    source: h.primaryTrigger,
  } as unknown as Partial<FakeEvent>);
  assert.equal(evNarrow.defaultPrevented, false);

  reg.dispose();

  // Application command listener installed before registration cancels wide collapse/re-dock
  const guarded = makeShellHarness("commandfor");
  let cancelCmd = true;
  guarded.primary.addEventListener("command", (event) => {
    if (cancelCmd) event.preventDefault();
  });
  const guardedReg = registerAuthoredComposition(
    guarded.shell as unknown as HTMLElement,
  );
  guarded.deliver({ slot: 900 });
  guarded.doc.dispatch(guarded.primary, "command", {
    command: "toggle-popover",
    source: guarded.primaryTrigger,
  } as unknown as Partial<FakeEvent>);
  assert.equal(guarded.shell.hasAttribute("data-axm-shell-collapsed"), false);
  assert.equal(guarded.shell.getAttribute("data-axm-shell-regions"), "3");

  cancelCmd = false;
  guarded.doc.dispatch(guarded.primary, "command", {
    command: "toggle-popover",
    source: guarded.primaryTrigger,
  } as unknown as Partial<FakeEvent>);
  assert.equal(guarded.shell.hasAttribute("data-axm-shell-collapsed"), true);
  guardedReg.dispose();
});

test("aria-controls-only buttons are ignored and popovertarget triggers preserve all native attributes", () => {
  const ariaOnly = makeShellHarness("aria-only");
  const ariaReg = registerAuthoredComposition(
    ariaOnly.shell as unknown as HTMLElement,
  );
  ariaOnly.deliver({ slot: 900 });
  assert.equal(ariaOnly.primaryTrigger.hasAttribute("aria-expanded"), false);
  assert.equal(ariaOnly.secondaryTrigger.hidden, false);
  const ariaClick = ariaOnly.doc.dispatch(ariaOnly.primaryTrigger, "click");
  assert.equal(ariaClick.defaultPrevented, false);
  assert.equal(ariaOnly.shell.hasAttribute("data-axm-shell-collapsed"), false);
  ariaReg.dispose();

  const h = makeShellHarness("popovertarget");
  const reg = registerAuthoredComposition(h.shell as unknown as HTMLElement);

  h.deliver({ slot: 500 });
  assert.equal(h.primaryTrigger.getAttribute("popovertarget"), "shell-nav");
  assert.equal(h.primaryTrigger.hasAttribute("commandfor"), false);
  assert.equal(
    h.secondaryTrigger.getAttribute("popovertarget"),
    "shell-outline",
  );
  assert.equal(h.secondaryTrigger.hasAttribute("commandfor"), false);

  h.deliver({ slot: 900 });
  // Native attributes are never stripped when docked
  assert.equal(h.primaryTrigger.getAttribute("popovertarget"), "shell-nav");
  assert.equal(
    h.secondaryTrigger.getAttribute("popovertarget"),
    "shell-outline",
  );
  assert.equal(h.secondaryTrigger.hidden, true);
  assert.equal(h.primaryTrigger.getAttribute("aria-expanded"), "true");

  // popovertarget-only wide click toggles collapse symmetrically
  const wideCollapse = h.doc.dispatch(h.primaryTrigger, "click");
  assert.equal(wideCollapse.defaultPrevented, true);
  assert.equal(h.shell.hasAttribute("data-axm-shell-collapsed"), true);
  assert.equal(h.primaryTrigger.getAttribute("aria-expanded"), "false");

  const wideExpand = h.doc.dispatch(h.primaryTrigger, "click");
  assert.equal(wideExpand.defaultPrevented, true);
  assert.equal(h.shell.hasAttribute("data-axm-shell-collapsed"), false);
  assert.equal(h.primaryTrigger.getAttribute("aria-expanded"), "true");

  // Dispose preserves native attributes
  reg.dispose();
  assert.equal(h.primaryTrigger.getAttribute("popovertarget"), "shell-nav");
  assert.equal(
    h.secondaryTrigger.getAttribute("popovertarget"),
    "shell-outline",
  );
  assert.equal(h.secondaryTrigger.hidden, false);
});

test("Pillar 3 focus continuity (I6): preserves focus across docking, trigger hiding, and disclosing", () => {
  const h = makeShellHarness("commandfor");
  const reg = registerAuthoredComposition(h.shell as unknown as HTMLElement);

  // 1. Disclosed popover open + focused inside -> widening docks it, calls hidePopover(), keeps focus on navLink
  h.deliver({ slot: 500 });
  h.doc.dispatch(h.primaryTrigger, "click");
  assert.equal(h.primary.matches(":popover-open"), true);
  h.navLink.focus();
  assertSameNode(h.doc.activeElement, h.navLink);

  h.deliver({ slot: 700 });
  assert.equal(h.shell.getAttribute("data-axm-shell-regions"), "2");
  assert.equal(h.primary.matches(":popover-open"), false);
  assertSameNode(h.doc.activeElement, h.navLink);

  // 2. Focus on secondaryTrigger while in 2-col -> widening to 3-col hides trigger and transfers focus to secondary's first focusable link (skipping close btn)
  h.secondaryTrigger.focus();
  assertSameNode(h.doc.activeElement, h.secondaryTrigger);
  h.deliver({ slot: 900 });
  assert.equal(h.shell.getAttribute("data-axm-shell-regions"), "3");
  assert.equal(h.secondaryTrigger.hidden, true);
  assertSameNode(h.doc.activeElement, h.outlineLink);

  // 3. Focus inside docked secondary -> narrowing to 2-col opens secondary popover and preserves focus on outlineLink
  h.deliver({ slot: 700 });
  assert.equal(h.shell.getAttribute("data-axm-shell-regions"), "2");
  assert.equal(h.secondary.matches(":popover-open"), true);
  assertSameNode(h.doc.activeElement, h.outlineLink);

  // 4. Activating a link inside an open popover rail hides the popover
  h.doc.dispatch(h.outlineLink, "click");
  assert.equal(h.secondary.matches(":popover-open"), false);

  reg.dispose();
});

test("beforetoggle open is prevented if a region is currently docked", () => {
  const h = makeShellHarness("both");
  const reg = registerAuthoredComposition(h.shell as unknown as HTMLElement);
  h.deliver({ slot: 900 });
  assert.equal(h.primary.getAttribute("data-axm-shell-state"), "docked");

  const dispatched = h.doc.dispatch(h.primary, "beforetoggle", {
    newState: "open",
  } as unknown as Partial<FakeEvent>);
  assert.equal(dispatched.defaultPrevented, true);

  reg.dispose();
});

test("Shell validates contract before mutating DOM, participates in claims, and cleans up completely on dispose", () => {
  const doc = new ShellFakeDocument();
  const empty = doc.createElement("div");
  empty.setAttribute("data-axm", "Shell");
  doc.body.append(empty);
  assert.throws(
    () => registerAuthoredComposition(empty as unknown as HTMLElement),
    /requires a main region/,
  );
  assert.equal(empty.children.length, 0);

  const missingPopover = doc.createElement("div");
  missingPopover.setAttribute("data-axm", "Shell");
  const badAside = doc.createElement("aside");
  badAside.setAttribute("data-axm-shell-region", "primary");
  const mainOnly = doc.createElement("main");
  mainOnly.setAttribute("data-axm-shell-region", "main");
  missingPopover.append(badAside, mainOnly);
  doc.body.append(missingPopover);
  assert.throws(
    () => registerAuthoredComposition(missingPopover as unknown as HTMLElement),
    /must declare popover="auto"/,
  );
  assert.equal(missingPopover.children.length, 2);

  // Claims prevent double registration on Shell or its regions
  const h = makeShellHarness("both");
  const reg = registerAuthoredComposition(h.shell as unknown as HTMLElement);
  assert.throws(
    () => registerAuthoredComposition(h.shell as unknown as HTMLElement),
    /already belongs to a Shell/,
  );

  // Inner authored composition inside main region is allowed (placed claim on main, not sealed!)
  const innerStack = h.doc.createElement("div");
  innerStack.setAttribute("data-axm", "Stack");
  const atom = h.doc.createElement("span");
  atom.setAttribute("data-axm-atom", "");
  innerStack.append(atom);
  h.main.append(innerStack);
  const innerReg = registerAuthoredComposition(
    innerStack as unknown as HTMLElement,
  );
  assert.equal(innerStack.getAttribute("data-axm-level"), "1");
  innerReg.dispose();

  // Disposal removes mechanical boxes, attributes, and claims cleanly
  const observer = Deliveries.created.at(-1)!;
  reg.dispose();
  assert.equal(h.shell.hasAttribute("data-axm-shell-regions"), false);
  assert.equal(h.primary.hasAttribute("data-axm-shell-state"), false);
  assert.equal(h.secondary.hasAttribute("data-axm-shell-state"), false);
  assert.equal(
    h.shell.children.some((c) => c.hasAttribute("data-axm-mechanical")),
    false,
  );
  assert.equal(observer.targets.size, 0);

  // Re-registering after dispose succeeds
  const reg2 = registerAuthoredComposition(h.shell as unknown as HTMLElement);
  reg2.dispose();
});

test("preserves authored hidden state on triggers, restores tabindex=-1 focus when docking, and scopes close-control marking", () => {
  const h = makeShellHarness("commandfor");

  // 1. Authored-hidden primary trigger stays hidden across disclosed & docked transitions.
  h.primaryTrigger.setAttribute("hidden", "");
  h.primaryTrigger.hidden = true;

  // 2. Programmatically focusable heading (tabindex="-1") inside primary rail.
  const heading = h.doc.createElement("h2");
  heading.setAttribute("tabindex", "-1");
  heading.tabIndex = -1;
  h.primary.append(heading);

  // 3. Nested popover inside primary rail has its own hide-popover button.
  const nestedPop = h.doc.createElement("div");
  nestedPop.id = "nested-pop";
  nestedPop.setAttribute("popover", "auto");
  const nestedClose = h.doc.createElement("button");
  nestedClose.setAttribute("command", "hide-popover");
  nestedClose.setAttribute("commandfor", "nested-pop");
  nestedPop.append(nestedClose);
  h.primary.append(nestedPop);

  const reg = registerAuthoredComposition(h.shell as unknown as HTMLElement);

  h.deliver({ slot: 500 });
  assert.equal(h.primaryTrigger.hasAttribute("hidden"), true);
  assert.equal(h.primaryTrigger.hidden, true);
  assert.equal(h.closePrimaryBtn.hasAttribute("data-axm-shell-close"), true);
  assert.equal(nestedClose.hasAttribute("data-axm-shell-close"), false);

  // Open primary popover and focus tabindex="-1" heading, then widen to dock it.
  h.primary.showPopover();
  heading.focus();
  assertSameNode(h.doc.activeElement, heading);

  h.deliver({ slot: 900 });
  assert.equal(h.shell.getAttribute("data-axm-shell-regions"), "3");
  assert.equal(h.primary.matches(":popover-open"), false);
  assertSameNode(h.doc.activeElement, heading);
  assert.equal(h.primaryTrigger.hidden, true);

  reg.dispose();
  assert.equal(h.closePrimaryBtn.hasAttribute("data-axm-shell-close"), false);
  assert.equal(nestedClose.hasAttribute("data-axm-shell-close"), false);
});

test("honors defaultPrevented on trigger clicks and records ancestor within claims symmetrically", () => {
  const h = makeShellHarness("commandfor");
  const reg = registerAuthoredComposition(h.shell as unknown as HTMLElement);

  // Canceled click on disclosed trigger does not open popover
  h.deliver({ slot: 500 });
  h.primaryTrigger.addEventListener("click", (event) => {
    event.preventDefault();
  });
  h.doc.dispatch(h.primaryTrigger, "click");
  assert.equal(h.primary.matches(":popover-open"), false);

  // Canceled click on docked trigger does not collapse rail
  h.deliver({ slot: 900 });
  h.doc.dispatch(h.primaryTrigger, "click");
  assert.equal(h.shell.hasAttribute("data-axm-shell-collapsed"), false);
  assert.equal(h.shell.getAttribute("data-axm-shell-regions"), "3");

  reg.dispose();

  // Ancestor within claim prevents enclosing sealed atom regardless of registration order
  const doc = new ShellFakeDocument();
  const outerSwitcher = doc.createElement("div");
  outerSwitcher.setAttribute("data-axm", "Switcher");
  const sealedAtom = doc.createElement("div");
  sealedAtom.setAttribute("data-axm-atom", "");
  const innerShell = doc.createElement("div");
  innerShell.setAttribute("data-axm", "Shell");
  const main = doc.createElement("main");
  main.setAttribute("data-axm-shell-region", "main");
  innerShell.append(main);
  sealedAtom.append(innerShell);
  outerSwitcher.append(sealedAtom);
  doc.body.append(outerSwitcher);

  // Shell registered first -> outer Switcher trying to seal ancestor must throw
  const shellReg = registerAuthoredComposition(
    innerShell as unknown as HTMLElement,
  );
  assert.throws(
    () => registerAuthoredComposition(outerSwitcher as unknown as HTMLElement),
    /contains a Shell/,
  );
  shellReg.dispose();

  // Now outer Switcher can register cleanly after Shell disposed
  const outerReg = registerAuthoredComposition(
    outerSwitcher as unknown as HTMLElement,
  );
  outerReg.dispose();
});

test("moves focus out of collapsing docked primary rail, re-dispatches in-place kind swap on refresh, and invalidates on visibility probe", () => {
  const h = makeShellHarness("commandfor");

  // Author a collapse trigger inside the docked primary rail itself
  const innerToggle = h.doc.createElement("button");
  innerToggle.setAttribute("command", "toggle-popover");
  innerToggle.setAttribute("commandfor", "shell-nav");
  h.primary.append(innerToggle);

  // Remove external primaryTrigger so fallback goes to main (also test external trigger priority first)
  const reg = registerAuthoredComposition(h.shell as unknown as HTMLElement);
  h.deliver({ slot: 900 });
  assert.equal(h.shell.getAttribute("data-axm-shell-regions"), "3");

  // Focus innerToggle inside docked rail and click it -> focus moves to visible external primaryTrigger
  innerToggle.focus();
  assertSameNode(h.doc.activeElement, innerToggle);
  h.doc.dispatch(innerToggle, "click");
  assert.equal(h.shell.hasAttribute("data-axm-shell-collapsed"), true);
  assert.equal(h.primary.getAttribute("data-axm-shell-state"), "disclosed");
  assertSameNode(h.doc.activeElement, h.primaryTrigger);

  // Uncollapse and remove external primaryTrigger; collapsing from inside rail moves focus to main
  h.shell.removeAttribute("data-axm-shell-collapsed");
  h.primaryTrigger.remove();
  reg.refresh();
  assert.equal(h.shell.getAttribute("data-axm-shell-regions"), "3");

  innerToggle.focus();
  h.doc.dispatch(innerToggle, "click");
  assert.equal(h.primary.getAttribute("data-axm-shell-state"), "disclosed");
  assertSameNode(h.doc.activeElement, h.mainLink);

  // Visibility probe invalidation: hide secondary and deliver probe size change -> drops to 1
  h.shell.removeAttribute("data-axm-shell-collapsed");
  reg.refresh();
  assert.equal(h.shell.getAttribute("data-axm-shell-regions"), "3");
  h.secondary.hidden = true;
  const observer = Deliveries.created.at(-1)!;
  const secProbe = h.shell.children.find(
    (c) => c.getAttribute("data-axm-mechanical") === "shell-secondary-present",
  )!;
  observer.deliver([secProbe, 1, 1]);
  assert.equal(h.shell.getAttribute("data-axm-shell-regions"), "2");

  // In-place kind swap on the exact same root element: Shell -> Stack -> Shell
  h.shell.setAttribute("data-axm", "Stack");
  h.primary.remove();
  h.main.remove();
  h.secondary.remove();
  const atom = h.doc.createElement("span");
  atom.setAttribute("data-axm-atom", "");
  h.shell.append(atom);
  reg.refresh();
  assert.equal(h.shell.hasAttribute("data-axm-shell-regions"), false);
  assert.equal(h.shell.getAttribute("data-axm-level"), "1");

  // Swap back in place from Stack -> Shell
  atom.remove();
  h.shell.setAttribute("data-axm", "Shell");
  h.shell.append(h.primary, h.main);
  reg.refresh();
  assert.equal(h.shell.hasAttribute("data-axm-level"), false);
  assert.equal(
    h.shell.children.some(
      (c) => c.getAttribute("data-axm-mechanical") === "slot",
    ),
    true,
  );

  reg.dispose();
});

test("AxiomaticLayout custom element registers Shell, supports live swap to Stack, and disposes cleanly", async () => {
  let activeDocument = new ShellFakeDocument();
  const registryMap = new Map<string, CustomElementConstructor>();
  const fakeRegistry = {
    get: (name: string) => registryMap.get(name),
    define: (name: string, ctor: CustomElementConstructor) => {
      registryMap.set(name, ctor);
    },
  };

  class MockHTMLElement extends ShellFakeElement {
    disconnected: (() => void) | undefined;
    constructor() {
      super("axiomatic-layout", activeDocument);
    }
    override remove() {
      const wasConnected = this.isConnected;
      super.remove();
      if (wasConnected && !this.isConnected) {
        for (const each of [this, ...this.querySelectorAll("*")]) {
          (each as Partial<MockHTMLElement>).disconnected?.();
        }
      }
    }
  }

  class CustomShellFakeDocument extends ShellFakeDocument {
    override createElement(tagName: string): ShellFakeElement {
      const ctor = registryMap.get(tagName.toLowerCase());
      if (ctor) {
        const instance = new ctor() as unknown as MockHTMLElement & {
          connectedCallback?: () => void;
          disconnectedCallback?: () => void;
        };
        instance.connected = () => instance.connectedCallback?.();
        instance.disconnected = () => instance.disconnectedCallback?.();
        return instance;
      }
      return super.createElement(tagName);
    }
  }

  const prevHTMLElement = (globalThis as { HTMLElement?: unknown }).HTMLElement;
  const prevCustomElements = (globalThis as { customElements?: unknown })
    .customElements;
  try {
    (globalThis as { HTMLElement: unknown }).HTMLElement = MockHTMLElement;
    (globalThis as { customElements: unknown }).customElements = fakeRegistry;

    const mod = (await import(
      `../packages/layout/index.ts?shell-mock=${Date.now()}`
    )) as typeof import("../packages/layout/index.ts");

    const doc = new CustomShellFakeDocument();
    activeDocument = doc;
    const boundary = doc.createElement(
      "axiomatic-layout",
    ) as unknown as InstanceType<typeof mod.AxiomaticLayout> & MockHTMLElement;

    const shell = doc.createElement("div");
    shell.setAttribute("data-axm", "Shell");
    const primary = doc.createElement("aside");
    primary.setAttribute("popover", "auto");
    primary.setAttribute("data-axm-shell-region", "primary");
    const main = doc.createElement("main");
    main.setAttribute("data-axm-shell-region", "main");
    shell.append(primary, main);
    boundary.append(shell);
    doc.body.append(boundary);

    assert.equal(
      shell.children.some(
        (c) => c.getAttribute("data-axm-mechanical") === "slot",
      ),
      true,
    );

    // Swap Shell for Stack + refresh()
    const stack = doc.createElement("div");
    stack.setAttribute("data-axm", "Stack");
    const atom = doc.createElement("span");
    atom.setAttribute("data-axm-atom", "");
    stack.append(atom);
    shell.remove();
    boundary.append(stack);
    boundary.refresh();

    assert.equal(
      shell.children.some((c) => c.hasAttribute("data-axm-mechanical")),
      false,
    );
    assert.equal(stack.getAttribute("data-axm-level"), "1");

    boundary.remove();
    assert.equal(stack.hasAttribute("data-axm-level"), false);
  } finally {
    (globalThis as { HTMLElement?: unknown }).HTMLElement = prevHTMLElement;
    (globalThis as { customElements?: unknown }).customElements =
      prevCustomElements;
  }
});

test("keeps narrow disclosed popover open across narrow width changes, stops publication on dispose in focusin, and preserves retargeted triggers on refresh", () => {
  // 1. Disclosed primary popover at narrow width stays open across narrow width changes (500 -> 501)
  const h = makeShellHarness("commandfor");
  const reg = registerAuthoredComposition(h.shell as unknown as HTMLElement);
  h.deliver({ slot: 500 });
  h.doc.dispatch(h.primaryTrigger, "click");
  assert.equal(h.primary.matches(":popover-open"), true);
  h.navLink.focus();
  assertSameNode(h.doc.activeElement, h.navLink);

  h.deliver({ slot: 501 });
  assert.equal(h.primary.matches(":popover-open"), true);
  assertSameNode(h.doc.activeElement, h.navLink);

  // 2. Retargeting a trigger to an application panel preserves the new target on refresh()
  h.primaryTrigger.setAttribute("commandfor", "application-panel");
  reg.refresh();
  assert.equal(
    h.primaryTrigger.getAttribute("commandfor"),
    "application-panel",
  );

  // 3. Disposing Shell inside a focusin handler during dock transition leaves restored trigger visible
  h.shell.removeAttribute("data-axm-shell-collapsed");
  reg.refresh();
  h.deliver({ slot: 700 });
  assert.equal(h.secondaryTrigger.hidden, false);
  h.secondaryTrigger.focus();
  assertSameNode(h.doc.activeElement, h.secondaryTrigger);
  h.outlineLink.addEventListener("focusin", () => {
    reg.dispose();
  });
  h.deliver({ slot: 900 });
  assert.equal(h.secondaryTrigger.hidden, false);
  assert.equal(h.secondaryTrigger.hasAttribute("hidden"), false);
});

function nodeDepth(el: FakeElement | null): number {
  let depth = 0;
  for (let cur = el; cur; cur = cur.parentNode) depth++;
  return depth;
}

function deepestObservedSlotTarget(
  group: FakeElement,
  deliveries: Deliveries,
): FakeElement | undefined {
  const slotHolder = group.children.find(
    (c) => c.getAttribute("data-axm-mechanical") === "slot",
  );
  if (!slotHolder) return undefined;
  let cur: FakeElement | undefined = slotHolder;
  while (cur && cur.children.length > 0) {
    cur = cur.children[0];
  }
  if (!cur) return undefined;
  return deliveries.targets.has(cur) ? cur : undefined;
}

test("propagates Shell slot depth floor to nested Switchers and clears it on dispose", () => {
  const doc = new ShellFakeDocument();
  const outer = doc.createElement("div");
  outer.setAttribute("data-axm", "Switcher");
  const outerAtom = doc.createElement("div");
  outerAtom.setAttribute("data-axm-atom", "");
  const mid = doc.createElement("div");
  mid.setAttribute("data-axm", "Switcher");
  const midAtom = doc.createElement("div");
  midAtom.setAttribute("data-axm-atom", "");
  const deep = doc.createElement("div");
  deep.setAttribute("data-axm", "Switcher");
  const deepAtom = doc.createElement("div");
  deepAtom.setAttribute("data-axm-atom", "");
  const container = doc.createElement("div");
  container.setAttribute("data-axm-atom", "container");

  const shell = doc.createElement("div");
  shell.setAttribute("data-axm", "Shell");
  const main = doc.createElement("main");
  main.setAttribute("data-axm-shell-region", "main");
  const inner = doc.createElement("div");
  inner.setAttribute("data-axm", "Switcher");
  const innerA = doc.createElement("div");
  innerA.setAttribute("data-axm-atom", "");
  const innerB = doc.createElement("div");
  innerB.setAttribute("data-axm-atom", "");
  inner.append(innerA, innerB);
  main.append(inner);
  shell.append(main);
  container.append(shell);
  deep.append(container, deepAtom);
  mid.append(deep, midAtom);
  outer.append(mid, outerAtom);
  doc.body.append(outer);

  const innerReg = registerAuthoredComposition(inner as unknown as HTMLElement);
  const shellReg = registerAuthoredComposition(shell as unknown as HTMLElement);
  const outerReg = registerAuthoredComposition(outer as unknown as HTMLElement);
  const deliveries = Deliveries.created.at(-1)!;

  const deepOuterTarget = deepestObservedSlotTarget(deep, deliveries)!;
  const shellTarget = deepestObservedSlotTarget(shell, deliveries)!;
  const innerTarget = deepestObservedSlotTarget(inner, deliveries)!;
  assert.ok(deepOuterTarget && shellTarget && innerTarget);
  assert.equal(nodeDepth(shellTarget) > nodeDepth(deepOuterTarget), true);
  assert.equal(nodeDepth(innerTarget) > nodeDepth(shellTarget), true);

  const depthWhileShellActive = nodeDepth(innerTarget);
  // Disposing Shell clears its floor on root, automatically updating nested subscribers
  shellReg.dispose();
  const innerTargetAfterDispose = deepestObservedSlotTarget(inner, deliveries)!;
  assert.equal(
    nodeDepth(innerTargetAfterDispose) < depthWhileShellActive,
    true,
  );
  assert.equal(
    nodeDepth(innerTargetAfterDispose) > nodeDepth(deepOuterTarget),
    true,
  );

  innerReg.dispose();
  outerReg.dispose();
});

test("falls back to main focus when external rail trigger is disabled or fails to take focus on collapse", () => {
  const h = makeShellHarness("commandfor");
  const inRailToggle = h.doc.createElement("button");
  inRailToggle.setAttribute("command", "toggle-popover");
  inRailToggle.setAttribute("commandfor", "shell-nav");
  h.primary.append(inRailToggle);

  h.primaryTrigger.setAttribute("disabled", "");
  const reg = registerAuthoredComposition(h.shell as unknown as HTMLElement);

  h.deliver({ slot: 900 });
  assert.equal(h.shell.getAttribute("data-axm-shell-regions"), "3");

  // 1. Disabled external trigger: collapse from inside rail falls back to main content
  inRailToggle.focus();
  assertSameNode(h.doc.activeElement, inRailToggle);
  h.doc.dispatch(inRailToggle, "click");
  assert.equal(h.shell.hasAttribute("data-axm-shell-collapsed"), true);
  assertSameNode(h.doc.activeElement, h.mainLink);

  // 2. Enabled external trigger whose focus() fails to move activeElement also falls back to main
  h.shell.removeAttribute("data-axm-shell-collapsed");
  h.primaryTrigger.removeAttribute("disabled");
  reg.refresh();
  h.deliver({ slot: 900 });
  h.primaryTrigger.focus = () => {};
  inRailToggle.focus();
  h.doc.dispatch(inRailToggle, "click");
  assert.equal(h.shell.hasAttribute("data-axm-shell-collapsed"), true);
  assertSameNode(h.doc.activeElement, h.mainLink);

  reg.dispose();
});

test("interrupts stale publish cleanly when regions attribute reaction sets collapsed and refreshes", () => {
  const h = makeShellHarness("commandfor");
  const reg = registerAuthoredComposition(h.shell as unknown as HTMLElement);
  h.deliver({ slot: 700 });
  assert.equal(h.shell.getAttribute("data-axm-shell-regions"), "2");
  assert.equal(h.primary.getAttribute("data-axm-shell-state"), "docked");

  // Track every primary region-state write after the reaction triggers refresh()
  const stateWrites: string[] = [];
  const origPrimarySetAttr = h.primary.setAttribute.bind(h.primary);
  let reacted = false;
  h.primary.setAttribute = (name: string, value: string) => {
    origPrimarySetAttr(name, value);
    if (reacted && name === "data-axm-shell-state") stateWrites.push(value);
  };

  const origRootSetAttr = h.shell.setAttribute.bind(h.shell);
  h.shell.setAttribute = (name: string, value: string) => {
    origRootSetAttr(name, value);
    if (!reacted && name === "data-axm-shell-regions" && value === "3") {
      reacted = true;
      origRootSetAttr("data-axm-shell-collapsed", "");
      reg.refresh();
    }
  };

  // Widening triggers 2 -> 3, reaction collapses and calls refresh(), aborting stale publish
  h.deliver({ slot: 900 });
  assert.equal(reacted, true);
  assert.deepEqual(stateWrites, ["disclosed"]);
  assert.equal(h.shell.getAttribute("data-axm-shell-regions"), "2-outline");
  assert.equal(h.primary.getAttribute("data-axm-shell-state"), "disclosed");
  assert.equal(h.secondary.getAttribute("data-axm-shell-state"), "docked");

  reg.dispose();
});

test("validates kind swaps before disposing active registration in registerAuthoredComposition", () => {
  // 1. Switcher -> invalid Shell (missing region attribute / main) keeps Switcher intact
  const doc = new ShellFakeDocument();
  const group = doc.createElement("div");
  group.setAttribute("data-axm", "Switcher");
  const a = doc.createElement("div");
  a.setAttribute("data-axm-atom", "");
  const b = doc.createElement("div");
  b.setAttribute("data-axm-atom", "");
  group.append(a, b);
  doc.body.append(group);

  const reg = registerAuthoredComposition(group as unknown as HTMLElement);
  assert.equal(group.getAttribute("data-axm-level"), "1");
  group.setAttribute("data-axm", "Shell");
  assert.throws(() => reg.refresh(), /must declare data-axm-shell-region/);
  // Previous Switcher registration was not disposed
  assert.equal(group.getAttribute("data-axm-level"), "1");
  assert.equal(
    group.children.some(
      (c) => c.getAttribute("data-axm-mechanical") === "slot",
    ),
    true,
  );
  reg.dispose();

  // 2. Shell -> conflicting Stack (main already claimed separately) keeps Shell intact
  const h = makeShellHarness("commandfor");
  const nestedStack = h.doc.createElement("div");
  nestedStack.setAttribute("data-axm", "Stack");
  const innerAtom = h.doc.createElement("span");
  innerAtom.setAttribute("data-axm-atom", "");
  nestedStack.append(innerAtom);
  h.main.append(nestedStack);
  const innerReg = registerAuthoredComposition(
    nestedStack as unknown as HTMLElement,
  );

  const shellReg = registerAuthoredComposition(
    h.shell as unknown as HTMLElement,
  );
  h.deliver({ slot: 900 });
  assert.equal(h.shell.getAttribute("data-axm-shell-regions"), "3");

  // Swapping Shell -> Stack fails validation because child regions lack data-axm-atom/group
  // and/or conflict, leaving Shell active and regions attribute intact
  h.shell.setAttribute("data-axm", "Stack");
  assert.throws(() => shellReg.refresh(), /group or an atom/);
  assert.equal(h.shell.getAttribute("data-axm-shell-regions"), "3");
  assert.equal(h.primary.getAttribute("data-axm-shell-state"), "docked");

  // Conflict check with external group claiming a direct child during swap
  h.primary.remove();
  h.secondary.remove();
  h.mainLink.remove();
  h.main.setAttribute("data-axm", "Stack");
  const mainSubAtom = h.doc.createElement("span");
  mainSubAtom.setAttribute("data-axm-atom", "");
  nestedStack.remove();
  h.main.append(mainSubAtom);
  const externalMainReg = registerAuthoredComposition(
    h.main as unknown as HTMLElement,
  );
  // Swapping Shell -> Stack fails claim check against externalMainReg while keeping Shell intact
  assert.throws(() => shellReg.refresh(), /already belongs to/);
  assert.equal(h.shell.getAttribute("data-axm-shell-regions"), "3");

  externalMainReg.dispose();
  innerReg.dispose();
  shellReg.dispose();
});

test("preserves application focusin redirects instead of falling back to rail container", () => {
  // 1. Widening 700 -> 900 docks secondary rail while secondaryTrigger is focused,
  // and outlineLink's focusin handler redirects focus to mainLink (no fallback onto secondary)
  const h = makeShellHarness("commandfor");
  const reg = registerAuthoredComposition(h.shell as unknown as HTMLElement);
  h.deliver({ slot: 700 });
  assert.equal(h.shell.getAttribute("data-axm-shell-regions"), "2");
  h.secondaryTrigger.focus();
  assertSameNode(h.doc.activeElement, h.secondaryTrigger);

  h.outlineLink.addEventListener("focusin", () => {
    h.mainLink.focus();
  });

  h.deliver({ slot: 900 });
  assert.equal(h.shell.getAttribute("data-axm-shell-regions"), "3");
  assertSameNode(h.doc.activeElement, h.mainLink);
  assert.equal(h.secondary.hasAttribute("tabindex"), false);

  // 2. Collapsing docked primary rail from inside preserves an external trigger focusin redirect
  const customDest = h.doc.createElement("button");
  h.main.append(customDest);
  const inRailToggle = h.doc.createElement("button");
  inRailToggle.setAttribute("command", "toggle-popover");
  inRailToggle.setAttribute("commandfor", "shell-nav");
  h.primary.append(inRailToggle);
  reg.refresh();
  h.deliver({ slot: 900 });
  inRailToggle.focus();
  let redirectExternal = true;
  h.primaryTrigger.addEventListener("focusin", () => {
    if (redirectExternal) {
      redirectExternal = false;
      customDest.focus();
    }
  });
  h.doc.dispatch(inRailToggle, "click");
  assert.equal(h.shell.hasAttribute("data-axm-shell-collapsed"), true);
  assertSameNode(h.doc.activeElement, customDest);

  reg.dispose();
});

test("stops trigger attribute writes cleanly when an aria-expanded reaction disposes Shell", () => {
  const h = makeShellHarness("commandfor");
  const reg = registerAuthoredComposition(h.shell as unknown as HTMLElement);
  h.deliver({ slot: 900 });
  assert.equal(h.shell.getAttribute("data-axm-shell-regions"), "3");
  assert.equal(h.primaryTrigger.getAttribute("aria-expanded"), "true");

  const origSetAttr = h.primaryTrigger.setAttribute.bind(h.primaryTrigger);
  h.primaryTrigger.setAttribute = (name: string, value: string) => {
    origSetAttr(name, value);
    if (name === "aria-expanded" && value === "false") {
      reg.dispose();
    }
  };

  // Narrowing to 500px updates aria-expanded="false" -> reaction disposes Shell cleanly
  h.deliver({ slot: 500 });
  assert.equal(h.primaryTrigger.getAttribute("command"), "toggle-popover");
  assert.equal(h.primaryTrigger.getAttribute("commandfor"), "shell-nav");
  assert.equal(h.primaryTrigger.hasAttribute("aria-expanded"), false);
  assert.equal(h.secondaryTrigger.hasAttribute("aria-expanded"), false);
});

test("fake-DOM inspect.custom and assertSameNode stay compact without circular AssertionError graphs", () => {
  const h = makeShellHarness("commandfor");
  h.navLink.focus();
  assert.equal(inspect(h.primary), "<ShellFakeElement aside#shell-nav>");
  assert.equal(inspect(h.doc.activeElement), "<ShellFakeElement a>");
  assert.equal(inspect(h.doc), "<ShellFakeDocument>");
  assert.equal(inspect(h.doc.defaultView), "<FakeWindow>");

  let mismatch: assert.AssertionError | undefined;
  try {
    assertSameNode(h.doc.activeElement, h.mainLink, "active element");
  } catch (err) {
    mismatch = err as assert.AssertionError;
  }
  assert.ok(mismatch);
  assert.match(
    mismatch.message,
    /active element: expected <ShellFakeElement a>, got <ShellFakeElement a>/,
  );
  assert.equal("actual" in mismatch && mismatch.actual !== undefined, false);
  assert.equal(
    "expected" in mismatch && mismatch.expected !== undefined,
    false,
  );
});

test("focusFirstVisibleIn skips inert and disabled-fieldset candidates and continues past a declining candidate", () => {
  const h = makeShellHarness("commandfor");
  // Place an inert wrapper, a disabled fieldset, a declining button, and a real
  // button ahead of h.mainLink inside h.main so collapse must walk past all three.
  const inertWrap = h.doc.createElement("div");
  inertWrap.setAttribute("inert", "");
  const inertBtn = h.doc.createElement("button");
  inertWrap.append(inertBtn);

  const disabledFs = h.doc.createElement("fieldset");
  disabledFs.setAttribute("disabled", "");
  const fsBtn = h.doc.createElement("button");
  disabledFs.append(fsBtn);

  const decliningBtn = h.doc.createElement("button");
  decliningBtn.focus = () => {
    // Decline focus without moving activeElement
  };

  const goodBtn = h.doc.createElement("button");
  h.main.insertBefore(inertWrap, h.mainLink);
  h.main.insertBefore(disabledFs, h.mainLink);
  h.main.insertBefore(decliningBtn, h.mainLink);
  h.main.insertBefore(goodBtn, h.mainLink);

  // Remove the primary trigger outside the rail so collapsing primary while
  // focus is inside primary must fall back to focusFirstVisibleIn(main).
  const inRailToggle = h.doc.createElement("button");
  inRailToggle.setAttribute("command", "toggle-popover");
  inRailToggle.setAttribute("commandfor", "shell-nav");
  h.primary.append(inRailToggle);
  h.primaryTrigger.hidden = true;

  // Also test case-insensitive data-axm="shell".
  h.shell.setAttribute("data-axm", "shell");
  const reg = registerAuthoredComposition(h.shell as unknown as HTMLElement);
  h.deliver({ slot: 900 });

  inRailToggle.focus();
  h.doc.dispatch(inRailToggle, "click");
  assert.equal(h.shell.hasAttribute("data-axm-shell-collapsed"), true);
  assertSameNode(h.doc.activeElement, goodBtn);

  reg.dispose();
});

test("shellRegionsFor decides 1 / 2 / 2-outline / 3 purely from slot and rail metrics", () => {
  const base = {
    proseMin: 384,
    navWidth: 232,
    outlineWidth: 184,
    gap: 24,
    hasPrimary: true,
    hasSecondary: true,
    userCollapsed: false,
  };

  // All 3 fit: 232 + 384 + 184 + 48 = 848
  assert.deepEqual(shellRegionsFor({ ...base, slotWidth: 848 }), {
    regions: "3",
    primaryState: "docked",
    secondaryState: "docked",
    canDockPrimary: true,
  });

  // Below 3-region threshold, above 2-region threshold (232 + 384 + 24 = 640)
  assert.deepEqual(shellRegionsFor({ ...base, slotWidth: 800 }), {
    regions: "2",
    primaryState: "docked",
    secondaryState: "disclosed",
    canDockPrimary: true,
  });

  // User-collapsed primary lets secondary dock as 2-outline (384 + 184 + 24 = 592)
  assert.deepEqual(
    shellRegionsFor({ ...base, slotWidth: 848, userCollapsed: true }),
    {
      regions: "2-outline",
      primaryState: "disclosed",
      secondaryState: "docked",
      canDockPrimary: true,
    },
  );

  // Narrower than 2-outline threshold collapses to 1 region
  assert.deepEqual(
    shellRegionsFor({ ...base, slotWidth: 580, userCollapsed: true }),
    {
      regions: "1",
      primaryState: "disclosed",
      secondaryState: "disclosed",
      canDockPrimary: false,
    },
  );

  // Without a primary rail, secondary docks directly into 2-outline when it fits
  assert.deepEqual(
    shellRegionsFor({ ...base, hasPrimary: false, slotWidth: 600 }),
    {
      regions: "2-outline",
      primaryState: "disclosed",
      secondaryState: "docked",
      canDockPrimary: false,
    },
  );

  // Exact fitTolerance boundary still docks
  assert.deepEqual(shellRegionsFor({ ...base, slotWidth: 640 - 1 / 32 }), {
    regions: "2",
    primaryState: "docked",
    secondaryState: "disclosed",
    canDockPrimary: true,
  });
});
