/** Bare native consumer: no guide, inspection renderer or teaching controls. */
import {
  installMore,
  type More,
  type RowBaseParts,
  type RowParts,
} from "../../../packages/layout/internal/more.ts";
import { registerAuthoredComposition } from "../../../packages/layout/index.ts";

type Check = { label: string; pass: boolean; detail?: unknown };
type Result = { checks: Check[]; errors: string[]; geometryReads: string[] };
interface Fixture extends RowBaseParts {
  panel: HTMLElement;
  host: HTMLElement;
  before: HTMLButtonElement;
  after: HTMLButtonElement;
  controller: More;
  dispose(): void;
}
const stage = document.querySelector<HTMLElement>("#stage")!;
const output = document.querySelector<HTMLElement>("#results")!;
const runButton = document.querySelector<HTMLButtonElement>("#run")!;
const NativeObserver = ResizeObserver;
const observers: Observed[] = [];
let active: Result | undefined;
let delivering = false;
class Observed extends NativeObserver {
  readonly targets = new Set<Element>();
  constructor(callback: ResizeObserverCallback) {
    super((entries, observer) => {
      delivering = true;
      try {
        callback(entries, observer);
      } finally {
        delivering = false;
      }
    });
    observers.push(this);
  }
  override observe(target: Element, options?: ResizeObserverOptions): void {
    super.observe(target, options);
    this.targets.add(target);
  }
  override unobserve(target: Element): void {
    super.unobserve(target);
    this.targets.delete(target);
  }
}
window.ResizeObserver = Observed;
const nativeRect = Element.prototype.getBoundingClientRect;
Element.prototype.getBoundingClientRect = function (): DOMRect {
  if (delivering) active?.geometryReads.push("getBoundingClientRect");
  return nativeRect.call(this);
};
const nativeStyle = window.getComputedStyle;
window.getComputedStyle = function (
  element: Element,
  pseudo?: string | null,
): CSSStyleDeclaration {
  if (delivering) active?.geometryReads.push("getComputedStyle");
  return nativeStyle.call(window, element, pseudo);
};
window.addEventListener("error", (event) => active?.errors.push(event.message));
const settle = async (frames = 6): Promise<void> => {
  for (let i = 0; i < frames; i++) await new Promise(requestAnimationFrame);
};
const check = (label: string, pass: boolean, detail?: unknown): void => {
  active?.checks.push({ label, pass, detail });
};
function button(label: string, disabled = false): HTMLButtonElement {
  const element = document.createElement("button");
  element.textContent = label;
  element.className = "action";
  element.disabled = disabled;
  return element;
}
function group(
  label: string,
  children: HTMLElement[],
  arrangement = "shelf",
): HTMLElement {
  const element = document.createElement("div");
  element.className = `group ${arrangement}`;
  element.setAttribute("role", "group");
  element.setAttribute("aria-label", label);
  element.append(...children);
  return element;
}
let sequence = 0;
async function fixture(
  members: HTMLElement[],
  marks: boolean[],
  width = 160,
  /** Runs as soon as the row is installed, before the browser reports. */
  installed?: (controller: More) => void,
): Promise<Fixture> {
  const host = document.createElement("section");
  const before = button("Before"),
    after = button("After");
  const row = document.createElement("nav");
  row.className = "row";
  row.style.inlineSize = `${width}px`;
  const trigger = button("More");
  trigger.className = "trigger";
  const panel = document.createElement("div");
  panel.id = `panel-${++sequence}`;
  panel.className = "panel";
  panel.setAttribute("popover", "auto");
  trigger.setAttribute("popovertarget", panel.id);
  const slot = document.createElement("span"),
    gapMeasure = document.createElement("span");
  gapMeasure.append(
    document.createElement("span"),
    document.createElement("span"),
  );
  row.append(...members, trigger, panel, slot, gapMeasure);
  host.append(before, row, after);
  stage.append(host);
  const parts: RowParts = { row, trigger, panel, slot, gapMeasure, members };
  const controller = installMore(parts, marks);
  installed?.(controller);
  await settle();
  return {
    ...parts,
    host,
    before,
    after,
    controller,
    dispose() {
      controller.dispose();
      host.remove();
    },
  };
}
function authored(): {
  root: HTMLElement;
  members: HTMLButtonElement[];
  refresh(): void;
  dispose(): void;
} {
  const root = document.createElement("div");
  root.dataset.axiomatic = "Switcher";
  root.style.cssText = "inline-size:400px;gap:10px";
  const members = [button("One"), button("Two"), button("Three")];
  for (const member of members) member.setAttribute("data-axiomatic-atom", "");
  root.append(...members);
  stage.append(root);
  const registration = registerAuthoredComposition(root);
  return {
    root,
    members,
    refresh: registration.refresh,
    dispose() {
      registration.dispose();
      root.remove();
    },
  };
}
async function continuation(
  destination: "returning" | "inline" | "row",
  redirect: boolean,
): Promise<void> {
  const eligible = button("Eligible");
  const returning = group("Returning", [
    button("Disabled", true),
    ...(destination === "returning" ? [eligible] : []),
  ]);
  const primary = button("Open", destination === "row");
  const f = await fixture([returning, primary], [false, true], 180);
  try {
    check(
      "continuation starts with only returning group behind More",
      returning.parentNode === f.panel && primary.parentNode === f.row,
    );
    const target =
      destination === "returning"
        ? eligible
        : destination === "inline"
          ? primary
          : f.row;
    if (redirect)
      target.addEventListener("focus", () => f.after.focus(), { once: true });
    f.trigger.focus();
    await settle();
    f.row.style.inlineSize = "600px";
    await settle();
    check(
      `${destination}: continuation${redirect ? " respects application redirect" : ""}`,
      document.activeElement === (redirect ? f.after : target),
    );
    check(
      `${destination}: trigger disappears`,
      !f.row.hasAttribute("data-axiomatic-more-disclosing"),
    );
    if (destination === "row") {
      check(
        "row fallback has temporary tabindex only while focused",
        f.row.getAttribute("tabindex") === (redirect ? null : "-1"),
      );
      f.after.focus();
      check(
        "row fallback removes its temporary tabindex on blur",
        !f.row.hasAttribute("tabindex"),
      );
    }
  } finally {
    f.dispose();
  }
}
async function nested(): Promise<void> {
  const follow = button("Follow"),
    alert = button("Alert"),
    sibling = button("Other runs");
  const inner = group("Notifications", [follow, alert]);
  const outer = group("Investigation", [inner, sibling], "stack");
  const f = await fixture([outer, button("Open")], [false, true]);
  try {
    const closed = outer.getBoundingClientRect();
    f.panel.showPopover();
    await settle();
    const open = outer.getBoundingClientRect();
    follow.focus();
    f.row.style.inlineSize = "700px";
    await settle();
    alert.focus();
    await settle();
    sibling.focus();
    await settle();
    check(
      "focus within inner group and outer sibling retains outer member",
      outer.parentNode === f.panel && document.activeElement === sibling,
    );
    f.after.focus();
    await settle();
    const inline = outer.getBoundingClientRect();
    check(
      "leaving outer group returns it at the current width",
      outer.parentNode === f.row && !f.panel.matches(":popover-open"),
    );
    check(
      "fixed group keeps both dimensions on all three surfaces",
      [closed, open].every(
        (box) => box.width === inline.width && box.height === inline.height,
      ),
    );
    check(
      "grouping and identity survive",
      follow.parentNode === inner &&
        inner.parentNode === outer &&
        sibling.parentNode === outer,
    );
  } finally {
    f.dispose();
  }
}
async function callback(): Promise<void> {
  const first = authored(),
    later = authored();
  const returning = button("Returning");
  const f = await fixture([returning, button("Open")], [false, true]);
  try {
    let immediate: string | null = null;
    returning.addEventListener(
      "focus",
      () => {
        first.members[2]!.remove();
        first.refresh();
        immediate = first.root.getAttribute("data-axiomatic-arrangement");
        f.controller.mark([true, false]);
      },
      { once: true },
    );
    f.trigger.focus();
    await settle();
    first.root.style.inlineSize = later.root.style.inlineSize = "250px";
    f.row.style.inlineSize = "600px";
    await settle();
    check("native focus callback refreshes synchronously", immediate === "row");
    check(
      "independent Switcher also finishes",
      later.root.getAttribute("data-axiomatic-arrangement") === "column",
    );
  } finally {
    f.dispose();
    first.dispose();
    later.dispose();
  }
}
let onConnect: (() => void) | undefined;
class ConnectionReaction extends HTMLElement {
  connectedCallback(): void {
    onConnect?.();
  }
}
customElements.define("more-check-reaction", ConnectionReaction);
async function disposal(): Promise<void> {
  const alert = button("Alert"),
    follow = button("Follow");
  const earlier = group("Alert group", [alert]),
    returning = group("Follow group", [follow]);
  const reaction = document.createElement("more-check-reaction");
  reaction.style.display = "none";
  returning.append(reaction);
  const f = await fixture(
    [earlier, returning, button("Open")],
    [false, false, true],
  );
  try {
    f.panel.showPopover();
    follow.focus();
    await settle();
    onConnect = () => {
      if (returning.parentNode !== f.row) return;
      onConnect = undefined;
      alert.focus();
    };
    f.controller.dispose();
    check(
      "disposal preserves application's latest focus choice",
      document.activeElement === alert && earlier.parentNode === f.row,
    );
  } finally {
    onConnect = undefined;
    f.dispose();
  }
}
async function replaceGroup(hidden: boolean): Promise<void> {
  const member = group("Replaceable", [button("Before replacement")]);
  const other = button("Other"),
    primary = button("Primary");
  const f = await fixture([member, other, primary], [false, false, true], 210);
  let moved = false;
  const changes = new MutationObserver((records) => {
    if (
      records.some((record) =>
        [...record.addedNodes, ...record.removedNodes].includes(member),
      )
    )
      moved = true;
  });
  try {
    f.panel.showPopover();
    f.trigger.focus();
    await settle();
    check(
      "replacement starts with group and Other behind More and Primary inline",
      member.parentNode === f.panel &&
        other.parentNode === f.panel &&
        primary.parentNode === f.row,
    );
    check(
      "replacement starts with focused trigger and open More",
      document.activeElement === f.trigger && f.panel.matches(":popover-open"),
    );
    changes.observe(f.row, { childList: true });
    changes.observe(f.panel, { childList: true });
    member.replaceChildren();
    if (hidden) member.style.display = "none";
    await settle();
    if (hidden) {
      check(
        "emptying and hiding a group never moves the hidden member",
        !moved && member.parentNode === f.panel,
      );
      check(
        "hidden replacement completes the ordinary focus continuation",
        document.activeElement === other && !f.panel.matches(":popover-open"),
      );
    } else {
      check(
        "whole-child replacement preserves trigger focus and open More",
        document.activeElement === f.trigger &&
          f.panel.matches(":popover-open"),
      );
      check(
        "empty group still contributes its gap",
        member.parentNode === f.row &&
          other.parentNode === f.panel &&
          primary.parentNode === f.row,
      );
      moved = false;
      member.replaceChildren();
      await settle();
      check(
        "replacing an already empty group preserves its surface and focus",
        !moved &&
          member.parentNode === f.row &&
          document.activeElement === f.trigger &&
          f.panel.matches(":popover-open"),
      );
    }
  } finally {
    changes.disconnect();
    f.dispose();
  }
}
async function replaceAndMark(): Promise<void> {
  const member = group("Replaceable", [button("Before replacement")]);
  const other = button("Other"),
    primary = button("Primary");
  const f = await fixture([member, other, primary], [false, false, true], 210);
  try {
    f.panel.showPopover();
    f.trigger.focus();
    await settle();
    check(
      "immediate mark starts with group and Other behind focused More",
      member.parentNode === f.panel &&
        other.parentNode === f.panel &&
        primary.parentNode === f.row &&
        document.activeElement === f.trigger &&
        f.panel.matches(":popover-open"),
    );
    member.replaceChildren();
    f.controller.mark([false, true, false]);
    check(
      "mark after whole-child replacement uses held sizes synchronously",
      member.parentNode === f.panel &&
        other.parentNode === f.row &&
        primary.parentNode === f.panel &&
        document.activeElement === f.trigger &&
        f.panel.matches(":popover-open"),
    );
    await settle();
    check(
      "fresh size reports admit the empty group without changing focus",
      member.parentNode === f.row &&
        other.parentNode === f.row &&
        primary.parentNode === f.panel &&
        document.activeElement === f.trigger &&
        f.panel.matches(":popover-open"),
    );
  } finally {
    f.dispose();
  }
}
/** The task after a press ends, in which the row decides. */
const afterPress = (): Promise<void> =>
  new Promise((resolve) => setTimeout(resolve, 0));
/**
 * A pointer press on a member, held. The events are made here, not by a
 * person: they show what the row does with a press, not how a browser
 * turns one into a click.
 */
function press(on: HTMLElement, pointerId: number): () => void {
  const pointer = (type: string): void => {
    on.dispatchEvent(
      new PointerEvent(type, { bubbles: true, pointerId, button: 0 }),
    );
  };
  pointer("pointerdown");
  return () => pointer("pointerup");
}
async function whenDecided(): Promise<void> {
  const returning = button("Returning"),
    primary = button("Open");
  const surfaces = (f: Fixture): string =>
    [returning, primary]
      .map((member) => (member.parentNode === f.row ? "row" : "panel"))
      .join(" ");
  let early = 0,
    atInstall = -1;
  const f = await fixture([returning, primary], [false, true], 180, (more) => {
    more.whenDecided(() => early++);
    atInstall = early;
  });
  let moved = false;
  const changes = new MutationObserver(() => (moved = true));
  try {
    check(
      "a row with nothing reported is not decided, and its first decision continues once",
      atInstall === 0 && early === 1 && surfaces(f) === "panel row",
      { atInstall, early, surfaces: surfaces(f) },
    );
    changes.observe(f.row, { childList: true });
    changes.observe(f.panel, { childList: true });
    let now = 0;
    f.controller.whenDecided(() => now++);
    f.controller.mark([false, true]);
    f.controller.whenDecided(() => now++);
    await settle();
    check(
      "a decided row continues at once, and so does a decision that moves nothing",
      now === 2 && !moved && early === 1,
      { now, moved, early },
    );

    // A press pauses a decided row, with nothing else asked of it.
    let paused = 0;
    const only = press(primary, 40);
    f.controller.whenDecided(() => paused++);
    const during = paused;
    only();
    await afterPress();
    await settle();
    check(
      "a press on a decided row holds a continuation until it completes",
      during === 0 && paused === 1,
      { during, paused },
    );

    const release = press(primary, 41);
    f.controller.mark([true, false]);
    const seen: string[] = [];
    f.controller.whenDecided(() => seen.push(surfaces(f)));
    const held = `${seen.length} ${surfaces(f)}`;
    release();
    const released = seen.length;
    await afterPress();
    await settle();
    check(
      "a held press leaves the row undecided, and the decision after it continues once",
      held === "0 panel row" && released === 0 && seen.join() === "row panel",
      { held, released, seen },
    );

    // Latest intent: an aborted wait is dropped, and the next is kept.
    const dropped = new AbortController();
    let aborted = 0,
      kept = 0;
    const again = press(returning, 42);
    f.controller.mark([false, true]);
    f.controller.whenDecided(() => aborted++, dropped.signal);
    f.controller.whenDecided(() => kept++);
    dropped.abort();
    again();
    await afterPress();
    await settle();
    check(
      "an aborted wait is never continued; one beside it is",
      aborted === 0 && kept === 1 && surfaces(f) === "panel row",
      { aborted, kept, surfaces: surfaces(f) },
    );

    // Focus is an input the row reads at its next decision.
    let focused: Element | null = null;
    f.controller.whenDecided(() => primary.focus());
    const before = document.activeElement;
    f.controller.whenDecided(() => (focused = document.activeElement));
    const unread = focused;
    await settle();
    check(
      "a continuation that moves focus leaves the next for the decision that reads it",
      before === primary && unread === null && focused === primary,
      { unread: unread === null, focused: focused === primary },
    );

    let disposedCalls = 0;
    const last = press(primary, 43);
    f.controller.mark([true, false]);
    f.controller.whenDecided(() => disposedCalls++);
    f.controller.dispose();
    last();
    await afterPress();
    await settle();
    f.controller.whenDecided(() => disposedCalls++);
    check(
      "a disposed row continues nothing, then or later",
      disposedCalls === 0 && surfaces(f) === "row row",
      { disposedCalls, surfaces: surfaces(f) },
    );
  } finally {
    changes.disconnect();
    f.dispose();
  }
}
async function decidedReentry(): Promise<void> {
  const first = authored();
  const returning = button("Returning"),
    primary = button("Open");
  let immediate: string | null = null;
  const order: string[] = [];
  // The row's first decision is made before `fixture` returns the row.
  const where = (): string =>
    [returning, primary]
      .map((member) => member.parentElement?.className)
      .join(" ");
  // Both wait for the row's first decision, which the browser's own
  // delivery makes.
  const f = await fixture([returning, primary], [false, true], 180, (more) => {
    more.whenDecided(() => {
      order.push(`first ${where()}`);
      first.members[2]!.remove();
      first.refresh();
      immediate = first.root.getAttribute("data-axiomatic-arrangement");
      more.mark([true, false]);
    });
    more.whenDecided(() => order.push(`second ${where()}`));
  });
  try {
    await settle();
    check(
      "a continuation can refresh a composition and mark its row during the browser's delivery",
      immediate === "row" && where() === "row panel",
      { immediate, where: where() },
    );
    check(
      "the next continuation is told of the newer decision, once",
      order.join() === "first panel row,second row panel",
      order,
    );
  } finally {
    f.dispose();
    first.dispose();
  }
}
async function parkingSurface() {
  const host = document.createElement("section");
  const before = button("Before"),
    after = button("After");
  const row = document.createElement("nav");
  row.className = "row";
  row.style.inlineSize = "160px";
  const a = button("Alpha"),
    b = button("Bravo"),
    c = button("Charlie"),
    d = button("Delta");
  const members = [a, b, c, d];
  const trigger = button("More");
  trigger.className = "trigger";
  const parking = document.createElement("div");
  const slot = document.createElement("span"),
    gapMeasure = document.createElement("span");
  gapMeasure.append(
    document.createElement("span"),
    document.createElement("span"),
  );
  row.append(...members, trigger, parking, slot, gapMeasure);

  // Separate host-owned chooser popover outside the row, opened by More's trigger.
  const chooser = document.createElement("div");
  chooser.id = `chooser-${++sequence}`;
  chooser.className = "panel";
  chooser.setAttribute("popover", "auto");
  const chooserButton = button("Pick Delta");
  chooser.append(chooserButton);
  trigger.setAttribute("popovertarget", chooser.id);

  host.append(before, row, chooser, after);
  stage.append(host);
  const controller = installMore(
    { row, trigger, parking, slot, gapMeasure, members },
    [true, false, false, false],
  );
  try {
    await settle();
    check(
      "parking surface carries data-axiomatic-more=parking, inert, and aria-hidden",
      parking.getAttribute("data-axiomatic-more") === "parking" &&
        parking.hasAttribute("inert") &&
        parking.getAttribute("aria-hidden") === "true",
      {
        part: parking.getAttribute("data-axiomatic-more"),
        inert: parking.hasAttribute("inert"),
        hidden: parking.getAttribute("aria-hidden"),
      },
    );
    check(
      "parking overflows members cleanly without adding horizontal scroll to the row",
      d.parentNode === parking &&
        row.hasAttribute("data-axiomatic-more-disclosing") &&
        row.scrollWidth <= row.clientWidth + 1,
      {
        dParent: d.parentNode === parking ? "parking" : "row",
        scrollWidth: row.scrollWidth,
        clientWidth: row.clientWidth,
      },
    );

    // Parked member is inert and cannot receive focus.
    before.focus();
    d.focus();
    check(
      "parked member inside inert parking declines focus",
      document.activeElement === before,
      document.activeElement?.textContent,
    );

    // Size changes inside inert parking are still observed by ResizeObserver.
    const beforeWidth = d.getBoundingClientRect().width;
    d.style.inlineSize = "180px";
    await settle();
    const afterWidth = d.getBoundingClientRect().width;
    let decidedAfterMark = false;
    controller.mark([false, false, false, true]);
    controller.whenDecided(() => {
      decidedAfterMark = true;
    });
    await settle();
    check(
      "ResizeObserver still tracks width changes of members inside inert parking",
      afterWidth > beforeWidth + 40 &&
        decidedAfterMark &&
        d.parentNode === parking,
      {
        beforeWidth,
        afterWidth,
        decidedAfterMark,
        dParent: d.parentNode === parking ? "parking" : "row",
      },
    );

    // Shrinking the marked member promotes it automatically back into the row.
    d.style.inlineSize = "80px";
    await settle();
    check(
      "shrinking a marked parked member promotes it into the row",
      d.parentNode === row,
      d.parentNode === row ? "row" : "parking",
    );

    // Widening removes More's trigger while keeping the host's external chooser open.
    chooser.showPopover();
    row.style.inlineSize = "600px";
    await settle();
    check(
      "widening returns all parked members without dismissing an external host chooser",
      members.every((m) => m.parentNode === row) &&
        !row.hasAttribute("data-axiomatic-more-disclosing") &&
        chooser.matches(":popover-open"),
      {
        allInRow: members.every((m) => m.parentNode === row),
        disclosing: row.hasAttribute("data-axiomatic-more-disclosing"),
        chooserOpen: chooser.matches(":popover-open"),
      },
    );
    chooser.hidePopover();

    // Narrow, then dispose: restores members and removes inert/aria-hidden added by More.
    row.style.inlineSize = "160px";
    await settle();
    controller.dispose();
    check(
      "disposing a parking More row returns members and restores authored attributes",
      members.every((m) => m.parentNode === row) &&
        !parking.hasAttribute("data-axiomatic-more") &&
        !parking.hasAttribute("inert") &&
        !parking.hasAttribute("aria-hidden"),
      {
        allInRow: members.every((m) => m.parentNode === row),
        part: parking.getAttribute("data-axiomatic-more"),
        inert: parking.hasAttribute("inert"),
        hidden: parking.getAttribute("aria-hidden"),
      },
    );
  } finally {
    controller.dispose();
    host.remove();
  }
}

/** A More row inside an authored `container` atom coexists with an enclosing
 *  `Switcher > Stack` without claim conflicts or ResizeObserver loops. */
async function containerHostedMore(): Promise<void> {
  const host = document.createElement("div");
  host.style.inlineSize = "760px";
  const outer = document.createElement("div");
  outer.setAttribute("data-axiomatic", "Switcher");
  outer.setAttribute("data-axiomatic-allocation", "equal");
  const card = document.createElement("div");
  card.setAttribute("data-axiomatic", "Stack");
  card.style.padding = "8px 12px";
  card.style.border = "1px solid";
  const cardBody = document.createElement("div");
  cardBody.setAttribute("data-axiomatic-atom", "container");
  card.style.setProperty("--axiomatic-measure", "12ch");
  const sibling = button("Continue");
  sibling.setAttribute("data-axiomatic-atom", "");

  const row = document.createElement("nav");
  row.className = "row";
  row.style.inlineSize = "100%";
  const trigger = button("More");
  trigger.className = "trigger";
  const panel = document.createElement("div");
  panel.id = `panel-${++sequence}`;
  panel.className = "panel";
  panel.setAttribute("popover", "auto");
  trigger.setAttribute("popovertarget", panel.id);
  const members = [button("Source"), button("Definitions"), button("Examples")];
  const rowSlot = document.createElement("span");
  const gap = document.createElement("span");
  gap.append(document.createElement("span"), document.createElement("span"));
  row.append(...members, trigger, panel, rowSlot, gap);

  cardBody.append(row);
  card.append(cardBody);
  outer.append(card, sibling);
  host.append(outer);
  stage.append(host);

  const composition = registerAuthoredComposition(outer);
  const controller = installMore(
    {
      row,
      trigger,
      panel,
      members,
      slot: rowSlot,
      gapMeasure: gap,
    },
    [true, false, false],
  );
  try {
    await settle();
    check(
      "container-hosted More settles with enclosing equal Switcher in row mode",
      outer.getAttribute("data-axiomatic-arrangement") === "row" &&
        members.every((m) => m.parentNode === row),
      { arrangement: outer.getAttribute("data-axiomatic-arrangement") },
    );

    host.style.inlineSize = "220px";
    await settle();
    check(
      "container-hosted More adapts cleanly when outer Switcher stacks to column",
      outer.getAttribute("data-axiomatic-arrangement") === "column" &&
        members[0]!.parentNode === row &&
        members[2]!.parentNode === panel &&
        row.hasAttribute("data-axiomatic-more-disclosing"),
      {
        arrangement: outer.getAttribute("data-axiomatic-arrangement"),
        inPanel: members.filter((m) => m.parentNode === panel).length,
      },
    );

    host.style.inlineSize = "760px";
    await settle();
    check(
      "container-hosted More returns members when outer width recovers",
      outer.getAttribute("data-axiomatic-arrangement") === "row" &&
        members.every((m) => m.parentNode === row),
      { arrangement: outer.getAttribute("data-axiomatic-arrangement") },
    );
  } finally {
    controller.dispose();
    composition.dispose();
    host.remove();
  }
}

/** Omitting `slot` and `gapMeasure` auto-creates inert measurement boxes for
 *  both panel and parking rows and removes them on disposal. */
async function autoMeasurementBoxes(): Promise<void> {
  const host = document.createElement("div");
  host.style.inlineSize = "190px";
  stage.append(host);

  for (const kind of ["panel", "parking"] as const) {
    const row = document.createElement("nav");
    row.className = "row";
    const trigger = button("More");
    trigger.className = "trigger";
    const surface = document.createElement("div");
    if (kind === "panel") {
      surface.id = `panel-${++sequence}`;
      surface.className = "panel";
      surface.setAttribute("popover", "auto");
      trigger.setAttribute("popovertarget", surface.id);
    }
    const members = [
      button("Open session"),
      button("Follow"),
      button("Other runs"),
    ];
    row.append(...members, trigger, surface);
    host.append(row);

    const controller = installMore(
      kind === "panel"
        ? { row, trigger, panel: surface, members }
        : { row, trigger, parking: surface, members },
      [true, false, false],
    );
    try {
      await settle();
      const autoSlot = row.querySelector<HTMLElement>(
        '[data-axiomatic-more="slot"]',
      );
      const autoGap = row.querySelector<HTMLElement>(
        '[data-axiomatic-more="gap"]',
      );
      check(
        `auto-created slot and gapMeasure settle overflow cleanly (${kind})`,
        Boolean(autoSlot?.hasAttribute("inert")) &&
          autoSlot?.getAttribute("aria-hidden") === "true" &&
          Boolean(autoGap?.hasAttribute("inert")) &&
          autoGap?.getAttribute("aria-hidden") === "true" &&
          row.hasAttribute("data-axiomatic-more-disclosing") &&
          members[0]!.parentNode === row &&
          members[2]!.parentNode === surface,
        {
          slotInert: autoSlot?.hasAttribute("inert"),
          gapInert: autoGap?.hasAttribute("inert"),
          inSurface: members.filter((m) => m.parentNode === surface).length,
        },
      );
      host.style.inlineSize = "600px";
      await settle();
      check(
        `auto-created boxes return members when widened (${kind})`,
        !row.hasAttribute("data-axiomatic-more-disclosing") &&
          members.every((m) => m.parentNode === row),
        { inRow: members.filter((m) => m.parentNode === row).length },
      );
    } finally {
      controller.dispose();
      check(
        `disposing auto-created boxes removes them from DOM (${kind})`,
        row.querySelector('[data-axiomatic-more="slot"]') === null &&
          row.querySelector('[data-axiomatic-more="gap"]') === null &&
          row.children.length === members.length + 2,
        { childCount: row.children.length },
      );
      row.remove();
      host.style.inlineSize = "190px";
    }
  }
  host.remove();
}

/** Nested `Switcher > Switcher > Stack > container > More` in BOTH registration
 *  orders settles cleanly across width transitions with zero observer loops. */
async function nestedSwitcherContainerMore(): Promise<void> {
  for (const outerFirst of [true, false]) {
    const host = document.createElement("div");
    host.style.inlineSize = "900px";
    const outer = document.createElement("div");
    outer.setAttribute("data-axiomatic", "Switcher");
    outer.setAttribute("data-axiomatic-allocation", "grow");
    const inner = document.createElement("div");
    inner.setAttribute("data-axiomatic", "Switcher");
    inner.setAttribute("data-axiomatic-allocation", "grow");
    const card = document.createElement("div");
    card.setAttribute("data-axiomatic", "Stack");
    card.style.padding = "6px 10px";
    card.style.setProperty("--axiomatic-measure", "18ch");
    const cardBody = document.createElement("div");
    cardBody.setAttribute("data-axiomatic-atom", "container");
    const innerSibling = button("Inspect");
    innerSibling.setAttribute("data-axiomatic-atom", "");
    let outerSibling: HTMLElement = button("Continue");
    outerSibling.setAttribute("data-axiomatic-atom", "");
    for (let i = 0; i < 4; i++) {
      const stack = document.createElement("div");
      stack.setAttribute("data-axiomatic", "Stack");
      stack.append(outerSibling);
      outerSibling = stack;
    }

    const row = document.createElement("nav");
    row.className = "row";
    row.style.inlineSize = "100%";
    const trigger = button("More");
    trigger.className = "trigger";
    const panel = document.createElement("div");
    panel.id = `panel-${++sequence}`;
    panel.className = "panel";
    panel.setAttribute("popover", "auto");
    trigger.setAttribute("popovertarget", panel.id);
    const members = [
      button("Source"),
      button("Definitions"),
      button("Examples"),
    ];
    row.append(...members, trigger, panel);

    cardBody.append(row);
    card.append(cardBody);
    inner.append(card, innerSibling);
    outer.append(inner, outerSibling);
    host.append(outer);
    stage.append(host);

    const composition = outerFirst
      ? registerAuthoredComposition(outer)
      : undefined;
    const controller = installMore({ row, trigger, panel, members }, [
      true,
      false,
      false,
    ]);
    const activeComposition = composition ?? registerAuthoredComposition(outer);
    try {
      await settle();
      check(
        `nested Switcher > Switcher > container > More settles wide [outerFirst=${outerFirst}]`,
        outer.getAttribute("data-axiomatic-arrangement") === "row" &&
          inner.getAttribute("data-axiomatic-arrangement") === "row" &&
          members.every((m) => m.parentNode === row) &&
          row.querySelector('[data-axiomatic-more="slot"]')?.children.length ===
            1,
        {
          outer: outer.getAttribute("data-axiomatic-arrangement"),
          inner: inner.getAttribute("data-axiomatic-arrangement"),
          inRow: members.filter((m) => m.parentNode === row).length,
          slotPaddingChildren: row.querySelector('[data-axiomatic-more="slot"]')
            ?.children.length,
        },
      );

      host.style.inlineSize = "380px";
      await settle();
      check(
        `nested composition stacks outer Switcher at medium width [outerFirst=${outerFirst}]`,
        outer.getAttribute("data-axiomatic-arrangement") === "column",
        {
          outer: outer.getAttribute("data-axiomatic-arrangement"),
          inner: inner.getAttribute("data-axiomatic-arrangement"),
        },
      );

      host.style.inlineSize = "210px";
      await settle();
      check(
        `nested More discloses overflow at narrow width [outerFirst=${outerFirst}]`,
        outer.getAttribute("data-axiomatic-arrangement") === "column" &&
          inner.getAttribute("data-axiomatic-arrangement") === "column" &&
          row.hasAttribute("data-axiomatic-more-disclosing") &&
          members[0]!.parentNode === row &&
          members[2]!.parentNode === panel,
        {
          outer: outer.getAttribute("data-axiomatic-arrangement"),
          inner: inner.getAttribute("data-axiomatic-arrangement"),
          inPanel: members.filter((m) => m.parentNode === panel).length,
        },
      );

      host.style.inlineSize = "900px";
      await settle();
      check(
        `nested Switcher + More recover at wide width [outerFirst=${outerFirst}]`,
        outer.getAttribute("data-axiomatic-arrangement") === "row" &&
          members.every((m) => m.parentNode === row),
        {
          outer: outer.getAttribute("data-axiomatic-arrangement"),
          inRow: members.filter((m) => m.parentNode === row).length,
        },
      );
    } finally {
      controller.dispose();
      activeComposition.dispose();
      host.remove();
    }
  }
}

async function run(): Promise<Result> {
  const result: Result = { checks: [], errors: [], geometryReads: [] };
  active = result;
  runButton.disabled = true;
  try {
    for (const destination of ["returning", "inline", "row"] as const) {
      await continuation(destination, false);
      await continuation(destination, true);
    }
    await nested();
    await callback();
    await disposal();
    await replaceGroup(false);
    await replaceGroup(true);
    await replaceAndMark();
    await whenDecided();
    await decidedReentry();
    await parkingSurface();
    await containerHostedMore();
    await autoMeasurementBoxes();
    await nestedSwitcherContainerMore();
    await settle();
    check(
      "one shared ResizeObserver",
      observers.length === 1,
      observers.length,
    );
    const remaining = observers.reduce(
      (total, observer) => total + observer.targets.size,
      0,
    );
    check("all observed targets released", remaining === 0, remaining);
    check("no native errors", result.errors.length === 0, result.errors);
    check(
      "no geometry reads during observation",
      result.geometryReads.length === 0,
      result.geometryReads,
    );
  } finally {
    active = undefined;
    runButton.disabled = false;
    output.textContent = JSON.stringify(result, null, 2);
  }
  return result;
}
runButton.addEventListener("click", () => {
  void run();
});
declare global {
  interface Window {
    moreChecks: { run: typeof run };
  }
}
window.moreChecks = { run };
