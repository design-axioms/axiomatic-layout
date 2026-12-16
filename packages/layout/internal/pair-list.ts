/**
 * PairList: content-driven CSS Grid subgrid alignment vs. atomic 1-column
 * stack (D1 / D4).
 *
 * CSS-first SSR defaults lay out a safe 1-column stack before JavaScript runs.
 * Once registered, a zero-height `[data-axm-mechanical="slot"]` probe reports
 * available inline space and a `[data-axm-mechanical="ruler"]` probe reports
 * inline gap, `--axm-value-min-measure`, `--axm-key-ceiling`, and natural key
 * widths through the document's shared `SwitcherCoordinator` `ResizeObserver`.
 *
 * Key widths are measured without mutating live key elements or forcing
 * synchronous layout (`getBoundingClientRect()`): inert single-line key
 * mirrors inside `[data-axm-ruler="key-probes"]` inherit typography and
 * stylesheet rules (`class`, `style`, tag name, and non-interactive text/inline
 * structure) and report their max border-box width directly through the shared
 * `ResizeObserver`.
 *
 * @internal Owned by `authored-elements.ts`; not exported from the package
 * entry.
 */

import {
  fitTolerance,
  type SwitcherCoordinator,
} from "./switcher-coordinator.ts";

export const pairRowAttribute = "data-axm-pair-row";
export const pairsLayoutAttribute = "data-axm-pairs-layout";
export const keyWrapAttribute = "data-axm-key-wrap";

const mechanicalAttribute = "data-axm-mechanical";
const keyTrackProperty = "--axm-pair-key-track";
const startMeasureProperty = "--axm-pair-start-measure";
const keyCeilingProperty = "--axm-key-ceiling";
const defaultKeyCeiling = 0.4;
const ceilingProbeScale = 1000;

export type PairsLayout = "aligned" | "stacked";

export interface PairListController {
  /** Ensures the zero-height slot probe sits at `depth` (`own + below`). */
  placeSlot(own: number, depth: number): boolean;
  /** Minimum inline requirement if nested directly inside an unisolated Switcher. */
  requirement(): number | undefined;
  /** Re-syncs key probes and re-attaches mechanical probes if moved. */
  refresh(): void;
  /** Stops observing and removes all mechanical probes and published attributes. */
  dispose(): void;
}

export interface PairListOptions {
  readonly element: HTMLElement;
  readonly coordinator: SwitcherCoordinator;
  readonly onRequirementChange?: () => void;
}

function setStyleProperty(
  element: Element,
  name: string,
  value: string | undefined,
): void {
  const style = (element as Partial<HTMLElement>).style;
  if (!style) return;
  if (value !== undefined) style.setProperty(name, value);
  else {
    style.removeProperty(name);
    if (element.getAttribute("style") === "") element.removeAttribute("style");
  }
}

function parseKeyCeiling(raw: string): number {
  const trimmed = raw.trim();
  if (!trimmed) return defaultKeyCeiling;
  const parsed = trimmed.endsWith("%")
    ? Number.parseFloat(trimmed.slice(0, -1)) / 100
    : Number.parseFloat(trimmed);
  if (!Number.isFinite(parsed) || parsed <= 0) return defaultKeyCeiling;
  return Math.min(1, parsed);
}

function keyElementOf(row: Element): Element | undefined {
  let fallback: Element | undefined;
  for (const child of Array.from(row.children)) {
    if (child.hasAttribute(mechanicalAttribute)) continue;
    if (child.localName === "dt") return child;
    fallback ??= child;
  }
  return fallback;
}

const stripFromMirrorAttributes = new Set([
  "id",
  "name",
  "for",
  "tabindex",
  "autofocus",
  "popover",
  "popovertarget",
  "commandfor",
  "accesskey",
  "data-axm-mechanical",
]);

function copyNonInteractiveAttributes(source: Element, target: Element): void {
  const attrs = (source as { attributes?: NamedNodeMap | Map<string, string> })
    .attributes;
  if (!attrs) return;
  if (attrs instanceof Map) {
    for (const [name, value] of attrs) {
      const lower = name.toLowerCase();
      if (stripFromMirrorAttributes.has(lower) || lower.startsWith("on")) {
        continue;
      }
      target.setAttribute(name, value);
    }
    return;
  }
  for (let i = 0; i < attrs.length; i++) {
    const attr = attrs[i];
    if (!attr) continue;
    const lower = attr.name.toLowerCase();
    if (stripFromMirrorAttributes.has(lower) || lower.startsWith("on")) {
      continue;
    }
    target.setAttribute(attr.name, attr.value);
  }
}

/**
 * Builds an inert mirror of a key element so CSS rules targeting the row or
 * key (tag name, classes, attributes, inline styles, and inline children) apply
 * identically without cloning IDs, form names, or event listeners, and without
 * mutating the live key element.
 */
function buildInertMirrorNode(doc: Document, source: Node): Node | undefined {
  if (source.nodeType === 3) {
    if (typeof doc.createTextNode === "function") {
      return doc.createTextNode(source.nodeValue ?? "");
    }
    return undefined;
  }
  if (source.nodeType !== 1) return undefined;
  const el = source as Element;
  if (el.hasAttribute(mechanicalAttribute)) return undefined;
  const tag = el.localName || el.tagName.toLowerCase();
  const mirror =
    el.namespaceURI &&
    el.namespaceURI !== "http://www.w3.org/1999/xhtml" &&
    typeof doc.createElementNS === "function"
      ? doc.createElementNS(el.namespaceURI, tag)
      : doc.createElement(tag);
  copyNonInteractiveAttributes(el, mirror);
  for (const child of Array.from(el.childNodes)) {
    const clonedChild = buildInertMirrorNode(doc, child);
    if (clonedChild) mirror.append(clonedChild);
  }
  return mirror;
}

function isMechanicalNode(node: Node | null): boolean {
  for (let cur: Node | null = node; cur; cur = cur.parentNode) {
    if (
      cur.nodeType === 1 &&
      (cur as Element).hasAttribute(mechanicalAttribute)
    ) {
      return true;
    }
  }
  return false;
}

function isMechanicalOnlyMutation(record: MutationRecord): boolean {
  if (isMechanicalNode(record.target)) return true;
  if (record.type !== "childList") return false;
  for (const node of Array.from(record.addedNodes)) {
    if (
      node.nodeType !== 1 ||
      !(node as Element).hasAttribute(mechanicalAttribute)
    ) {
      return false;
    }
  }
  for (const node of Array.from(record.removedNodes)) {
    if (
      node.nodeType !== 1 ||
      !(node as Element).hasAttribute(mechanicalAttribute)
    ) {
      return false;
    }
  }
  return record.addedNodes.length > 0 || record.removedNodes.length > 0;
}

export function createPairList({
  element,
  coordinator,
  onRequirementChange,
}: PairListOptions): PairListController {
  const document = element.ownerDocument;
  const view = document?.defaultView;
  let disposed = false;

  let slotWidth: number | undefined;
  let gapPx: number | undefined;
  let valueMinPx: number | undefined;
  let ceilingRatio: number | undefined;
  let maxKeyNaturalPx: number | undefined;
  let hasActiveKeys = false;

  let slot:
    | {
        readonly holder: Element;
        readonly below: number;
        stop(): void;
      }
    | undefined;

  let mo: MutationObserver | undefined;

  function mechanical(role: "slot" | "ruler"): Element {
    const el = document.createElement("div");
    el.setAttribute(mechanicalAttribute, role);
    el.setAttribute("aria-hidden", "true");
    el.setAttribute("inert", "");
    return el;
  }

  function isKeyAffectingMutation(record: MutationRecord): boolean {
    if (record.target === element) {
      if (record.type === "childList") return true;
      if (
        record.type === "attributes" &&
        (record.attributeName === "class" || record.attributeName === "hidden")
      ) {
        return true;
      }
      return false;
    }
    // Walk up to the direct row child of `element`.
    let row: Node | null = record.target;
    while (row && row.parentNode !== element) {
      row = row.parentNode;
    }
    if (
      !row ||
      row.nodeType !== 1 ||
      !(row as Element).hasAttribute(pairRowAttribute)
    ) {
      return false;
    }
    // Mutations on the row itself (adding/removing key, toggling hidden/class/style)
    // can affect its key mirror.
    if (record.target === row) return true;
    const keyEl = keyElementOf(row as Element);
    if (!keyEl) return false;
    // Ignore mutations exclusively inside value (<dd>) subtrees.
    return keyEl.contains(record.target);
  }

  function classifyMutations(records: readonly MutationRecord[]): {
    relevant: boolean;
    keysAffected: boolean;
  } {
    let relevant = false;
    let keysAffected = false;
    for (const record of records) {
      if (isMechanicalOnlyMutation(record)) continue;
      if (
        record.type === "attributes" &&
        record.target === element &&
        (record.attributeName === "style" ||
          record.attributeName === keyWrapAttribute)
      ) {
        relevant = true;
        continue;
      }
      if (isKeyAffectingMutation(record)) {
        relevant = true;
        keysAffected = true;
      }
    }
    return { relevant, keysAffected };
  }

  function flushPendingMutations(): void {
    if (!mo) return;
    const pending = mo.takeRecords();
    if (pending.length === 0) return;
    const { keysAffected } = classifyMutations(pending);
    if (keysAffected) syncKeyProbes();
  }

  function discardOwnStyleMutations(target: Element): void {
    if (!mo) return;
    const records = mo.takeRecords();
    const external = records.filter(
      (r) =>
        !(
          r.type === "attributes" &&
          r.attributeName === "style" &&
          r.target === target
        ),
    );
    if (external.length === 0) return;
    const { keysAffected } = classifyMutations(external);
    if (keysAffected) syncKeyProbes();
  }

  // Build ruler with gap, value-min, ceiling, and key-probes boxes.
  const rulerHolder = mechanical("ruler");
  const gapRow = document.createElement("div");
  gapRow.append(document.createElement("div"), document.createElement("div"));
  const valueMinProbe = document.createElement("div");
  valueMinProbe.setAttribute("data-axm-ruler", "value-min");
  const ceilingProbe = document.createElement("div");
  ceilingProbe.setAttribute("data-axm-ruler", "ceiling");
  const keyProbes = document.createElement("div");
  keyProbes.setAttribute("data-axm-ruler", "key-probes");
  rulerHolder.append(gapRow, valueMinProbe, ceilingProbe, keyProbes);
  element.append(rulerHolder);

  function clearChildren(node: Element): void {
    while (node.children.length > 0) {
      node.children[node.children.length - 1]!.remove();
    }
  }

  function syncKeyProbes(): void {
    clearChildren(keyProbes);
    let count = 0;
    for (const child of Array.from(element.children)) {
      if (!child.hasAttribute(pairRowAttribute)) continue;
      if (child.hasAttribute("hidden")) continue;
      const keyEl = keyElementOf(child);
      if (!keyEl || keyEl.hasAttribute("hidden")) continue;
      const rowMirror = document.createElement(
        child.localName || child.tagName.toLowerCase(),
      );
      copyNonInteractiveAttributes(child, rowMirror);
      const keyMirror = buildInertMirrorNode(document, keyEl);
      if (keyMirror) {
        rowMirror.append(keyMirror);
        keyProbes.append(rowMirror);
        count++;
      }
    }
    const prevHasKeys = hasActiveKeys;
    hasActiveKeys = count > 0;
    if (!hasActiveKeys) {
      if (prevHasKeys && maxKeyNaturalPx !== 0) {
        maxKeyNaturalPx = 0;
        onRequirementChange?.();
        startMeasureDecision.invalidate();
        decision.invalidate();
      } else if (maxKeyNaturalPx === undefined) {
        maxKeyNaturalPx = 0;
      }
    } else if (!prevHasKeys && maxKeyNaturalPx === 0) {
      // Newly added keys must wait for ResizeObserver to report keyProbes'
      // real width instead of deciding prematurely from the empty-list `0`.
      maxKeyNaturalPx = undefined;
    }
  }

  function resolvedMaxKey(): number | undefined {
    if (!hasActiveKeys) return 0;
    return maxKeyNaturalPx;
  }

  function currentRequirement(): number | undefined {
    if (gapPx === undefined || valueMinPx === undefined) return undefined;
    const maxKey = resolvedMaxKey();
    if (maxKey === undefined) return undefined;
    return Math.ceil(Math.max(maxKey, valueMinPx));
  }

  function concludeStartMeasure(): void {
    if (disposed) return;
    if (gapPx === undefined || valueMinPx === undefined) return;
    const maxKey = resolvedMaxKey();
    if (maxKey === undefined) return;
    const nextStartMeasure = `${Math.ceil(Math.max(maxKey, valueMinPx))}px`;
    coordinator.publish(() => {
      const style = (element as Partial<HTMLElement>).style;
      const currentStart =
        style?.getPropertyValue(startMeasureProperty) || undefined;
      if (currentStart !== nextStartMeasure) {
        flushPendingMutations();
        setStyleProperty(element, startMeasureProperty, nextStartMeasure);
        discardOwnStyleMutations(element);
      }
    });
  }

  function conclude(): void {
    if (disposed) return;
    if (
      slotWidth === undefined ||
      gapPx === undefined ||
      valueMinPx === undefined ||
      slotWidth <= 0
    ) {
      return;
    }
    const maxKeyNatural = resolvedMaxKey();
    if (maxKeyNatural === undefined) return;

    let keyCeiling =
      ceilingRatio !== undefined && ceilingRatio > 0
        ? Math.min(1, ceilingRatio)
        : undefined;
    if (
      keyCeiling === undefined &&
      typeof view?.getComputedStyle === "function"
    ) {
      keyCeiling = parseKeyCeiling(
        view.getComputedStyle(element).getPropertyValue(keyCeilingProperty),
      );
    }
    keyCeiling ??= defaultKeyCeiling;

    const allowKeyWrap = element.getAttribute(keyWrapAttribute) === "allow";
    const ceiling = keyCeiling * slotWidth;
    const effectiveKeyWidth = allowKeyWrap
      ? Math.min(maxKeyNatural, ceiling)
      : maxKeyNatural;
    const requiredForAligned = effectiveKeyWidth + gapPx + valueMinPx;
    const fitsWithoutCrush =
      allowKeyWrap || maxKeyNatural <= ceiling + fitTolerance;
    const fitsAligned =
      fitsWithoutCrush && requiredForAligned <= slotWidth + fitTolerance;

    const nextLayout: PairsLayout = fitsAligned ? "aligned" : "stacked";
    const nextTrack = fitsAligned
      ? `${Math.ceil(effectiveKeyWidth)}px`
      : undefined;

    coordinator.publish(() => {
      if (element.getAttribute(pairsLayoutAttribute) !== nextLayout) {
        element.setAttribute(pairsLayoutAttribute, nextLayout);
      }
      const currentTrack =
        (element as Partial<HTMLElement>).style?.getPropertyValue(
          keyTrackProperty,
        ) || undefined;
      if (currentTrack !== nextTrack) {
        flushPendingMutations();
        setStyleProperty(element, keyTrackProperty, nextTrack);
        discardOwnStyleMutations(element);
      }
    });
  }

  const startMeasureDecision = coordinator.decide(concludeStartMeasure);
  const decision = coordinator.decide(conclude);

  syncKeyProbes();

  const stopGap = coordinator.measure(gapRow, (entry) => {
    const size = entry.contentBoxSize[0];
    if (!size) return;
    const rendered = size.inlineSize > 0 || size.blockSize > 0;
    const next = rendered ? size.inlineSize : undefined;
    if (next === gapPx) return;
    gapPx = next;
    onRequirementChange?.();
    startMeasureDecision.invalidate();
    decision.invalidate();
  });

  const stopValueMin = coordinator.measure(valueMinProbe, (entry) => {
    const size = entry.contentBoxSize[0];
    if (!size) return;
    const rendered = size.inlineSize > 0 || size.blockSize > 0;
    const next = rendered ? size.inlineSize : undefined;
    if (next === valueMinPx) return;
    valueMinPx = next;
    onRequirementChange?.();
    startMeasureDecision.invalidate();
    decision.invalidate();
  });

  const stopCeiling = coordinator.measure(ceilingProbe, (entry) => {
    const size = entry.contentBoxSize[0];
    if (!size) return;
    const rendered = size.inlineSize > 0 || size.blockSize > 0;
    const next = rendered ? size.inlineSize / ceilingProbeScale : undefined;
    if (next === ceilingRatio) return;
    ceilingRatio = next;
    decision.invalidate();
  });

  const stopKeys = coordinator.measure(keyProbes, (entry) => {
    const size = entry.borderBoxSize[0] ?? entry.contentBoxSize[0];
    if (!size) return;
    const rendered = size.inlineSize > 0 || size.blockSize > 0;
    const next = rendered ? size.inlineSize : hasActiveKeys ? undefined : 0;
    if (next === maxKeyNaturalPx) return;
    maxKeyNaturalPx = next;
    onRequirementChange?.();
    startMeasureDecision.invalidate();
    decision.invalidate();
  });

  const MutationObserverCtor =
    (view as (Window & typeof globalThis) | null)?.MutationObserver ??
    (typeof globalThis.MutationObserver === "function"
      ? globalThis.MutationObserver
      : undefined);

  if (typeof MutationObserverCtor === "function") {
    mo = new MutationObserverCtor((records) => {
      if (disposed) return;
      const { relevant, keysAffected } = classifyMutations(records);
      if (!relevant) return;
      if (keysAffected) {
        syncKeyProbes();
        onRequirementChange?.();
        startMeasureDecision.invalidate();
      }
      decision.invalidate();
    });
    mo.observe(element, {
      childList: true,
      characterData: true,
      subtree: true,
      attributes: true,
      attributeFilter: [keyWrapAttribute, "hidden", "class", "style"],
    });
  }

  function removeSlot(): void {
    slot?.stop();
    slot?.holder.remove();
    slot = undefined;
  }

  function placeSlot(own: number, depth: number): boolean {
    const below = Math.max(1, depth - own);
    const kept = slot?.below === below;
    if (!kept) {
      removeSlot();
      const holder = mechanical("slot");
      let target: Element = holder;
      for (let level = 1; level < below; level++) {
        const next = document.createElement("div");
        target.append(next);
        target = next;
      }
      const stop = coordinator.measure(target, (entry) => {
        const size = entry.contentBoxSize[0];
        if (!size) return;
        slotWidth = size.inlineSize;
        decision.invalidate();
      });
      slot = { holder, below, stop };
    }
    const { holder } = slot!;
    if (holder.parentElement !== element) element.append(holder);
    return !kept;
  }

  return {
    placeSlot,
    requirement: currentRequirement,
    refresh() {
      if (disposed) return;
      if (rulerHolder.parentElement !== element) element.append(rulerHolder);
      if (slot && slot.holder.parentElement !== element) {
        element.append(slot.holder);
      }
      syncKeyProbes();
      onRequirementChange?.();
      startMeasureDecision.invalidate();
      decision.invalidate();
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      startMeasureDecision.stop();
      decision.stop();
      mo?.disconnect();
      stopGap();
      stopValueMin();
      stopCeiling();
      stopKeys();
      removeSlot();
      rulerHolder.remove();
      element.removeAttribute(pairsLayoutAttribute);
      setStyleProperty(element, keyTrackProperty, undefined);
      setStyleProperty(element, startMeasureProperty, undefined);
    },
  };
}
