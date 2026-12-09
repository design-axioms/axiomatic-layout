/**
 * InlineSwitcher: Wadler-Lindig `suffixBeforeBreak` inline group breaking
 * in proportional (`Range.getBoundingClientRect()`) and monospace (`100ch`
 * ruler + UTF-16 column counting) modes (`D1` / `D5`).
 *
 * @internal Exported publicly via `packages/layout/inline.ts` (`installInline`)
 * and integrated into `<axiomatic-layout>` via `authored-elements.ts`.
 */

import type {
  InlineGroupReport,
  InlineMode,
  InlineOptions,
  InlineRegistration,
  InlineReport,
} from "../inline.ts";
import {
  claim,
  conflict,
  release as releaseClaim,
  type Claimant,
  type Reliance,
} from "./claims.ts";
import {
  switcherCoordinator,
  type Decision,
  type SwitcherCoordinator,
} from "./switcher-coordinator.ts";

const inlineAttribute = "data-axm-inline";
const inlineStateAttribute = "data-axm-inline-state";
const inlineActiveAttribute = "data-axm-inline-active";
const indentAttribute = "data-axm-indent";
const measuringAttribute = "data-axm-measuring";
const modeAttribute = "data-axm-inline-mode";
const groupLabelAttribute = "data-axm-group-label";
const indentProperty = "--axm-inline-indent";
const mechanicalAttribute = "data-axm-mechanical";
const uncopiedAttribute = "data-uncopied";

const rulerColumns = 100;
const monospaceAllowance = 1 / 32;
const proportionalFitTolerance = 0.5;
const resizeDeltaThreshold = 0.25;
const defaultIndentStepPx = 20;

const containerChildren: readonly Reliance[] = ["children"];
const beneath: readonly Reliance[] = ["within"];

function setAttrIfChanged(el: Element, name: string, value: string): void {
  if (el.getAttribute(name) !== value) {
    el.setAttribute(name, value);
  }
}

function removeAttrIfPresent(el: Element, name: string): void {
  if (el.hasAttribute(name)) {
    el.removeAttribute(name);
  }
}

function setStyleProperty(
  element: Element,
  name: string,
  value: string | undefined,
): void {
  const style = (element as Partial<HTMLElement>).style;
  if (!style) return;
  if (value !== undefined) {
    if (style.getPropertyValue(name) !== value) {
      style.setProperty(name, value);
    }
  } else if (style.getPropertyValue(name) !== "") {
    style.removeProperty(name);
    if (element.getAttribute("style") === "") {
      element.removeAttribute("style");
    }
  }
}

function parseFiniteNumber(raw: string | null): number | undefined {
  if (raw === null || raw.trim() === "") return undefined;
  const n = Number.parseFloat(raw);
  return Number.isFinite(n) ? n : undefined;
}

function readBoxWidth(el: Element): number {
  const fn = (el as Partial<HTMLElement>).getBoundingClientRect;
  return typeof fn === "function" ? fn.call(el).width : 0;
}

function computeInitialInnerWidth(root: HTMLElement): number {
  const clientW = root.clientWidth ?? 0;
  if (clientW > 0) {
    const view = root.ownerDocument?.defaultView;
    if (typeof view?.getComputedStyle === "function") {
      const cs = view.getComputedStyle(root);
      const padL = Number.parseFloat(cs.paddingLeft) || 0;
      const padR = Number.parseFloat(cs.paddingRight) || 0;
      return Math.max(0, clientW - padL - padR);
    }
    return clientW;
  }
  return readBoxWidth(root);
}

function isIgnoredElement(
  el: Element,
  ignoreElement?: (element: Element) => boolean,
): boolean {
  if (el.hasAttribute(mechanicalAttribute)) return true;
  if (el.hasAttribute("hidden")) return true;
  if (el.getAttribute(inlineAttribute) === "source") return true;
  if (el.hasAttribute(uncopiedAttribute)) return true;
  return ignoreElement ? ignoreElement(el) : false;
}

function isSkippedInBreakFlat(
  el: Element,
  ignoreElement?: (element: Element) => boolean,
): boolean {
  if (el.hasAttribute(mechanicalAttribute)) return true;
  if (el.hasAttribute("hidden")) return true;
  if (el.getAttribute(inlineAttribute) === "source") return true;
  return ignoreElement ? ignoreElement(el) : false;
}

function collectByInlineAttr(root: Element, value: string): HTMLElement[] {
  const result: HTMLElement[] = [];
  const visit = (node: Element): void => {
    for (const child of Array.from(node.children)) {
      if (child.getAttribute(inlineAttribute) === value) {
        result.push(child as HTMLElement);
      }
      visit(child);
    }
  };
  visit(root);
  return result;
}

function containsGroupOrBreak(
  el: Element,
  ignoreElement?: (element: Element) => boolean,
): boolean {
  for (const child of Array.from(el.children)) {
    if (isIgnoredElement(child, ignoreElement)) continue;
    const kind = child.getAttribute(inlineAttribute);
    if (kind === "group" || kind === "break") return true;
    if (containsGroupOrBreak(child, ignoreElement)) return true;
  }
  return false;
}

/* ============================================================================
   Shared SwitcherCoordinator multiplexing (>= 0.25px inlineSize delta filter)
   ============================================================================ */

interface InlineObservation {
  lastInlineSize: number | undefined;
  readonly onResize: (inlineSize: number) => void;
  readonly onInvalidate: () => void;
}

interface MultiplexEntry {
  readonly stop: () => void;
  readonly observations: Set<InlineObservation>;
}

const multiplexedTargets = new WeakMap<
  SwitcherCoordinator,
  Map<Element, MultiplexEntry>
>();

function observeInlineTarget(
  coordinator: SwitcherCoordinator,
  target: Element,
  onResize: (inlineSize: number) => void,
  onInvalidate: () => void,
): () => void {
  let map = multiplexedTargets.get(coordinator);
  if (!map) {
    map = new Map();
    multiplexedTargets.set(coordinator, map);
  }
  let entry = map.get(target);
  if (!entry) {
    const observations = new Set<InlineObservation>();
    const stop = coordinator.measure(target, (roEntry) => {
      const inlineSize =
        roEntry.contentBoxSize?.[0]?.inlineSize ?? roEntry.contentRect.width;
      for (const obs of Array.from(observations)) {
        if (
          obs.lastInlineSize === undefined ||
          Math.abs(inlineSize - obs.lastInlineSize) >= resizeDeltaThreshold
        ) {
          obs.lastInlineSize = inlineSize;
          obs.onResize(inlineSize);
          obs.onInvalidate();
        }
      }
    });
    entry = { stop, observations };
    map.set(target, entry);
  }
  const obs: InlineObservation = {
    lastInlineSize: undefined,
    onResize,
    onInvalidate,
  };
  entry.observations.add(obs);
  return () => {
    const currentMap = multiplexedTargets.get(coordinator);
    const current = currentMap?.get(target);
    if (!current?.observations.delete(obs)) return;
    if (current.observations.size === 0) {
      current.stop();
      currentMap?.delete(target);
    }
  };
}

/* ============================================================================
   Proportional Mode (Range.getBoundingClientRect() + zero-height indent probe)
   ============================================================================ */

interface PropLeafPart {
  readonly kind: "leaf";
  readonly node: Node;
  width: number;
}
interface PropBreakPart {
  readonly kind: "break";
  readonly el: HTMLElement;
  readonly explicitIndent: number | undefined;
  width: number;
}
interface PropGroupPart {
  readonly kind: "group";
  readonly ast: PropGroupAst;
}
type PropPart = PropLeafPart | PropBreakPart | PropGroupPart;

interface PropGroupAst {
  readonly el: HTMLElement;
  readonly isSyntheticRoot: boolean;
  readonly indentDelta: number;
  readonly parts: PropPart[];
  readonly hasIgnored: boolean;
  flatWidth: number;
  suffixBeforeBreak: number;
}

function buildPropParts(
  container: Element,
  parts: PropPart[],
  ignoreElement?: (element: Element) => boolean,
): boolean {
  let hasIgnored = false;
  for (const child of Array.from(container.childNodes)) {
    if (child.nodeType === 1) {
      const elem = child as HTMLElement;
      if (isIgnoredElement(elem, ignoreElement)) {
        if (!elem.hasAttribute(mechanicalAttribute)) hasIgnored = true;
        continue;
      }
      const inlineKind = elem.getAttribute(inlineAttribute);
      if (inlineKind === "group") {
        const childAst = buildPropGroup(elem, ignoreElement);
        if (childAst.hasIgnored) hasIgnored = true;
        parts.push({ kind: "group", ast: childAst });
        continue;
      }
      if (inlineKind === "break") {
        parts.push({
          kind: "break",
          el: elem,
          explicitIndent: parseFiniteNumber(elem.getAttribute(indentAttribute)),
          width: 0,
        });
        continue;
      }
      if (containsGroupOrBreak(elem, ignoreElement)) {
        if (buildPropParts(elem, parts, ignoreElement)) hasIgnored = true;
        continue;
      }
    }
    parts.push({ kind: "leaf", node: child, width: 0 });
  }
  return hasIgnored;
}

function buildPropGroup(
  groupEl: HTMLElement,
  ignoreElement?: (element: Element) => boolean,
  isSyntheticRoot = false,
): PropGroupAst {
  const parts: PropPart[] = [];
  const hasIgnored = buildPropParts(groupEl, parts, ignoreElement);
  const indentDelta = parseFiniteNumber(groupEl.getAttribute(indentAttribute));
  return {
    el: groupEl,
    isSyntheticRoot,
    indentDelta: indentDelta ?? 0,
    parts,
    hasIgnored,
    flatWidth: 0,
    suffixBeforeBreak: 0,
  };
}

function authoredBounds(el: Element): { first: Node; last: Node } | undefined {
  let first: Node | undefined;
  let last: Node | undefined;
  for (const child of Array.from(el.childNodes)) {
    if (
      child.nodeType === 1 &&
      (child as Element).hasAttribute(mechanicalAttribute)
    ) {
      continue;
    }
    if (!first) first = child;
    last = child;
  }
  return first && last ? { first, last } : undefined;
}

function measurePropNodeWidth(node: Node, range: Range | undefined): number {
  if (!range) {
    return node.nodeType === 1 ? readBoxWidth(node as Element) : 0;
  }
  if (node.nodeType === 3) {
    if (!node.nodeValue) return 0;
    range.selectNodeContents(node);
    return range.getBoundingClientRect().width;
  }
  if (node.nodeType === 1) {
    range.selectNode(node);
    return range.getBoundingClientRect().width;
  }
  return 0;
}

function measurePropAstFlat(
  ast: PropGroupAst,
  parentSuffixPx: number,
  range: Range | undefined,
): void {
  const bounds = authoredBounds(ast.el);
  ast.suffixBeforeBreak = parentSuffixPx;

  for (const part of ast.parts) {
    if (part.kind === "leaf") {
      part.width = measurePropNodeWidth(part.node, range);
    } else if (part.kind === "break") {
      part.width = measurePropNodeWidth(part.el, range);
    }
  }

  if (!ast.hasIgnored) {
    if (!bounds) {
      ast.flatWidth = 0;
    } else if (range) {
      range.setStartBefore(bounds.first);
      range.setEndAfter(bounds.last);
      ast.flatWidth = range.getBoundingClientRect().width;
    } else {
      ast.flatWidth = readBoxWidth(ast.el);
    }
  } else {
    const computeFlat = (g: PropGroupAst): number => {
      for (const p of g.parts) {
        if (p.kind === "leaf") p.width = measurePropNodeWidth(p.node, range);
        else if (p.kind === "break")
          p.width = measurePropNodeWidth(p.el, range);
      }
      if (!g.hasIgnored) {
        const gBounds = authoredBounds(g.el);
        if (!gBounds) g.flatWidth = 0;
        else if (range) {
          range.setStartBefore(gBounds.first);
          range.setEndAfter(gBounds.last);
          g.flatWidth = range.getBoundingClientRect().width;
        } else {
          g.flatWidth = readBoxWidth(g.el);
        }
        return g.flatWidth;
      }
      let total = 0;
      for (const p of g.parts) {
        if (p.kind === "group") total += computeFlat(p.ast);
        else total += p.width;
      }
      g.flatWidth = total;
      return total;
    };
    computeFlat(ast);
  }

  for (let i = 0; i < ast.parts.length; i++) {
    const part = ast.parts[i]!;
    if (part.kind !== "group") continue;

    let nextBreakEl: HTMLElement | undefined;
    for (let j = i + 1; j < ast.parts.length; j++) {
      const candidate = ast.parts[j]!;
      if (candidate.kind === "break") {
        nextBreakEl = candidate.el;
        break;
      }
    }

    let childSuffix = 0;
    if (ast.hasIgnored) {
      let hitBreak = false;
      for (let j = i + 1; j < ast.parts.length; j++) {
        const candidate = ast.parts[j]!;
        if (candidate.kind === "break") {
          hitBreak = true;
          break;
        }
        childSuffix +=
          candidate.kind === "group"
            ? candidate.ast.flatWidth
            : candidate.width;
      }
      if (!hitBreak) childSuffix += parentSuffixPx;
    } else if (nextBreakEl) {
      if (range) {
        range.setStartAfter(part.ast.el);
        range.setEndBefore(nextBreakEl);
        childSuffix = range.getBoundingClientRect().width;
      }
    } else if (range && bounds) {
      range.setStartAfter(part.ast.el);
      range.setEndAfter(bounds.last);
      childSuffix = range.getBoundingClientRect().width + parentSuffixPx;
    } else {
      childSuffix = parentSuffixPx;
    }

    measurePropAstFlat(part.ast, childSuffix, range);
  }
}

/* ============================================================================
   Monospace Mode (100ch mechanical ruler + UTF-16 column lengths)
   ============================================================================ */

interface MonoTextPart {
  readonly kind: "text";
  readonly length: number;
}
interface MonoBreakPart {
  readonly kind: "break";
  readonly el: HTMLElement;
  readonly flatLength: number;
  readonly explicitIndent: number | undefined;
}
interface MonoGroupPart {
  readonly kind: "group";
  readonly ast: MonoGroupAst;
}
type MonoPart = MonoTextPart | MonoBreakPart | MonoGroupPart;

interface MonoGroupAst {
  readonly el: HTMLElement;
  readonly indentDelta: number;
  readonly parts: MonoPart[];
  readonly flatWidth: number;
}

interface MonoLineEntry {
  readonly el: HTMLElement;
  readonly parts: MonoPart[];
  readonly flatWidth: number;
}

function measureBreakFlatLength(
  breakEl: Element,
  ignoreElement?: (element: Element) => boolean,
): number {
  let length = 0;
  let foundFlat = false;

  const sumText = (node: Node): number => {
    let total = 0;
    for (const child of Array.from(node.childNodes)) {
      if (child.nodeType === 3) {
        total += child.nodeValue?.length ?? 0;
      } else if (child.nodeType === 1) {
        const elem = child as Element;
        if (isSkippedInBreakFlat(elem, ignoreElement)) continue;
        total += sumText(elem);
      }
    }
    return total;
  };

  const scan = (node: Element): void => {
    for (const child of Array.from(node.children)) {
      if (isSkippedInBreakFlat(child, ignoreElement)) continue;
      if (child.getAttribute(inlineAttribute) === "flat") {
        foundFlat = true;
        length += sumText(child);
      } else {
        scan(child);
      }
    }
  };

  scan(breakEl);
  return foundFlat ? length : 0;
}

function buildMonoParts(
  container: Element,
  parts: MonoPart[],
  ignoreElement?: (element: Element) => boolean,
): number {
  let flat = 0;
  for (const child of Array.from(container.childNodes)) {
    if (child.nodeType === 3) {
      const len = child.nodeValue?.length ?? 0;
      if (len > 0) {
        parts.push({ kind: "text", length: len });
        flat += len;
      }
      continue;
    }
    if (child.nodeType !== 1) continue;
    const elem = child as HTMLElement;
    const inlineKind = elem.getAttribute(inlineAttribute);
    if (inlineKind === "break") {
      if (isSkippedInBreakFlat(elem, ignoreElement)) continue;
      const flatLength = measureBreakFlatLength(elem, ignoreElement);
      const explicitIndent = parseFiniteNumber(
        elem.getAttribute(indentAttribute),
      );
      parts.push({ kind: "break", el: elem, flatLength, explicitIndent });
      flat += flatLength;
      continue;
    }
    if (isIgnoredElement(elem, ignoreElement)) continue;
    if (inlineKind === "group") {
      const ast = buildMonoGroup(elem, ignoreElement);
      parts.push({ kind: "group", ast });
      flat += ast.flatWidth;
      continue;
    }
    flat += buildMonoParts(elem, parts, ignoreElement);
  }
  return flat;
}

function buildMonoGroup(
  groupEl: HTMLElement,
  ignoreElement?: (element: Element) => boolean,
): MonoGroupAst {
  const parts: MonoPart[] = [];
  const flatWidth = buildMonoParts(groupEl, parts, ignoreElement);
  const indentDelta = parseFiniteNumber(groupEl.getAttribute(indentAttribute));
  return {
    el: groupEl,
    indentDelta: indentDelta ?? 0,
    parts,
    flatWidth,
  };
}

function buildMonoLine(
  lineEl: HTMLElement,
  ignoreElement?: (element: Element) => boolean,
): MonoLineEntry | undefined {
  const parts: MonoPart[] = [];
  let flatWidth = 0;
  if (lineEl.getAttribute(inlineAttribute) === "group") {
    const ast = buildMonoGroup(lineEl, ignoreElement);
    parts.push({ kind: "group", ast });
    flatWidth = ast.flatWidth;
  } else {
    flatWidth = buildMonoParts(lineEl, parts, ignoreElement);
  }
  const hasGroup = (items: readonly MonoPart[]): boolean =>
    items.some((item) => item.kind === "group");
  if (!hasGroup(parts)) return undefined;
  return { el: lineEl, parts, flatWidth };
}

function monoSuffixBeforeBreak(
  parts: readonly MonoPart[],
  afterIndex: number,
  enclosingSuffix: number,
): number {
  let sum = 0;
  for (let i = afterIndex + 1; i < parts.length; i++) {
    const part = parts[i]!;
    if (part.kind === "break") return sum;
    if (part.kind === "text") sum += part.length;
    else sum += part.ast.flatWidth;
  }
  return sum + enclosingSuffix;
}

/* ============================================================================
   Ownership validation and cleanup
   ============================================================================ */

function collectManagedNodes(root: Element): Element[] {
  const seen = new Set<Element>([root]);
  for (const el of collectByInlineAttr(root, "group")) seen.add(el);
  for (const el of collectByInlineAttr(root, "break")) seen.add(el);
  return Array.from(seen);
}

function checkClaims(
  root: Element,
  owner: Claimant,
  ignoreOwner?: Claimant,
): { ancestors: Element[]; managed: Element[] } {
  const managed = collectManagedNodes(root);
  for (const node of managed) {
    const found = conflict(owner, node, containerChildren);
    if (found && found.holder !== ignoreOwner) {
      throw new Error(
        `This element already belongs to ${found.holder.name}. ${found.holder.remedy}`,
      );
    }
  }
  const ancestors: Element[] = [];
  for (
    let each: Element | null = root.parentElement;
    each;
    each = each.parentElement
  ) {
    const found = conflict(owner, each, beneath);
    if (found && found.holder !== ignoreOwner) {
      throw new Error(
        `This element contains ${found.holder.name}. ${found.holder.remedy}`,
      );
    }
    ancestors.push(each);
  }
  return { ancestors, managed };
}

const validationInlineOwner: Claimant = {
  name: "another InlineSwitcher registration",
  remedy: "Dispose that registration first",
};

/** @internal Validates `root` for `InlineSwitcher` without mutating DOM. */
export function validateInline(root: Element, ignoreOwner?: Claimant): void {
  checkClaims(root, validationInlineOwner, ignoreOwner);
}

/** @internal */
export interface OwnedInlineRegistration extends InlineRegistration {
  readonly owner: Claimant;
}

function clearOwnedBreak(breakEl: Element, ownedBreaks: Set<Element>): void {
  removeAttrIfPresent(breakEl, inlineActiveAttribute);
  if (ownedBreaks.has(breakEl)) {
    setStyleProperty(breakEl, indentProperty, undefined);
  }
}

/* ============================================================================
   Public entrypoint
   ============================================================================ */

export function registerInline(
  root: HTMLElement,
  options?: InlineOptions,
): OwnedInlineRegistration {
  const doc = root.ownerDocument;
  const owner: Claimant = {
    name: "another InlineSwitcher registration",
    remedy: "Dispose that registration first",
  };
  const { ancestors, managed } = checkClaims(root, owner);
  for (const node of managed) {
    claim(owner, node, containerChildren);
  }
  for (const ancestor of ancestors) {
    claim(owner, ancestor, beneath);
  }

  const mode: InlineMode =
    options?.mode ??
    (root.getAttribute(modeAttribute) === "monospace"
      ? "monospace"
      : "proportional");

  const coordinator = doc.defaultView ? switcherCoordinator(doc) : undefined;
  const fontAbort = new AbortController();
  const ownedBreaks = new Set<Element>();
  const styledBreaks = new Set<Element>();
  const ownedGroups = new Set<Element>();
  for (const node of managed) {
    if (node !== root) {
      const kind = node.getAttribute(inlineAttribute);
      if (kind === "group") ownedGroups.add(node);
      else if (kind === "break") ownedBreaks.add(node);
    }
  }
  const stopObservers: Array<() => void> = [];

  let disposed = false;
  let dirty = true;
  let rafPending = false;
  let rafId: number | undefined;

  function scheduleLayout(): void {
    if (disposed || rafPending) return;
    rafPending = true;
    const scheduleFrame =
      typeof globalThis.requestAnimationFrame === "function"
        ? globalThis.requestAnimationFrame
        : (cb: FrameRequestCallback) => {
            queueMicrotask(() => cb(0));
            return 0;
          };
    rafId = scheduleFrame(() => {
      rafPending = false;
      rafId = undefined;
      runLayout();
    });
  }

  function cancelScheduledLayout(): void {
    if (rafPending && rafId !== undefined) {
      if (typeof globalThis.cancelAnimationFrame === "function") {
        globalThis.cancelAnimationFrame(rafId);
      }
      rafPending = false;
      rafId = undefined;
    }
  }

  const decision: Decision | undefined = coordinator?.decide(() =>
    scheduleLayout(),
  );

  let probe: HTMLElement | undefined;
  let fontProbe: HTMLElement | undefined;
  let probeHolder: HTMLElement | undefined;
  let stopProbeObserver: (() => void) | undefined;
  let stopFontProbeObserver: (() => void) | undefined;
  let observedRootWidth: number | undefined;
  let observedProbeWidth: number | undefined;

  // Cached AST state.
  let propRootAst: PropGroupAst | undefined;
  let indentStepPx = defaultIndentStepPx;
  let monoLines: MonoLineEntry[] = [];

  function bindProbeObserver(el: HTMLElement): void {
    stopProbeObserver?.();
    stopProbeObserver = undefined;
    stopFontProbeObserver?.();
    stopFontProbeObserver = undefined;
    observedProbeWidth = undefined;
    if (!coordinator || !decision) return;
    stopProbeObserver = observeInlineTarget(
      coordinator,
      el,
      (inlineSize) => {
        observedProbeWidth = inlineSize;
        if (mode === "proportional") invalidate();
      },
      () => decision.invalidate(),
    );
    if (fontProbe) {
      stopFontProbeObserver = observeInlineTarget(
        coordinator,
        fontProbe,
        () => {
          invalidate();
        },
        () => decision.invalidate(),
      );
    }
  }

  function ensureProbe(): HTMLElement {
    if (probe && probeHolder && probeHolder.parentElement === root) {
      return probe;
    }
    if (!probe || !probeHolder) {
      if (mode === "monospace") {
        const clip = doc.createElement("span") as HTMLElement;
        clip.setAttribute(mechanicalAttribute, "inline-ruler-clip");
        clip.setAttribute("aria-hidden", "true");
        clip.setAttribute("inert", "");
        clip.setAttribute(uncopiedAttribute, "");
        const ruler = doc.createElement("span") as HTMLElement;
        ruler.setAttribute(mechanicalAttribute, "inline-ruler");
        ruler.setAttribute("aria-hidden", "true");
        ruler.setAttribute("inert", "");
        ruler.setAttribute(uncopiedAttribute, "");
        clip.append(ruler);
        probeHolder = clip;
        probe = ruler;
      } else {
        const clip = doc.createElement("span") as HTMLElement;
        clip.setAttribute(mechanicalAttribute, "inline-ruler-clip");
        clip.setAttribute("aria-hidden", "true");
        clip.setAttribute("inert", "");
        clip.setAttribute(uncopiedAttribute, "");
        const indent = doc.createElement("span") as HTMLElement;
        indent.setAttribute(mechanicalAttribute, "inline-indent");
        indent.setAttribute("aria-hidden", "true");
        indent.setAttribute("inert", "");
        indent.setAttribute(uncopiedAttribute, "");
        const typography = doc.createElement("span") as HTMLElement;
        typography.setAttribute(mechanicalAttribute, "inline-font");
        typography.setAttribute("aria-hidden", "true");
        typography.setAttribute("inert", "");
        typography.setAttribute(uncopiedAttribute, "");
        clip.append(indent, typography);
        probeHolder = clip;
        probe = indent;
        fontProbe = typography;
      }
    }
    if (mode === "monospace") root.prepend(probeHolder);
    else root.append(probeHolder);
    bindProbeObserver(probe);
    return probe;
  }

  function readIndentStep(indentProbe: HTMLElement): number {
    if (observedProbeWidth !== undefined) {
      return observedProbeWidth;
    }
    const rectFn = (indentProbe as Partial<HTMLElement>).getBoundingClientRect;
    if (typeof rectFn === "function" && root.isConnected !== false) {
      const hasLayout =
        typeof root.getClientRects === "function"
          ? root.getClientRects().length > 0
          : computeInitialInnerWidth(root) > 0;
      if (hasLayout) {
        return Math.max(0, rectFn.call(indentProbe).width);
      }
    }
    return defaultIndentStepPx;
  }

  function reconcileOwnership(
    nextGroups: Set<Element>,
    nextBreaks: Set<Element>,
  ): void {
    for (const groupEl of Array.from(ownedGroups)) {
      if (!nextGroups.has(groupEl)) {
        if (root.contains(groupEl)) {
          removeAttrIfPresent(groupEl, inlineStateAttribute);
        }
        releaseClaim(owner, groupEl);
        ownedGroups.delete(groupEl);
      }
    }
    for (const breakEl of Array.from(ownedBreaks)) {
      if (!nextBreaks.has(breakEl)) {
        if (root.contains(breakEl)) {
          clearOwnedBreak(breakEl, styledBreaks);
        }
        releaseClaim(owner, breakEl);
        ownedBreaks.delete(breakEl);
        styledBreaks.delete(breakEl);
      }
    }
    for (const groupEl of nextGroups) {
      if (groupEl !== root) {
        ownedGroups.add(groupEl);
        claim(owner, groupEl, containerChildren);
      }
    }
    for (const breakEl of nextBreaks) {
      ownedBreaks.add(breakEl);
      claim(owner, breakEl, containerChildren);
    }
  }

  function invalidate(): void {
    dirty = true;
    propRootAst = undefined;
  }

  function layoutProportional(): void {
    const indentProbe = ensureProbe();
    if (dirty || !propRootAst) {
      root.setAttribute(measuringAttribute, "flat");
      try {
        indentStepPx = readIndentStep(indentProbe);

        const isGroup = root.getAttribute(inlineAttribute) === "group";
        const ast = buildPropGroup(root, options?.ignoreElement, !isGroup);
        const range =
          typeof doc.createRange === "function" ? doc.createRange() : undefined;
        measurePropAstFlat(ast, 0, range);
        propRootAst = ast;
        dirty = false;
      } finally {
        removeAttrIfPresent(root, measuringAttribute);
      }
    }

    if (!propRootAst) return;
    const availablePx =
      observedRootWidth !== undefined
        ? observedRootWidth
        : computeInitialInnerWidth(root);

    const groupReports: InlineGroupReport[] = [];
    const nextGroups = new Set<Element>();
    const nextBreaks = new Set<Element>();

    const markGroupFlat = (group: PropGroupAst): void => {
      nextGroups.add(group.el);
      ownedGroups.add(group.el);
      setAttrIfChanged(group.el, inlineStateAttribute, "flat");
      for (const part of group.parts) {
        if (part.kind === "break") {
          nextBreaks.add(part.el);
          ownedBreaks.add(part.el);
          clearOwnedBreak(part.el, styledBreaks);
        } else if (part.kind === "group") {
          markGroupFlat(part.ast);
        }
      }
    };

    const visitGroup = (
      group: PropGroupAst,
      lineXPx: number,
      baseIndentUnits: number,
    ): number => {
      if (group.isSyntheticRoot) {
        let cursorX = lineXPx;
        for (const part of group.parts) {
          if (part.kind === "leaf") {
            cursorX += part.width;
          } else if (part.kind === "break") {
            const units = part.explicitIndent ?? baseIndentUnits;
            nextBreaks.add(part.el);
            setAttrIfChanged(part.el, inlineActiveAttribute, "");
            ownedBreaks.add(part.el);
            styledBreaks.add(part.el);
            setStyleProperty(
              part.el,
              indentProperty,
              `calc(${units} * var(--axm-inline-indent-step, 1.25em))`,
            );
            cursorX = units * indentStepPx;
          } else {
            cursorX = visitGroup(part.ast, cursorX, baseIndentUnits);
          }
        }
        return cursorX;
      }

      nextGroups.add(group.el);
      ownedGroups.add(group.el);
      const fitsFlat =
        lineXPx + group.flatWidth + group.suffixBeforeBreak <=
        availablePx + proportionalFitTolerance;
      if (fitsFlat) {
        markGroupFlat(group);
        groupReports.push({
          element: group.el,
          label: group.el.getAttribute(groupLabelAttribute) || "group",
          state: "flat",
          flatWidth: group.flatWidth,
          suffixBeforeBreak: group.suffixBeforeBreak,
          lineX: lineXPx,
        });
        return lineXPx + group.flatWidth;
      }

      setAttrIfChanged(group.el, inlineStateAttribute, "break");
      const childIndentUnits = baseIndentUnits + group.indentDelta;
      groupReports.push({
        element: group.el,
        label: group.el.getAttribute(groupLabelAttribute) || "group",
        state: "break",
        flatWidth: group.flatWidth,
        suffixBeforeBreak: group.suffixBeforeBreak,
        lineX: lineXPx,
      });

      let cursorX = lineXPx;
      for (const part of group.parts) {
        if (part.kind === "leaf") {
          cursorX += part.width;
        } else if (part.kind === "break") {
          const units = part.explicitIndent ?? childIndentUnits;
          nextBreaks.add(part.el);
          setAttrIfChanged(part.el, inlineActiveAttribute, "");
          ownedBreaks.add(part.el);
          styledBreaks.add(part.el);
          setStyleProperty(
            part.el,
            indentProperty,
            `calc(${units} * var(--axm-inline-indent-step, 1.25em))`,
          );
          cursorX = units * indentStepPx;
        } else {
          cursorX = visitGroup(part.ast, cursorX, childIndentUnits);
        }
      }
      return cursorX;
    };

    visitGroup(propRootAst, 0, 0);
    reconcileOwnership(nextGroups, nextBreaks);

    const report: InlineReport = {
      mode: "proportional",
      availableWidth: availablePx,
      rootFlatWidth: propRootAst.flatWidth,
      groups: groupReports,
    };
    if (options?.onUpdate) {
      if (coordinator) coordinator.publish(() => options.onUpdate!(report));
      else options.onUpdate(report);
    }
  }

  function layoutMonospace(): void {
    const ruler = ensureProbe();
    const rulerW =
      !dirty && observedProbeWidth !== undefined && observedProbeWidth > 0
        ? observedProbeWidth
        : (() => {
            const measured = readBoxWidth(ruler);
            return measured > 0 ? measured : (observedProbeWidth ?? 0);
          })();
    if (!(rulerW > 0)) return;
    const ch = rulerW / rulerColumns;

    const rootInnerWidth =
      observedRootWidth !== undefined
        ? observedRootWidth
        : computeInitialInnerWidth(root);
    if (!(rootInnerWidth > 0)) return;

    if (dirty) {
      const lineEls =
        options?.lines ??
        (() => {
          const found = collectByInlineAttr(root, "line");
          return found.length > 0 ? found : [root];
        })();
      monoLines = [];
      for (const lineEl of lineEls) {
        const entry = buildMonoLine(lineEl, options?.ignoreElement);
        if (entry) monoLines.push(entry);
      }
      dirty = false;
    }

    const baseCols = Math.max(
      1,
      Math.floor((rootInnerWidth + monospaceAllowance) / ch),
    );
    const groupReports: InlineGroupReport[] = [];
    const nextGroups = new Set<Element>();
    const nextBreaks = new Set<Element>();
    let maxRootFlat = 0;

    const markMonoFlat = (group: MonoGroupAst): void => {
      nextGroups.add(group.el);
      ownedGroups.add(group.el);
      setAttrIfChanged(group.el, inlineStateAttribute, "flat");
      for (const part of group.parts) {
        if (part.kind === "break") {
          nextBreaks.add(part.el);
          ownedBreaks.add(part.el);
          clearOwnedBreak(part.el, styledBreaks);
        } else if (part.kind === "group") {
          markMonoFlat(part.ast);
        }
      }
    };

    const visitMonoParts = (
      parts: readonly MonoPart[],
      startCol: number,
      maxCols: number,
      enclosingSuffix: number,
      baseIndent: number,
    ): number => {
      let col = startCol;
      for (let i = 0; i < parts.length; i++) {
        const part = parts[i]!;
        if (part.kind === "text") {
          col += part.length;
        } else if (part.kind === "break") {
          const indentCols = part.explicitIndent ?? baseIndent;
          nextBreaks.add(part.el);
          setAttrIfChanged(part.el, inlineActiveAttribute, "");
          ownedBreaks.add(part.el);
          styledBreaks.add(part.el);
          setStyleProperty(part.el, indentProperty, `${indentCols}ch`);
          col = indentCols;
        } else {
          const group = part.ast;
          nextGroups.add(group.el);
          ownedGroups.add(group.el);
          const after = monoSuffixBeforeBreak(parts, i, enclosingSuffix);
          if (col + group.flatWidth + after <= maxCols) {
            markMonoFlat(group);
            groupReports.push({
              element: group.el,
              label: group.el.getAttribute(groupLabelAttribute) || "group",
              state: "flat",
              flatWidth: group.flatWidth,
              suffixBeforeBreak: after,
              lineX: col,
            });
            col += group.flatWidth;
          } else {
            setAttrIfChanged(group.el, inlineStateAttribute, "break");
            const childIndent = baseIndent + group.indentDelta;
            groupReports.push({
              element: group.el,
              label: group.el.getAttribute(groupLabelAttribute) || "group",
              state: "break",
              flatWidth: group.flatWidth,
              suffixBeforeBreak: after,
              lineX: col,
            });
            col = visitMonoParts(group.parts, col, maxCols, after, childIndent);
          }
        }
      }
      return col;
    };

    const collectLineNodes = (parts: readonly MonoPart[]): void => {
      for (const part of parts) {
        if (part.kind === "break") {
          nextBreaks.add(part.el);
          ownedBreaks.add(part.el);
        } else if (part.kind === "group") {
          nextGroups.add(part.ast.el);
          ownedGroups.add(part.ast.el);
          collectLineNodes(part.ast.parts);
        }
      }
    };

    for (const line of monoLines) {
      if (line.flatWidth > maxRootFlat) maxRootFlat = line.flatWidth;
      const resolvedPx = options?.availableWidth
        ? options.availableWidth(line.el, rootInnerWidth, ch)
        : rootInnerWidth;
      if (resolvedPx === undefined || !(resolvedPx > 0)) {
        // Keep nodes inside a temporarily collapsed/skipped line owned until removed.
        collectLineNodes(line.parts);
        continue;
      }
      const lineCols = Math.max(
        1,
        Math.floor((resolvedPx + monospaceAllowance) / ch),
      );
      visitMonoParts(line.parts, 0, lineCols, 0, 0);
    }
    reconcileOwnership(nextGroups, nextBreaks);

    const report: InlineReport = {
      mode: "monospace",
      availableWidth: baseCols,
      rootFlatWidth: maxRootFlat,
      groups: groupReports,
      columns: baseCols,
    };
    if (options?.onUpdate) {
      if (coordinator) coordinator.publish(() => options.onUpdate!(report));
      else options.onUpdate(report);
    }
  }

  function runLayout(): void {
    if (disposed) return;
    if (mode === "monospace") layoutMonospace();
    else layoutProportional();
  }

  ensureProbe();
  if (coordinator && decision) {
    stopObservers.push(
      observeInlineTarget(
        coordinator,
        root,
        (inlineSize) => {
          observedRootWidth = inlineSize;
        },
        () => decision.invalidate(),
      ),
    );

    if (options?.observeTargets) {
      for (const target of options.observeTargets) {
        if (target === root || target === probe || target === fontProbe)
          continue;
        stopObservers.push(
          observeInlineTarget(
            coordinator,
            target,
            () => {
              // Resizing an auxiliary container (such as a collapsible fold) triggers re-layout.
            },
            () => decision.invalidate(),
          ),
        );
      }
    }
  }

  const fonts = (
    doc as Partial<{
      fonts: {
        status?: string;
        ready?: Promise<unknown>;
        addEventListener?: (
          type: string,
          listener: () => void,
          options?: { signal?: AbortSignal },
        ) => void;
      };
    }>
  ).fonts;
  if (fonts) {
    if (typeof fonts.addEventListener === "function") {
      fonts.addEventListener(
        "loadingdone",
        () => {
          if (disposed) return;
          invalidate();
          runLayout();
        },
        { signal: fontAbort.signal },
      );
    }
    if (fonts.ready && fonts.status !== "loaded") {
      void fonts.ready.then(() => {
        if (disposed || fontAbort.signal.aborted) return;
        invalidate();
        if (decision) decision.invalidate();
        else runLayout();
      });
    }
  }

  runLayout();

  return {
    owner,
    refresh(): void {
      if (disposed) return;
      checkClaims(root, owner, owner);
      cancelScheduledLayout();
      invalidate();
      runLayout();
    },
    dispose(): void {
      if (disposed) return;
      disposed = true;
      fontAbort.abort();
      cancelScheduledLayout();
      decision?.stop();
      stopProbeObserver?.();
      stopProbeObserver = undefined;
      stopFontProbeObserver?.();
      stopFontProbeObserver = undefined;
      for (const stop of stopObservers) stop();
      stopObservers.length = 0;

      removeAttrIfPresent(root, measuringAttribute);
      if (root.getAttribute(inlineAttribute) === "group") {
        removeAttrIfPresent(root, inlineStateAttribute);
      }
      for (const groupEl of ownedGroups) {
        if (root.contains(groupEl)) {
          removeAttrIfPresent(groupEl, inlineStateAttribute);
        }
        releaseClaim(owner, groupEl);
      }
      for (const groupEl of collectByInlineAttr(root, "group")) {
        removeAttrIfPresent(groupEl, inlineStateAttribute);
      }
      for (const breakEl of ownedBreaks) {
        if (root.contains(breakEl)) {
          clearOwnedBreak(breakEl, styledBreaks);
        }
        releaseClaim(owner, breakEl);
      }
      for (const breakEl of collectByInlineAttr(root, "break")) {
        clearOwnedBreak(breakEl, styledBreaks);
      }
      ownedGroups.clear();
      ownedBreaks.clear();
      styledBreaks.clear();

      probeHolder?.remove();
      probeHolder = undefined;
      probe = undefined;
      fontProbe = undefined;

      releaseClaim(owner, root);
      for (const ancestor of ancestors) {
        releaseClaim(owner, ancestor);
      }
    },
  };
}

export function installInline(
  root: HTMLElement,
  options?: InlineOptions,
): InlineRegistration {
  const reg = registerInline(root, options);
  return {
    refresh: () => reg.refresh(),
    dispose: () => reg.dispose(),
  };
}
