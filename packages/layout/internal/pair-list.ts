/**
 * PairList: content-driven CSS Grid subgrid alignment vs. atomic 1-column
 * stack (D1 / D4).
 *
 * CSS-first SSR defaults lay out a safe 1-column stack before JavaScript runs.
 * Once registered, a zero-height `[data-axm-mechanical="slot"]` probe reports
 * available inline space, a `[data-axm-mechanical="ruler"]` probe reports
 * inline gap, `--axm-value-min-measure`, and `--axm-key-ceiling`, and each
 * live key element's border box is observed directly through the document's
 * shared `SwitcherCoordinator` `ResizeObserver`—with zero DOM cloning, zero
 * live inline-style mutation, and zero synchronous `getBoundingClientRect()`
 * forced reflows.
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
  /** Re-syncs observed live keys and re-attaches mechanical probes if moved. */
  refresh(): void;
  /** Stops observing and removes all mechanical probes and published attributes. */
  dispose(): void;
}

export interface PairListOptions {
  readonly element: HTMLElement;
  readonly coordinator: SwitcherCoordinator;
  readonly onRequirementChange?: () => void;
}

interface ObservedKey {
  inline: number | undefined;
  /** Whether this live key has reported a border-box size since registration. */
  reported: boolean;
  stop: (() => void) | undefined;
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
  let keyObservationPaused = false;
  let resumeKeyObservationRaf: number | undefined;
  const observedKeys = new Map<Element, ObservedKey>();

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

  function currentActiveKeyElements(): Set<Element> {
    const next = new Set<Element>();
    for (const child of Array.from(element.children)) {
      if (!child.hasAttribute(pairRowAttribute)) continue;
      if (child.hasAttribute("hidden")) continue;
      const keyEl = keyElementOf(child);
      if (!keyEl || keyEl.hasAttribute("hidden")) continue;
      next.add(keyEl);
    }
    return next;
  }

  function startObservingKey(keyEl: Element, obs: ObservedKey): void {
    if (obs.stop) return;
    obs.stop = coordinator.measure(
      keyEl,
      (entry) => {
        const size = entry.borderBoxSize[0] ?? entry.contentBoxSize[0];
        if (!size) return;
        const rendered = size.inlineSize > 0 || size.blockSize > 0;
        const next = rendered ? size.inlineSize : undefined;
        // If this key was only observed briefly to collect an initial report
        // while `aligned` + `key-wrap="allow"` is active, unobserve it again
        // immediately so subsequent slot resizes cannot create a shallower-target
        // ResizeObserver loop.
        if (keyObservationPaused) {
          obs.stop?.();
          obs.stop = undefined;
        }
        if (obs.reported && next === obs.inline) return;
        obs.reported = true;
        obs.inline = next;
        onRequirementChange?.();
        startMeasureDecision.invalidate();
        decision.invalidate();
      },
      { box: "border-box" },
    );
  }

  function cancelPendingResume(): void {
    if (resumeKeyObservationRaf === undefined) return;
    if (typeof view?.cancelAnimationFrame === "function") {
      view.cancelAnimationFrame(resumeKeyObservationRaf);
    }
    resumeKeyObservationRaf = undefined;
  }

  function setKeyObservationPaused(paused: boolean): void {
    if (keyObservationPaused === paused) return;
    keyObservationPaused = paused;
    cancelPendingResume();
    if (paused) {
      for (const obs of observedKeys.values()) {
        obs.stop?.();
        obs.stop = undefined;
      }
      return;
    }
    const resume = () => {
      resumeKeyObservationRaf = undefined;
      if (disposed || keyObservationPaused) return;
      for (const [keyEl, obs] of observedKeys) {
        startObservingKey(keyEl, obs);
      }
    };
    // Deferring re-observation to the next animation frame guarantees we never
    // call `ResizeObserver.observe(dt)` (depth `own + 2`) synchronously inside a
    // `slot` ResizeObserver delivery (depth `own + 3`), which WebKit reports as
    // `ResizeObserver loop completed with undelivered notifications`.
    if (typeof view?.requestAnimationFrame === "function") {
      resumeKeyObservationRaf = view.requestAnimationFrame(resume);
    } else {
      resume();
    }
  }

  function syncObservedKeys(): boolean {
    const active = currentActiveKeyElements();
    let changed = false;
    for (const [keyEl, obs] of observedKeys) {
      if (!active.has(keyEl)) {
        obs.stop?.();
        observedKeys.delete(keyEl);
        changed = true;
      }
    }
    for (const keyEl of active) {
      if (observedKeys.has(keyEl)) continue;
      const obs: ObservedKey = {
        inline: undefined,
        reported: false,
        stop: undefined,
      };
      if (!keyObservationPaused) startObservingKey(keyEl, obs);
      observedKeys.set(keyEl, obs);
      changed = true;
    }
    // If new keys were added while observation was paused (under `aligned` +
    // `key-wrap="allow"`), resume observation briefly so the newly added keys
    // report their sizes instead of stalling `resolvedMaxKey()`.
    if (keyObservationPaused && changed) {
      for (const [keyEl, obs] of observedKeys) {
        if (!obs.reported) startObservingKey(keyEl, obs);
      }
    }
    return changed;
  }

  function resolvedMaxKey(): number | undefined {
    if (observedKeys.size === 0) return 0;
    let max = 0;
    for (const obs of observedKeys.values()) {
      if (!obs.reported) return undefined;
      if (obs.inline !== undefined && obs.inline > max) max = obs.inline;
    }
    return max;
  }

  function currentRequirement(): number | undefined {
    if (gapPx === undefined || valueMinPx === undefined) return undefined;
    const maxKey = resolvedMaxKey();
    if (maxKey === undefined) return undefined;
    return Math.ceil(Math.max(maxKey, valueMinPx));
  }

  function resolveKeyCeiling(): number {
    if (ceilingRatio !== undefined && ceilingRatio > 0) {
      return Math.min(1, ceilingRatio);
    }
    if (typeof view?.getComputedStyle === "function") {
      return parseKeyCeiling(
        view.getComputedStyle(element).getPropertyValue(keyCeilingProperty),
      );
    }
    return defaultKeyCeiling;
  }

  function classifyMutations(records: readonly MutationRecord[]): {
    relevant: boolean;
    membershipChanged: boolean;
  } {
    let relevant = false;
    let membershipChanged = false;
    for (const record of records) {
      if (isMechanicalOnlyMutation(record)) continue;
      if (record.target === element) {
        if (record.type === "childList") {
          relevant = true;
          membershipChanged = true;
        } else if (
          record.type === "attributes" &&
          (record.attributeName === keyWrapAttribute ||
            record.attributeName === "style")
        ) {
          relevant = true;
        }
        continue;
      }
      if (
        record.target.nodeType === 1 &&
        record.target.parentNode === element &&
        (record.target as Element).hasAttribute(pairRowAttribute)
      ) {
        if (
          record.type === "childList" ||
          (record.type === "attributes" && record.attributeName === "hidden")
        ) {
          relevant = true;
          membershipChanged = true;
        }
        continue;
      }
      if (
        record.type === "attributes" &&
        record.attributeName === "hidden" &&
        record.target.nodeType === 1 &&
        record.target.parentNode?.nodeType === 1 &&
        record.target.parentNode.parentNode === element &&
        (record.target.parentNode as Element).hasAttribute(pairRowAttribute)
      ) {
        relevant = true;
        membershipChanged = true;
      }
    }
    return { relevant, membershipChanged };
  }

  function flushPendingMutations(): void {
    if (!mo) return;
    const pending = mo.takeRecords();
    if (pending.length === 0) return;
    const { membershipChanged } = classifyMutations(pending);
    if (membershipChanged) syncObservedKeys();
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
    const { membershipChanged } = classifyMutations(external);
    if (membershipChanged) syncObservedKeys();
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
    const maxKeyObserved = resolvedMaxKey();
    if (maxKeyObserved === undefined) return;

    const keyCeiling = resolveKeyCeiling();
    const allowKeyWrap = element.getAttribute(keyWrapAttribute) === "allow";
    const ceiling = keyCeiling * slotWidth;
    const effectiveKeyWidth = allowKeyWrap
      ? Math.min(maxKeyObserved, ceiling)
      : maxKeyObserved;
    const requiredForAligned = effectiveKeyWidth + gapPx + valueMinPx;
    const fitsWithoutCrush =
      allowKeyWrap || maxKeyObserved <= ceiling + fitTolerance;
    const fitsAligned =
      fitsWithoutCrush && requiredForAligned <= slotWidth + fitTolerance;

    const nextLayout: PairsLayout = fitsAligned ? "aligned" : "stacked";
    // Under `data-axm-key-wrap="allow"` in `aligned` mode, CSS Grid sizes the
    // key column with `fit-content(ceiling)`, so every slot width change can
    // directly resize a wrapped live `<dt>`. Because `<dt>` sits shallower than
    // the slot probe (`own + 2` vs `own + 3`), keeping `<dt>` observed while
    // `aligned` + `key-wrap="allow"` triggers a `ResizeObserver loop completed
    // with undelivered notifications` warning in WebKit/Blink on every 1px
    // resize—and would overwrite `obs.inline` with a clamped wrapped width.
    // Pausing live-key observation while `aligned` + `key-wrap="allow"` preserves
    // the unwrapped `obs.inline` widths and lets CSS Grid `fit-content(ceiling)`
    // wrap and unwrap keys smoothly with zero feedback loops; leaving that mode
    // schedules live re-observation on the next animation frame (and newly added
    // keys still report once).
    // Under `data-axm-key-wrap="allow"`, publish the ceiling cap as a `<length>`
    // so CSS Grid `fit-content(var(--axm-pair-key-track))` caps long keys at
    // `ceiling` while letting keys unwrap smoothly to their true natural width
    // as the slot widens (even if initially observed while clamped in stacked mode).
    const nextTrack = !fitsAligned
      ? undefined
      : allowKeyWrap
        ? `${Math.ceil(ceiling)}px`
        : `${Math.ceil(effectiveKeyWidth)}px`;

    setKeyObservationPaused(fitsAligned && allowKeyWrap);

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

  // Build ruler with gap, value-min, and ceiling probes.
  const rulerHolder = mechanical("ruler");
  const gapRow = document.createElement("div");
  gapRow.append(document.createElement("div"), document.createElement("div"));
  const valueMinProbe = document.createElement("div");
  valueMinProbe.setAttribute("data-axm-ruler", "value-min");
  const ceilingProbe = document.createElement("div");
  ceilingProbe.setAttribute("data-axm-ruler", "ceiling");
  rulerHolder.append(gapRow, valueMinProbe, ceilingProbe);
  element.append(rulerHolder);

  syncObservedKeys();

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

  const MutationObserverCtor =
    (view as (Window & typeof globalThis) | null)?.MutationObserver ??
    (typeof globalThis.MutationObserver === "function"
      ? globalThis.MutationObserver
      : undefined);

  if (typeof MutationObserverCtor === "function") {
    mo = new MutationObserverCtor((records) => {
      if (disposed) return;
      const { relevant, membershipChanged } = classifyMutations(records);
      if (!relevant) return;
      if (membershipChanged) {
        syncObservedKeys();
        onRequirementChange?.();
        startMeasureDecision.invalidate();
      }
      decision.invalidate();
    });
    mo.observe(element, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: [keyWrapAttribute, "hidden", "style"],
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
      syncObservedKeys();
      onRequirementChange?.();
      startMeasureDecision.invalidate();
      decision.invalidate();
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      cancelPendingResume();
      startMeasureDecision.stop();
      decision.stop();
      mo?.disconnect();
      stopGap();
      stopValueMin();
      stopCeiling();
      for (const obs of observedKeys.values()) obs.stop?.();
      observedKeys.clear();
      removeSlot();
      rulerHolder.remove();
      element.removeAttribute(pairsLayoutAttribute);
      setStyleProperty(element, keyTrackProperty, undefined);
      setStyleProperty(element, startMeasureProperty, undefined);
    },
  };
}
