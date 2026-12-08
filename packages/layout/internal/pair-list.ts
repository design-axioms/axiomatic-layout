/**
 * PairList: content-driven CSS Grid subgrid alignment vs. atomic 1-column
 * stack (D1 / D4).
 *
 * CSS-first SSR defaults lay out a safe 1-column stack before JavaScript runs.
 * Once registered, a zero-height `[data-axm-mechanical="slot"]` probe reports
 * available inline space and a `[data-axm-mechanical="ruler"]` probe reports
 * inline gap, `--axm-value-min-measure`, `--axm-key-ceiling`, and font metrics
 * through the document's shared `SwitcherCoordinator`.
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
  /** Invalidates cached key measurements and re-attaches probes if moved. */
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

function measureElementNaturalWidth(
  element: Element,
  beforeStyleWrite?: () => void,
  afterStyleWrite?: () => void,
): number {
  const rectFn = (element as Partial<HTMLElement>).getBoundingClientRect;
  if (typeof rectFn !== "function") return 0;
  const style = (element as Partial<HTMLElement>).style;
  if (!style) return rectFn.call(element).width;

  const prevStyleAttr = element.getAttribute("style");
  beforeStyleWrite?.();
  try {
    style.setProperty("white-space", "nowrap", "important");
    style.setProperty("inline-size", "max-content", "important");
    style.setProperty("max-inline-size", "none", "important");
    return rectFn.call(element).width;
  } finally {
    if (prevStyleAttr === null) element.removeAttribute("style");
    else element.setAttribute("style", prevStyleAttr);
    afterStyleWrite?.();
  }
}

function isMechanicalOnlyMutation(record: MutationRecord): boolean {
  if (record.type !== "childList") return false;
  for (const node of Array.from(record.addedNodes)) {
    if (
      node.nodeType !== 1 ||
      !(node as Element).hasAttribute(mechanicalAttribute)
    )
      return false;
  }
  for (const node of Array.from(record.removedNodes)) {
    if (
      node.nodeType !== 1 ||
      !(node as Element).hasAttribute(mechanicalAttribute)
    )
      return false;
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
  let fontProbePx: number | undefined;
  let cachedMaxKeyNatural = 0;
  let cachedFontSignature = "";
  let keyCacheDirty = true;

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

  function currentFontSignature(): string {
    if (typeof view?.getComputedStyle !== "function") return "";
    const cs = view.getComputedStyle(element);
    return `${cs.fontSize}|${cs.fontFamily}|${cs.fontWeight}|${cs.letterSpacing}`;
  }

  function classifyMutations(records: readonly MutationRecord[]): {
    relevant: boolean;
    keysAffected: boolean;
  } {
    let relevant = false;
    let keysAffected = false;
    for (const record of records) {
      if (isMechanicalOnlyMutation(record)) continue;
      relevant = true;
      if (
        record.type === "attributes" &&
        record.target === element &&
        record.attributeName === keyWrapAttribute
      ) {
        continue;
      }
      keysAffected = true;
    }
    return { relevant, keysAffected };
  }

  function flushPendingMutations(): void {
    if (!mo) return;
    const pending = mo.takeRecords();
    if (pending.length === 0) return;
    const { keysAffected } = classifyMutations(pending);
    if (keysAffected) keyCacheDirty = true;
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
    if (keysAffected) keyCacheDirty = true;
  }

  function measureMaxKeyNatural(fontSignature: string): number {
    if (!keyCacheDirty && cachedFontSignature === fontSignature) {
      return cachedMaxKeyNatural;
    }
    let max = 0;
    for (const child of Array.from(element.children)) {
      if (!child.hasAttribute(pairRowAttribute)) continue;
      if (child.hasAttribute("hidden")) continue;
      const keyEl = keyElementOf(child);
      if (!keyEl || keyEl.hasAttribute("hidden")) continue;
      const width = measureElementNaturalWidth(
        keyEl,
        flushPendingMutations,
        () => discardOwnStyleMutations(keyEl),
      );
      if (width > max) max = width;
    }
    cachedMaxKeyNatural = max;
    cachedFontSignature = fontSignature;
    keyCacheDirty = false;
    return max;
  }

  function currentRequirement(): number | undefined {
    if (gapPx === undefined || valueMinPx === undefined) return undefined;
    const maxKey = measureMaxKeyNatural(currentFontSignature());
    return Math.ceil(Math.max(maxKey, valueMinPx));
  }

  function concludeStartMeasure(): void {
    if (disposed) return;
    if (gapPx === undefined || valueMinPx === undefined) return;
    const maxKey = measureMaxKeyNatural(currentFontSignature());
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

    const cs =
      typeof view?.getComputedStyle === "function"
        ? view.getComputedStyle(element)
        : undefined;

    let keyCeiling =
      ceilingRatio !== undefined && ceilingRatio > 0
        ? Math.min(1, ceilingRatio)
        : undefined;
    if (keyCeiling === undefined && cs) {
      keyCeiling = parseKeyCeiling(cs.getPropertyValue(keyCeilingProperty));
    }
    keyCeiling ??= defaultKeyCeiling;

    const fontSignature = cs
      ? `${cs.fontSize}|${cs.fontFamily}|${cs.fontWeight}|${cs.letterSpacing}`
      : "";

    const maxKeyNatural = measureMaxKeyNatural(fontSignature);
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

  // Build ruler with gap, value-min, ceiling, and font probes.
  const rulerHolder = mechanical("ruler");
  const gapRow = document.createElement("div");
  gapRow.append(document.createElement("div"), document.createElement("div"));
  const valueMinProbe = document.createElement("div");
  valueMinProbe.setAttribute("data-axm-ruler", "value-min");
  const ceilingProbe = document.createElement("div");
  ceilingProbe.setAttribute("data-axm-ruler", "ceiling");
  const fontProbe = document.createElement("div");
  fontProbe.setAttribute("data-axm-ruler", "font");
  rulerHolder.append(gapRow, valueMinProbe, ceilingProbe, fontProbe);
  element.append(rulerHolder);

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

  const stopFont = coordinator.measure(fontProbe, (entry) => {
    const size = entry.contentBoxSize[0];
    if (!size) return;
    const rendered = size.inlineSize > 0 || size.blockSize > 0;
    const next = rendered ? size.inlineSize : undefined;
    if (next === fontProbePx) return;
    fontProbePx = next;
    keyCacheDirty = true;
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
        keyCacheDirty = true;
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

  let fontAbort: AbortController | undefined;
  const fonts = (document as Document & { fonts?: FontFaceSet }).fonts;
  if (fonts && typeof fonts.addEventListener === "function") {
    fontAbort = new AbortController();
    fonts.addEventListener(
      "loadingdone",
      () => {
        if (disposed) return;
        keyCacheDirty = true;
        onRequirementChange?.();
        startMeasureDecision.invalidate();
        decision.invalidate();
      },
      { signal: fontAbort.signal },
    );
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
      keyCacheDirty = true;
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
      fontAbort?.abort();
      stopGap();
      stopValueMin();
      stopCeiling();
      stopFont();
      removeSlot();
      rulerHolder.remove();
      element.removeAttribute(pairsLayoutAttribute);
      setStyleProperty(element, keyTrackProperty, undefined);
      setStyleProperty(element, startMeasureProperty, undefined);
    },
  };
}
