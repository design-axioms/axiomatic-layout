/**
 * Shell: unified 1 / 2 / 2-outline / 3-region page shell.
 *
 * The exact same `<aside popover="auto">` primary/secondary region nodes
 * transition between sticky docked grid tracks and anchored top-layer popovers
 * based purely on `Shell`'s zero-height `slot` inline width and resolved
 * `--axm-prose-min`, `--axm-nav-rail`, `--axm-outline-rail`, and
 * `--axm-shell-gap` probes (`shell.css`), with zero DOM cloning, zero
 * reparenting, and zero `@media` breakpoints.
 *
 * @internal Integrated into the package via `authored-elements.ts` and
 * `index.ts`.
 */
import type {
  ShellChangeDetail,
  ShellRegionLayout,
  ShellRegionState,
} from "../index.ts";
import {
  claim,
  conflict,
  release as releaseClaim,
  type Claimant,
  type Reliance,
} from "./claims.ts";
import {
  domDepth,
  subscribeContainerAncestors,
  updateContainerFloor,
} from "./container-depth.ts";
import {
  fitTolerance,
  switcherCoordinator,
  type Decision,
  type SwitcherCoordinator,
} from "./switcher-coordinator.ts";

export const shellKind = "Shell";

const groupAttribute = "data-axm";
const regionAttribute = "data-axm-shell-region";
const regionsAttribute = "data-axm-shell-regions";
const regionStateAttribute = "data-axm-shell-state";
const closeControlAttribute = "data-axm-shell-close";
const collapsedAttribute = "data-axm-shell-collapsed";
const mechanicalAttribute = "data-axm-mechanical";
const shellProbeAttribute = "data-axm-shell-probe";

type RegionRole = "primary" | "main" | "secondary";

interface ShellRegions {
  readonly primary: HTMLElement | undefined;
  readonly main: HTMLElement;
  readonly secondary: HTMLElement | undefined;
  readonly around: readonly Element[];
}

interface TriggerRecord {
  readonly element: HTMLElement;
  region: "primary" | "secondary";
  targetId: string;
  readonly origAriaExpanded: string | null;
  appliedAriaExpanded: string | null | undefined;
  origHidden: boolean;
  shellHid: boolean;
}

export interface ShellRegistration {
  /** @internal */
  readonly owner?: Claimant;
  refresh(): void;
  dispose(): void;
}

const placed: readonly Reliance[] = ["place"];
const containerChildren: readonly Reliance[] = ["children"];
const beneath: readonly Reliance[] = ["within"];

function supportsCommandFor(): boolean {
  return (
    typeof globalThis.HTMLButtonElement === "function" &&
    "commandForElement" in globalThis.HTMLButtonElement.prototype
  );
}

function setAttrIfChanged(el: Element, name: string, value: string): boolean {
  if (el.getAttribute(name) !== value) {
    el.setAttribute(name, value);
    return true;
  }
  return false;
}

function removeAttrIfPresent(el: Element, name: string): boolean {
  if (el.hasAttribute(name)) {
    el.removeAttribute(name);
    return true;
  }
  return false;
}

function restoreAttr(el: Element, name: string, original: string | null): void {
  if (original === null) removeAttrIfPresent(el, name);
  else setAttrIfChanged(el, name, original);
}

function restoreIfOwned(
  el: Element,
  name: string,
  applied: string | null | undefined,
  original: string | null,
): void {
  if (applied === undefined) return;
  if (el.getAttribute(name) === applied) {
    restoreAttr(el, name, original);
  }
}

function isElementHidden(el: Element): boolean {
  return (
    el.hasAttribute("hidden") || (el as Partial<HTMLElement>).hidden === true
  );
}

function setElementHidden(el: HTMLElement, hidden: boolean): void {
  if (hidden) {
    if (!el.hasAttribute("hidden")) el.setAttribute("hidden", "");
    el.hidden = true;
  } else {
    if (el.hasAttribute("hidden")) el.removeAttribute("hidden");
    el.hidden = false;
  }
}

function getActiveElement(rootNode: Node, doc: Document): Element | null {
  if ("activeElement" in rootNode && rootNode.activeElement instanceof Object) {
    return (rootNode as Document | ShadowRoot).activeElement;
  }
  return doc.activeElement ?? null;
}

function isLocallyVisible(el: Element): boolean {
  if (isElementHidden(el)) return false;
  if (typeof globalThis.getComputedStyle === "function") {
    const style = globalThis.getComputedStyle(el);
    if (style.display === "none" || style.visibility === "hidden") {
      return false;
    }
  }
  return true;
}

function isInsideDisabledFieldset(el: Element): boolean {
  let cur = el.parentElement;
  while (cur) {
    if (cur.localName === "fieldset" && cur.hasAttribute("disabled")) {
      let firstLegend: Element | null = null;
      for (const child of Array.from(cur.children ?? [])) {
        if (child.localName === "legend") {
          firstLegend = child;
          break;
        }
      }
      if (!firstLegend || !(el === firstLegend || firstLegend.contains(el))) {
        return true;
      }
    }
    cur = cur.parentElement;
  }
  return false;
}

function isInertElement(el: Element): boolean {
  for (let cur: Element | null = el; cur; cur = cur.parentElement) {
    if (cur.hasAttribute("inert")) return true;
  }
  return false;
}

function isFocusableCandidate(el: HTMLElement): boolean {
  if (!isLocallyVisible(el)) return false;
  if (isInertElement(el)) return false;
  if (
    (el as Partial<HTMLButtonElement>).disabled ||
    el.hasAttribute("disabled")
  )
    return false;
  const tag = el.localName;
  if (tag === "input" && (el as Partial<HTMLInputElement>).type === "hidden") {
    return false;
  }
  if (
    (tag === "button" ||
      tag === "input" ||
      tag === "select" ||
      tag === "textarea") &&
    isInsideDisabledFieldset(el)
  ) {
    return false;
  }
  const tabindexAttr = el.getAttribute("tabindex");
  if (tabindexAttr !== null) {
    const parsed = Number.parseInt(tabindexAttr, 10);
    return Number.isFinite(parsed) && parsed >= 0;
  }
  if (tag === "a") return el.hasAttribute("href");
  return (
    tag === "button" ||
    tag === "input" ||
    tag === "select" ||
    tag === "textarea" ||
    tag === "summary"
  );
}

function walkElements(root: Node, visit: (el: Element) => void): void {
  const start =
    "body" in root && (root as Document).body ? (root as Document).body : root;
  const stack: Element[] = [];
  for (const child of Array.from((start as Element).children ?? [])) {
    stack.push(child);
  }
  while (stack.length > 0) {
    const el = stack.shift()!;
    visit(el);
    const kids = Array.from(el.children ?? []);
    if (kids.length > 0) stack.unshift(...kids);
  }
}

function collectFocusableCandidates(container: HTMLElement): HTMLElement[] {
  const candidates: HTMLElement[] = [];
  const queue: Element[] = Array.from(container.children ?? []);
  while (queue.length > 0) {
    const el = queue.shift() as HTMLElement;
    if (!isLocallyVisible(el) || el.hasAttribute("inert")) continue;
    if (el.hasAttribute(closeControlAttribute)) {
      continue;
    }
    if (isFocusableCandidate(el)) candidates.push(el);
    const kids = Array.from(el.children ?? []);
    if (kids.length > 0) queue.unshift(...kids);
  }
  return candidates;
}

function focusMoved(
  intended: Element,
  before: Element | null,
  rootNode: Node,
  doc: Document,
): boolean {
  const after = getActiveElement(rootNode, doc);
  if (after === intended) return true;
  return after !== null && after !== before && after !== doc.body;
}

function focusFirstVisibleIn(
  container: HTMLElement,
  rootNode: Node,
  doc: Document,
): boolean {
  const before = getActiveElement(rootNode, doc);
  for (const candidate of collectFocusableCandidates(container)) {
    candidate.focus({ preventScroll: true });
    if (focusMoved(candidate, before, rootNode, doc)) return true;
  }
  if (!container.hasAttribute("tabindex")) {
    container.setAttribute("tabindex", "-1");
  }
  container.focus({ preventScroll: true });
  return focusMoved(container, before, rootNode, doc);
}

function closestElement(
  node: Node | null,
  stopAt: Node,
  predicate: (el: Element) => boolean,
): Element | undefined {
  let current: Node | null = node;
  while (current) {
    if (current.nodeType === 1 && predicate(current as Element)) {
      return current as Element;
    }
    if (current === stopAt) break;
    current = current.parentNode;
  }
  return undefined;
}

function isHideInvokerFor(el: Element, targetId: string): boolean {
  if (!targetId) return false;
  const targetsRail =
    el.getAttribute("commandfor") === targetId ||
    el.getAttribute("popovertarget") === targetId;
  if (!targetsRail) return false;
  return (
    el.getAttribute("command") === "hide-popover" ||
    el.getAttribute("popovertargetaction") === "hide"
  );
}
function isOneWayInvoker(el: Element): boolean {
  const cmd = el.getAttribute("command");
  const popAction = el.getAttribute("popovertargetaction");
  return (
    cmd === "hide-popover" ||
    cmd === "show-popover" ||
    popAction === "hide" ||
    popAction === "show"
  );
}

function triggerTargetId(el: Element): string | null {
  return el.getAttribute("commandfor") ?? el.getAttribute("popovertarget");
}

function invokePopoverAction(
  panel: HTMLElement,
  command: string,
  source: HTMLElement,
): void {
  const withToggle = panel as HTMLElement & {
    togglePopover?: (options?: { source?: HTMLElement }) => boolean | void;
    showPopover?: (options?: { source?: HTMLElement }) => void;
    hidePopover?: () => void;
  };
  if (command === "toggle-popover") {
    if (typeof withToggle.togglePopover === "function") {
      withToggle.togglePopover({ source });
    } else if (panel.matches(":popover-open")) {
      withToggle.hidePopover?.();
    } else {
      withToggle.showPopover?.({ source });
    }
  } else if (command === "show-popover") {
    withToggle.showPopover?.({ source });
  } else if (command === "hide-popover") {
    withToggle.hidePopover?.();
  }
}

function conflictUnless(
  owner: Claimant,
  element: Element,
  wanted: readonly Reliance[],
  ignoreOwner?: Claimant,
) {
  const found = conflict(owner, element, wanted);
  return found && found.holder === ignoreOwner ? undefined : found;
}

const validationOwner: Claimant = {
  name: "a Shell",
  remedy: "Refresh or dispose that one first",
};

/** Validates that `root` can be registered as a Shell without mutating DOM. */
export function validateShell(root: HTMLElement, ignoreOwner?: Claimant): void {
  readShell(root, validationOwner, ignoreOwner);
}

function readShell(
  root: HTMLElement,
  owner: Claimant,
  ignoreOwner?: Claimant,
): ShellRegions {
  if (
    root.getAttribute(groupAttribute)?.toLowerCase() !== shellKind.toLowerCase()
  ) {
    throw new Error(
      `A Shell composition starts at ${groupAttribute}="${shellKind}"`,
    );
  }
  const rootConflict = conflictUnless(
    owner,
    root,
    containerChildren,
    ignoreOwner,
  );
  if (rootConflict) {
    throw new Error(
      `This Shell already belongs to ${rootConflict.holder.name}. ${rootConflict.holder.remedy}`,
    );
  }
  const around: Element[] = [];
  for (let each = root.parentElement; each; each = each.parentElement) {
    const found = conflictUnless(owner, each, beneath, ignoreOwner);
    if (found) {
      throw new Error(
        `This Shell is inside an atom that belongs to ${found.holder.name}. ${found.holder.remedy}`,
      );
    }
    around.push(each);
  }

  let primary: HTMLElement | undefined;
  let main: HTMLElement | undefined;
  let secondary: HTMLElement | undefined;

  for (const node of Array.from(root.childNodes)) {
    if (node.nodeType === 3 && /[^ \t\n\r\f]/.test(node.nodeValue ?? "")) {
      throw new Error(
        `A member of an authored Shell is a region (${regionAttribute}), not text of its own: "${(node.nodeValue ?? "").trim().slice(0, 40)}"`,
      );
    }
    if (node.nodeType !== 1) continue;
    const child = node as HTMLElement;
    if (child.hasAttribute(mechanicalAttribute)) continue;

    const region = child.getAttribute(regionAttribute) as RegionRole | null;
    if (region !== "primary" && region !== "main" && region !== "secondary") {
      throw new Error(
        `A direct child of an authored Shell must declare ${regionAttribute}="primary", "main" or "secondary": <${child.tagName.toLowerCase()}>`,
      );
    }
    const found = conflictUnless(owner, child, placed, ignoreOwner);
    if (found) {
      const relation = found.held.includes("within")
        ? "contains"
        : "already belongs to";
      throw new Error(
        `This Shell region ${relation} ${found.holder.name}. ${found.holder.remedy}`,
      );
    }
    if (region === "primary" || region === "secondary") {
      const popoverAttr = child.getAttribute("popover");
      if (popoverAttr === null) {
        throw new Error(
          `A Shell ${region} region must declare popover="auto": <${child.tagName.toLowerCase()}>`,
        );
      }
      if (popoverAttr !== "" && popoverAttr !== "auto") {
        throw new Error(
          `A Shell ${region} region popover must be "auto", not "${popoverAttr}"`,
        );
      }
    }
    if (region === "primary") {
      if (primary) throw new Error("A Shell allows at most one primary region");
      primary = child;
    } else if (region === "main") {
      if (main) throw new Error("A Shell allows at most one main region");
      main = child;
    } else {
      if (secondary)
        throw new Error("A Shell allows at most one secondary region");
      secondary = child;
    }
  }

  if (!main) {
    throw new Error(
      `An authored Shell requires a main region (${regionAttribute}="main")`,
    );
  }
  if (primary?.id && secondary?.id && primary.id === secondary.id) {
    throw new Error(
      `Shell primary and secondary regions must have distinct ids, found duplicate "${primary.id}"`,
    );
  }

  return { primary, main, secondary, around };
}

/**
 * Starts managing a `data-axm="Shell"` composition (`primary` / `main` /
 * `secondary` regions and their native `commandfor` / `popovertarget` triggers).
 */
export function registerShell(
  root: HTMLElement,
  coordinator: SwitcherCoordinator = switcherCoordinator(root.ownerDocument),
): ShellRegistration {
  const owner: Claimant = {
    name: "a Shell",
    remedy: "Refresh or dispose that one first",
  };
  const doc = root.ownerDocument;
  let disposed = false;

  let regions: ShellRegions | undefined;
  let primaryState: ShellRegionState = "disclosed";
  let secondaryState: ShellRegionState = "disclosed";
  let canDockPrimary = false;
  let hasPublishedOnce = false;
  let prevUserCollapsed = false;
  let decisionEpoch = 0;
  let pendingSource: HTMLElement | null = null;
  let lastCommitted:
    | {
        regions: ShellRegionLayout;
        collapsed: boolean;
        primaryState: ShellRegionState;
        secondaryState: ShellRegionState;
      }
    | undefined;

  let slotWidth: number | undefined;
  let proseMin: number | undefined;
  let navWidth: number | undefined;
  let outlineWidth: number | undefined;
  let gapPx: number | undefined;
  let primaryPresenceKey: string | undefined;
  let secondaryPresenceKey: string | undefined;

  let slotHolder: HTMLElement | undefined;
  let slotPadding: HTMLElement | undefined;
  let stopSlot: (() => void) | undefined;
  let slotBelow = 0;

  let metricsHolder: HTMLElement | undefined;
  let primaryPresentProbe: HTMLElement | undefined;
  let secondaryPresentProbe: HTMLElement | undefined;
  const metricStops: (() => void)[] = [];

  const claimedRegions = new Set<HTMLElement>();
  const claimedAncestors = new Set<Element>();
  const regionListeners = new Map<HTMLElement, AbortController>();
  const triggers = new Map<HTMLElement, TriggerRecord>();
  const closeControls = new Set<Element>();

  let currentRootNode: Node | undefined;
  let rootNodeAbort: AbortController | undefined;
  const shellAbort = new AbortController();

  const decision: Decision = coordinator.decide(conclude);
  const ancestors = subscribeContainerAncestors(root, syncSlot);

  function rootNodeOf(): Node {
    return typeof root.getRootNode === "function" ? root.getRootNode() : doc;
  }

  function createMechanical(role: string): HTMLElement {
    const el = doc.createElement("div") as HTMLElement;
    el.setAttribute(mechanicalAttribute, role);
    el.setAttribute("aria-hidden", "true");
    el.setAttribute("inert", "");
    return el;
  }

  function syncSlot(): void {
    if (disposed || !slotHolder) return;
    if (slotHolder.parentNode !== root) root.append(slotHolder);
    const extFloor = ancestors.floor();
    const holderDepth = domDepth(slotHolder);
    const neededBelow =
      extFloor > 0 ? Math.max(1, extFloor - holderDepth + 2) : 1;
    const slotTargetDepth = holderDepth + neededBelow - 1;
    if (slotBelow === neededBelow && stopSlot) {
      updateContainerFloor(root, slotTargetDepth);
      return;
    }
    stopSlot?.();
    stopSlot = undefined;
    slotPadding?.remove();
    slotPadding = undefined;
    let target: Element = slotHolder;
    for (let level = 1; level < neededBelow; level++) {
      const next = doc.createElement("div") as HTMLElement;
      if (level === 1) {
        next.setAttribute("aria-hidden", "true");
        next.setAttribute("inert", "");
        slotPadding = next;
      }
      target.append(next);
      target = next;
    }
    slotBelow = neededBelow;
    stopSlot = coordinator.measure(target, (entry) => {
      const box = entry.contentBoxSize[0];
      const next = box && box.inlineSize > 0 ? box.inlineSize : undefined;
      if (next === slotWidth) return;
      slotWidth = next;
      decision.invalidate();
    });
    updateContainerFloor(root, slotTargetDepth);
  }

  function ensureInfrastructure(): void {
    if (!slotHolder) {
      slotHolder = createMechanical("slot");
      root.append(slotHolder);
    } else if (slotHolder.parentNode !== root) {
      root.append(slotHolder);
    }
    syncSlot();

    if (!metricsHolder) {
      metricsHolder = createMechanical("shell-metrics");
      const addProbe = (
        name: "prose-min" | "nav-rail" | "outline-rail" | "gap",
        onValue: (value: number | undefined) => void,
      ) => {
        const probe = doc.createElement("div") as HTMLElement;
        probe.setAttribute(shellProbeAttribute, name);
        if (name === "gap") {
          probe.append(doc.createElement("div"), doc.createElement("div"));
        }
        metricsHolder!.append(probe);
        metricStops.push(
          coordinator.measure(probe, (entry) => {
            const box = entry.contentBoxSize[0];
            const rendered = box && (box.inlineSize > 0 || box.blockSize > 0);
            onValue(rendered ? box.inlineSize : undefined);
          }),
        );
      };
      addProbe("prose-min", (v) => {
        if (v === proseMin) return;
        proseMin = v;
        decision.invalidate();
      });
      addProbe("nav-rail", (v) => {
        if (v === navWidth) return;
        navWidth = v;
        decision.invalidate();
      });
      addProbe("outline-rail", (v) => {
        if (v === outlineWidth) return;
        outlineWidth = v;
        decision.invalidate();
      });
      addProbe("gap", (v) => {
        if (v === gapPx) return;
        gapPx = v;
        decision.invalidate();
      });
      root.append(metricsHolder);
    } else if (metricsHolder.parentNode !== root) {
      root.append(metricsHolder);
    }

    if (!primaryPresentProbe) {
      primaryPresentProbe = createMechanical("shell-primary-present");
      metricStops.push(
        coordinator.measure(primaryPresentProbe, (entry) => {
          const box = entry.contentBoxSize[0];
          if (!box) return;
          const key = `${box.inlineSize}x${box.blockSize}`;
          if (key === primaryPresenceKey) return;
          primaryPresenceKey = key;
          decision.invalidate();
        }),
      );
      root.append(primaryPresentProbe);
    } else if (
      primaryPresentProbe.parentNode !== root ||
      root.children[root.children.length - 2] !== primaryPresentProbe
    ) {
      root.append(primaryPresentProbe);
    }

    if (!secondaryPresentProbe) {
      secondaryPresentProbe = createMechanical("shell-secondary-present");
      metricStops.push(
        coordinator.measure(secondaryPresentProbe, (entry) => {
          const box = entry.contentBoxSize[0];
          if (!box) return;
          const key = `${box.inlineSize}x${box.blockSize}`;
          if (key === secondaryPresenceKey) return;
          secondaryPresenceKey = key;
          decision.invalidate();
        }),
      );
      root.append(secondaryPresentProbe);
    } else if (
      secondaryPresentProbe.parentNode !== root ||
      root.children[root.children.length - 1] !== secondaryPresentProbe
    ) {
      root.append(secondaryPresentProbe);
    }
  }

  function syncTriggerAria(interrupted: () => boolean = () => disposed): void {
    if (!regions || interrupted()) return;
    const { primary, secondary } = regions;
    const hasPrimary = Boolean(primary && !isElementHidden(primary));
    const hasSecondary = Boolean(secondary && !isElementHidden(secondary));
    for (const record of Array.from(triggers.values())) {
      if (interrupted()) return;
      const open =
        record.region === "primary"
          ? hasPrimary &&
            primary !== undefined &&
            (primaryState === "docked" || primary.matches(":popover-open"))
          : hasSecondary &&
            secondary !== undefined &&
            (secondaryState === "docked" || secondary.matches(":popover-open"));
      const nextVal = String(open);
      record.appliedAriaExpanded = nextVal;
      setAttrIfChanged(record.element, "aria-expanded", nextVal);
      if (interrupted()) return;
    }
  }

  function applyCollapseCommand(cmd: string, source: HTMLElement | null): void {
    const currentlyCollapsed =
      root.hasAttribute(collapsedAttribute) &&
      root.getAttribute(collapsedAttribute) !== "false";
    const nextCollapsed =
      cmd === "hide-popover"
        ? true
        : cmd === "show-popover"
          ? false
          : !currentlyCollapsed;
    pendingSource = source;
    if (nextCollapsed) setAttrIfChanged(root, collapsedAttribute, "");
    else removeAttrIfPresent(root, collapsedAttribute);
    decision.invalidate();
  }

  function bindRegionEvents(next: ShellRegions): void {
    const active = new Set<HTMLElement>();
    if (next.primary) active.add(next.primary);
    if (next.secondary) active.add(next.secondary);

    for (const [el, ctrl] of regionListeners) {
      if (!active.has(el)) {
        ctrl.abort();
        regionListeners.delete(el);
      }
    }

    for (const el of active) {
      if (regionListeners.has(el)) continue;
      const ctrl = new AbortController();
      regionListeners.set(el, ctrl);
      el.addEventListener(
        "toggle",
        () => {
          if (disposed) return;
          syncTriggerAria();
        },
        { signal: ctrl.signal },
      );
      el.addEventListener(
        "beforetoggle",
        (event) => {
          if (disposed) return;
          const nextToggleState = (event as Partial<ToggleEvent>).newState;
          if (nextToggleState !== "open") return;
          const isPrimary = el === regions?.primary;
          const blockOpen = isPrimary
            ? canDockPrimary
            : secondaryState === "docked";
          if (blockOpen) {
            event.preventDefault();
          }
        },
        { signal: ctrl.signal },
      );
      el.addEventListener(
        "command",
        (event) => {
          if (disposed || event.defaultPrevented) return;
          const cmdEvent = event as Event & {
            command?: string;
            source?: Element | null;
          };
          const cmd = cmdEvent.command;
          if (
            cmd !== "toggle-popover" &&
            cmd !== "show-popover" &&
            cmd !== "hide-popover"
          ) {
            return;
          }
          if (el === regions?.primary) {
            if (!canDockPrimary) return;
            event.preventDefault();
            const source =
              cmdEvent.source instanceof Object && "focus" in cmdEvent.source
                ? (cmdEvent.source as HTMLElement)
                : null;
            applyCollapseCommand(cmd, source);
            return;
          }
          if (secondaryState === "docked") {
            event.preventDefault();
          }
        },
        { signal: ctrl.signal },
      );
    }
  }

  function restoreTriggerRecord(record: TriggerRecord): void {
    const { element } = record;
    restoreIfOwned(
      element,
      "aria-expanded",
      record.appliedAriaExpanded,
      record.origAriaExpanded,
    );
    record.appliedAriaExpanded = undefined;
    if (record.shellHid) {
      setElementHidden(element, record.origHidden);
      record.shellHid = false;
    }
  }

  function syncCloseControls(next: ShellRegions): void {
    const matched = new Set<Element>();
    for (const rail of [next.primary, next.secondary]) {
      if (!rail?.id) continue;
      const railId = rail.id;
      walkElements(rail, (el) => {
        if (isHideInvokerFor(el, railId)) {
          matched.add(el);
        }
      });
    }
    for (const prev of closeControls) {
      if (!matched.has(prev)) {
        removeAttrIfPresent(prev, closeControlAttribute);
        closeControls.delete(prev);
      }
    }
    for (const el of matched) {
      setAttrIfChanged(el, closeControlAttribute, "");
      closeControls.add(el);
    }
  }

  function discoverTriggers(next: ShellRegions): void {
    const rootNode = rootNodeOf();
    const primaryId = next.primary?.id || "";
    const secondaryId = next.secondary?.id || "";

    const matched = new Map<HTMLElement, "primary" | "secondary">();
    walkElements(rootNode, (el) => {
      if (isOneWayInvoker(el)) return;
      const tracked = triggers.get(el as HTMLElement);
      const targetId = triggerTargetId(el) ?? tracked?.targetId;
      if (!targetId) return;
      if (primaryId && targetId === primaryId) {
        matched.set(el as HTMLElement, "primary");
      } else if (secondaryId && targetId === secondaryId) {
        matched.set(el as HTMLElement, "secondary");
      }
    });

    for (const [el, record] of triggers) {
      const nextRole = matched.get(el);
      const expectedId = nextRole === "primary" ? primaryId : secondaryId;
      if (!nextRole || record.targetId !== expectedId) {
        restoreTriggerRecord(record);
        triggers.delete(el);
      }
    }

    for (const [el, role] of matched) {
      const targetId = role === "primary" ? primaryId : secondaryId;
      const existing = triggers.get(el);
      if (existing) {
        existing.region = role;
        existing.targetId = targetId;
        if (!existing.shellHid) {
          existing.origHidden = isElementHidden(el);
        }
        continue;
      }
      triggers.set(el, {
        element: el,
        region: role,
        targetId,
        origAriaExpanded: el.getAttribute("aria-expanded"),
        appliedAriaExpanded: undefined,
        origHidden: isElementHidden(el),
        shellHid: false,
      });
    }
  }

  function bindRootNodeListener(): void {
    const rootNode = rootNodeOf();
    if (rootNode === currentRootNode && rootNodeAbort) return;
    rootNodeAbort?.abort();
    currentRootNode = rootNode;
    rootNodeAbort = new AbortController();
    rootNode.addEventListener(
      "click",
      (event) => {
        if (disposed || !regions || event.defaultPrevented) return;
        const target = event.target as Node | null;
        if (!target) return;

        const invoker = closestElement(target, rootNode, (el) => {
          if (triggers.has(el as HTMLElement)) return true;
          return (
            el.localName === "button" &&
            ((el.hasAttribute("command") && el.hasAttribute("commandfor")) ||
              el.hasAttribute("popovertarget"))
          );
        }) as HTMLElement | undefined;
        if (!invoker) return;

        const hasCommandFor =
          invoker.hasAttribute("command") && invoker.hasAttribute("commandfor");
        const hasPopoverTarget = invoker.hasAttribute("popovertarget");
        const record = triggers.get(invoker);
        const targetId =
          invoker.getAttribute("commandfor") ??
          invoker.getAttribute("popovertarget") ??
          record?.targetId ??
          null;
        if (!targetId) return;

        const isPrimary =
          Boolean(regions.primary && regions.primary.id === targetId) ||
          record?.region === "primary";
        const isSecondary =
          Boolean(regions.secondary && regions.secondary.id === targetId) ||
          record?.region === "secondary";
        if (!isPrimary && !isSecondary) return;

        // 1. Legacy popovertarget-only triggers (no commandfor): browsers do not
        //    dispatch CommandEvent, so toggle wide primary collapse here.
        if (hasPopoverTarget && !hasCommandFor) {
          if (isPrimary && canDockPrimary) {
            const popAction =
              invoker.getAttribute("popovertargetaction") ?? "toggle";
            const cmd =
              popAction === "hide"
                ? "hide-popover"
                : popAction === "show"
                  ? "show-popover"
                  : "toggle-popover";
            event.preventDefault();
            applyCollapseCommand(cmd, invoker);
          }
          return;
        }

        // 2. command/commandfor triggers on hosts with native CommandEvent
        //    support: let the region's CommandEvent listener handle activation.
        if (hasCommandFor && supportsCommandFor()) return;

        // 3. Progressive click fallback ONLY when HTMLButtonElement.prototype
        //    lacks commandForElement.
        if (!hasCommandFor) return;
        const cmd = invoker.getAttribute("command");
        if (
          cmd !== "toggle-popover" &&
          cmd !== "show-popover" &&
          cmd !== "hide-popover"
        ) {
          return;
        }
        if (isPrimary && canDockPrimary) {
          event.preventDefault();
          applyCollapseCommand(cmd, invoker);
          return;
        }
        if (hasPopoverTarget) return;
        const panel = isPrimary ? regions.primary : regions.secondary;
        const state = isPrimary ? primaryState : secondaryState;
        if (!panel || state === "docked") return;
        event.preventDefault();
        invokePopoverAction(panel, cmd, invoker);
      },
      { signal: rootNodeAbort.signal },
    );
  }

  function focusElementIfValid(
    el: HTMLElement | undefined | null,
    rootNode: Node,
    excludeContainer?: Element,
  ): boolean {
    if (
      !el ||
      isElementHidden(el) ||
      (el as Partial<HTMLButtonElement>).disabled ||
      el.hasAttribute("disabled") ||
      (excludeContainer && excludeContainer.contains(el))
    ) {
      return false;
    }
    const before = getActiveElement(rootNode, doc);
    el.focus({ preventScroll: true });
    if (!focusMoved(el, before, rootNode, doc)) return false;
    const after = getActiveElement(rootNode, doc);
    return !excludeContainer || !excludeContainer.contains(after);
  }

  function focusExternalTrigger(
    role: "primary" | "secondary",
    rootNode: Node,
    excludeContainer?: Element,
    preferredSource?: HTMLElement | null,
  ): boolean {
    if (focusElementIfValid(preferredSource, rootNode, excludeContainer)) {
      return true;
    }
    for (const record of triggers.values()) {
      if (
        record.region === role &&
        focusElementIfValid(record.element, rootNode, excludeContainer)
      ) {
        return true;
      }
    }
    return false;
  }

  function firstVisibleTrigger(
    role: "primary" | "secondary",
    excludeContainer?: Element,
  ): HTMLElement | undefined {
    for (const record of triggers.values()) {
      if (
        record.region === role &&
        !isElementHidden(record.element) &&
        !(record.element as Partial<HTMLButtonElement>).disabled &&
        !record.element.hasAttribute("disabled") &&
        (!excludeContainer || !excludeContainer.contains(record.element))
      ) {
        return record.element;
      }
    }
    return undefined;
  }

  function syncRegionState(
    rail: HTMLElement | undefined,
    nextState: ShellRegionState,
    prevState: ShellRegionState,
    hasRegion: boolean,
    userCollapsed: boolean,
    collapseInitiated: boolean,
    active: Element | null,
    rootNode: Node,
    trigger: HTMLElement | undefined,
    source: HTMLElement | null,
    interrupted: () => boolean,
  ): void {
    if (!rail || interrupted()) return;
    if (!hasRegion) {
      if (rail.matches(":popover-open")) {
        rail.hidePopover();
        if (interrupted()) return;
      }
      setAttrIfChanged(rail, regionStateAttribute, "disclosed");
      if (active && rail.contains(active) && regions) {
        focusFirstVisibleIn(regions.main, rootNode, doc);
      }
      return;
    }

    const focusedChild =
      active instanceof Object && "focus" in active && rail.contains(active)
        ? (active as HTMLElement)
        : undefined;

    if (
      hasPublishedOnce &&
      nextState === "disclosed" &&
      prevState === "docked" &&
      focusedChild &&
      !rail.matches(":popover-open")
    ) {
      if (userCollapsed) {
        const role = rail === regions?.primary ? "primary" : "secondary";
        if (!focusExternalTrigger(role, rootNode, rail, source) && regions) {
          focusFirstVisibleIn(regions.main, rootNode, doc);
        }
        if (interrupted()) return;
        setAttrIfChanged(rail, regionStateAttribute, nextState);
        return;
      }
      setAttrIfChanged(rail, regionStateAttribute, nextState);
      if (interrupted()) return;
      const withShow = rail as HTMLElement & {
        showPopover?: (options?: { source?: HTMLElement }) => void;
      };
      withShow.showPopover?.(
        trigger && !isElementHidden(trigger) ? { source: trigger } : undefined,
      );
      if (interrupted()) return;
      if (getActiveElement(rootNode, doc) !== focusedChild) {
        focusedChild.focus({ preventScroll: true });
      }
      return;
    }

    if (
      nextState === "disclosed" &&
      collapseInitiated &&
      focusedChild &&
      rail.matches(":popover-open")
    ) {
      const role = rail === regions?.primary ? "primary" : "secondary";
      if (!focusExternalTrigger(role, rootNode, rail, source) && regions) {
        focusFirstVisibleIn(regions.main, rootNode, doc);
      }
      if (interrupted()) return;
      setAttrIfChanged(rail, regionStateAttribute, nextState);
      if (interrupted()) return;
      rail.hidePopover();
      return;
    }

    setAttrIfChanged(rail, regionStateAttribute, nextState);
    if (interrupted()) return;
    if (nextState === "docked" && rail.matches(":popover-open")) {
      rail.hidePopover();
      if (interrupted()) return;
      if (focusedChild && getActiveElement(rootNode, doc) !== focusedChild) {
        const before = getActiveElement(rootNode, doc);
        let handled = false;
        if (
          isLocallyVisible(focusedChild) &&
          !(focusedChild as Partial<HTMLButtonElement>).disabled &&
          !focusedChild.hasAttribute("disabled")
        ) {
          focusedChild.focus({ preventScroll: true });
          if (interrupted()) return;
          handled = focusMoved(focusedChild, before, rootNode, doc);
        }
        if (!handled) {
          focusFirstVisibleIn(rail, rootNode, doc);
        }
      }
    }
  }

  function conclude(): void {
    if (disposed || !regions) return;
    const { primary, main, secondary } = regions;
    const hasPrimary = Boolean(primary && !isElementHidden(primary));
    const hasSecondary = Boolean(secondary && !isElementHidden(secondary));

    if (
      slotWidth === undefined ||
      proseMin === undefined ||
      gapPx === undefined ||
      (hasPrimary && navWidth === undefined) ||
      (hasSecondary && outlineWidth === undefined)
    ) {
      return;
    }

    const collapsedAttr = root.getAttribute(collapsedAttribute);
    const userCollapsed =
      hasPrimary && collapsedAttr !== null && collapsedAttr !== "false";

    const nav = navWidth ?? 0;
    const outline = outlineWidth ?? 0;

    const nextCanDockPrimary =
      hasPrimary && slotWidth + fitTolerance >= nav + proseMin + gapPx;
    const canDockBoth =
      nextCanDockPrimary &&
      hasSecondary &&
      !userCollapsed &&
      slotWidth + fitTolerance >= nav + proseMin + outline + gapPx * 2;
    const dockPrimary = nextCanDockPrimary && !userCollapsed;
    const canDockOutlineOnly =
      hasSecondary &&
      (!hasPrimary || userCollapsed) &&
      slotWidth + fitTolerance >= proseMin + outline + gapPx;

    let nextRegions: ShellRegionLayout = "1";
    let nextPrimaryState: ShellRegionState = "disclosed";
    let nextSecondaryState: ShellRegionState = "disclosed";

    if (canDockBoth) {
      nextRegions = "3";
      nextPrimaryState = "docked";
      nextSecondaryState = "docked";
    } else if (dockPrimary) {
      nextRegions = "2";
      nextPrimaryState = "docked";
    } else if (canDockOutlineOnly) {
      nextRegions = "2-outline";
      nextSecondaryState = "docked";
    }

    const prevPrimaryState = primaryState;
    const prevSecondaryState = secondaryState;
    const collapseInitiated = userCollapsed && !prevUserCollapsed;
    const epoch = ++decisionEpoch;
    const interrupted = () => disposed || epoch !== decisionEpoch;

    coordinator.publish(() => {
      if (interrupted()) return;
      const rootNode = rootNodeOf();
      const active = getActiveElement(rootNode, doc);
      const primaryTrigger = firstVisibleTrigger("primary");
      const secondaryTrigger = firstVisibleTrigger("secondary");
      const source = pendingSource;
      pendingSource = null;

      setAttrIfChanged(root, regionsAttribute, nextRegions);
      if (interrupted()) return;
      primaryState = nextPrimaryState;
      secondaryState = nextSecondaryState;
      canDockPrimary = nextCanDockPrimary;
      prevUserCollapsed = userCollapsed;

      syncRegionState(
        primary,
        nextPrimaryState,
        prevPrimaryState,
        hasPrimary,
        userCollapsed,
        collapseInitiated,
        active,
        rootNode,
        primaryTrigger,
        source,
        interrupted,
      );
      if (interrupted()) return;
      syncRegionState(
        secondary,
        nextSecondaryState,
        prevSecondaryState,
        hasSecondary,
        false,
        false,
        active,
        rootNode,
        secondaryTrigger,
        source,
        interrupted,
      );
      if (interrupted()) return;
      const wasPublished = hasPublishedOnce;
      hasPublishedOnce = true;

      for (const record of Array.from(triggers.values())) {
        if (interrupted()) return;
        if (record.region === "primary") {
          if (!hasPrimary) {
            if (!isElementHidden(record.element)) {
              if (active === record.element) {
                focusFirstVisibleIn(main, rootNode, doc);
                if (interrupted()) return;
              }
              record.shellHid = true;
              setElementHidden(record.element, true);
              if (interrupted()) return;
            }
          } else if (record.shellHid) {
            record.shellHid = false;
            setElementHidden(record.element, record.origHidden);
            if (interrupted()) return;
          }
        } else {
          if (!hasSecondary || nextSecondaryState === "docked") {
            if (!isElementHidden(record.element)) {
              if (active === record.element) {
                if (
                  hasSecondary &&
                  nextSecondaryState === "docked" &&
                  secondary
                ) {
                  focusFirstVisibleIn(secondary, rootNode, doc);
                } else if (
                  !hasPrimary ||
                  !focusExternalTrigger("primary", rootNode)
                ) {
                  focusFirstVisibleIn(main, rootNode, doc);
                }
                if (interrupted()) return;
              }
              record.shellHid = true;
              setElementHidden(record.element, true);
              if (interrupted()) return;
            }
          } else if (record.shellHid) {
            record.shellHid = false;
            setElementHidden(record.element, record.origHidden);
            if (interrupted()) return;
          }
        }
      }

      if (interrupted()) return;
      syncTriggerAria(interrupted);
      if (interrupted()) return;

      const changed =
        !lastCommitted ||
        lastCommitted.regions !== nextRegions ||
        lastCommitted.collapsed !== userCollapsed ||
        lastCommitted.primaryState !== nextPrimaryState ||
        lastCommitted.secondaryState !== nextSecondaryState;
      lastCommitted = {
        regions: nextRegions,
        collapsed: userCollapsed,
        primaryState: nextPrimaryState,
        secondaryState: nextSecondaryState,
      };
      if (
        wasPublished &&
        changed &&
        typeof globalThis.CustomEvent === "function" &&
        typeof root.dispatchEvent === "function"
      ) {
        root.dispatchEvent(
          new CustomEvent<ShellChangeDetail>("axm-shell-change", {
            bubbles: false,
            detail: {
              regions: nextRegions,
              collapsed: userCollapsed,
              primaryState: nextPrimaryState,
              secondaryState: nextSecondaryState,
              source,
            },
          }),
        );
      }
    });
  }

  // Close an open disclosed popover rail when activating a link inside it.
  root.addEventListener(
    "click",
    (event) => {
      if (disposed || !regions) return;
      const target = event.target as Node | null;
      if (!target) return;
      const link = closestElement(
        target,
        root,
        (el) => el.localName === "a" && el.hasAttribute("href"),
      );
      if (!link) return;
      const popover = closestElement(
        link,
        root,
        (el) =>
          (el === regions?.primary || el === regions?.secondary) &&
          el.matches(":popover-open"),
      ) as HTMLElement | undefined;
      popover?.hidePopover();
    },
    { signal: shellAbort.signal },
  );

  function refresh(): void {
    if (disposed) return;
    decisionEpoch++;
    const next = readShell(root, owner);
    regions = next;

    const nextClaimed = new Set<HTMLElement>([next.main]);
    if (next.primary) nextClaimed.add(next.primary);
    if (next.secondary) nextClaimed.add(next.secondary);
    const nextAncestors = new Set<Element>(next.around);

    for (const prev of claimedRegions) {
      if (!nextClaimed.has(prev)) {
        removeAttrIfPresent(prev, regionStateAttribute);
        releaseClaim(owner, prev);
        claimedRegions.delete(prev);
      }
    }
    for (const prev of claimedAncestors) {
      if (!nextAncestors.has(prev)) {
        releaseClaim(owner, prev);
        claimedAncestors.delete(prev);
      }
    }
    claim(owner, root, containerChildren);
    for (const region of nextClaimed) {
      claim(owner, region, placed);
      claimedRegions.add(region);
    }
    for (const ancestor of nextAncestors) {
      claim(owner, ancestor, beneath);
      claimedAncestors.add(ancestor);
    }

    ancestors.resubscribe();
    ensureInfrastructure();
    bindRegionEvents(next);
    syncCloseControls(next);
    discoverTriggers(next);
    bindRootNodeListener();
    decision.invalidate();
  }

  refresh();

  return {
    owner,
    refresh,
    dispose() {
      if (disposed) return;
      disposed = true;
      decisionEpoch++;
      canDockPrimary = false;
      hasPublishedOnce = false;
      pendingSource = null;
      lastCommitted = undefined;
      shellAbort.abort();
      rootNodeAbort?.abort();
      rootNodeAbort = undefined;
      for (const ctrl of regionListeners.values()) ctrl.abort();
      regionListeners.clear();

      decision.stop();
      ancestors.dispose();
      updateContainerFloor(root, 0);
      stopSlot?.();
      stopSlot = undefined;
      for (const stop of metricStops) stop();
      metricStops.length = 0;

      slotHolder?.remove();
      slotHolder = undefined;
      slotPadding = undefined;
      metricsHolder?.remove();
      metricsHolder = undefined;
      primaryPresentProbe?.remove();
      primaryPresentProbe = undefined;
      secondaryPresentProbe?.remove();
      secondaryPresentProbe = undefined;

      for (const record of triggers.values()) restoreTriggerRecord(record);
      triggers.clear();
      for (const el of closeControls) {
        removeAttrIfPresent(el, closeControlAttribute);
      }
      closeControls.clear();

      removeAttrIfPresent(root, regionsAttribute);
      releaseClaim(owner, root);
      for (const region of claimedRegions) {
        removeAttrIfPresent(region, regionStateAttribute);
        releaseClaim(owner, region);
      }
      claimedRegions.clear();
      for (const ancestor of claimedAncestors) {
        releaseClaim(owner, ancestor);
      }
      claimedAncestors.clear();
      regions = undefined;
    },
  };
}
