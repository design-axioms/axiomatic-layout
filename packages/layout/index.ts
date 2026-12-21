import {
  groupAttribute,
  isRootKind,
  registerAuthoredComposition as register,
  type AuthoredComposition,
} from "./internal/authored-elements.ts";
import { bareTextPreview } from "./internal/probes.ts";

export type ShellRegionLayout = "1" | "2" | "2-outline" | "3";
export type ShellRegionState = "docked" | "disclosed";

export interface ShellChangeDetail {
  readonly regions: ShellRegionLayout;
  readonly collapsed: boolean;
  readonly primaryState: ShellRegionState;
  readonly secondaryState: ShellRegionState;
  readonly source: HTMLElement | null;
}

const axiomaticLayoutTag = "axiomatic-layout";

const structuralAttributeFilter = [
  "hidden",
  groupAttribute,
  "data-axm-allocation",
  "data-axm-max-columns",
  "data-axm-divider",
  "data-axm-enclosure",
  "data-axm-atom",
  "data-axm-pair-row",
  "data-axm-key-wrap",
  "data-axm-shell-region",
  "data-axm-shell-collapsed",
  "data-axm-inline",
  "data-axm-inline-mode",
  "data-axm-indent",
];

function isMechanicalNode(node: Node): boolean {
  return (
    node.nodeType === 1 && (node as Element).hasAttribute("data-axm-mechanical")
  );
}

function isAuthoredLayoutElement(el: Element): boolean {
  return (
    el.hasAttribute(groupAttribute) ||
    el.hasAttribute("data-axm-atom") ||
    el.hasAttribute("data-axm-pair-row") ||
    el.hasAttribute("data-axm-shell-region") ||
    el.hasAttribute("data-axm-inline")
  );
}

function isOwnedByBoundary(boundary: Element, target: Element): boolean {
  if (target.hasAttribute("data-axm-mechanical")) return false;
  if (target === boundary) return true;
  let cur: Element | null = target.parentElement;
  while (cur && cur !== boundary) {
    if (cur.hasAttribute("data-axm-mechanical")) return false;
    if (cur.tagName.toLowerCase() === axiomaticLayoutTag) return false;
    if (
      cur.hasAttribute("data-axm-atom") ||
      cur.hasAttribute("data-axm-shell-region")
    ) {
      return false;
    }
    cur = cur.parentElement;
  }
  return cur === boundary;
}

function isRelevantMutation(
  boundary: Element,
  record: MutationRecord,
): boolean {
  if (record.target.nodeType !== 1) return false;
  const target = record.target as Element;
  if (!isOwnedByBoundary(boundary, target)) return false;

  if (record.type === "attributes") {
    if (record.attributeName === "hidden") {
      return target !== boundary && isAuthoredLayoutElement(target);
    }
    return true;
  }

  if (record.type === "childList") {
    if (
      target !== boundary &&
      (target.hasAttribute("data-axm-atom") ||
        target.hasAttribute("data-axm-shell-region"))
    ) {
      return false;
    }
    for (const list of [record.addedNodes, record.removedNodes]) {
      for (const node of Array.from(list)) {
        if (node.nodeType === 8) continue; // ignore comment anchors
        if (isMechanicalNode(node)) continue;
        if (node.nodeType === 3 && bareTextPreview(node) === undefined) {
          continue; // ignore whitespace-only text nodes
        }
        return true;
      }
    }
  }
  return false;
}

const BaseElement: typeof HTMLElement =
  typeof globalThis.HTMLElement === "function"
    ? globalThis.HTMLElement
    : (class {} as typeof HTMLElement);

function resolveLayoutRoot(boundary: Element): HTMLElement | undefined {
  if (boundary.hasAttribute(groupAttribute)) {
    throw new Error(
      `<${axiomaticLayoutTag}> is a container boundary, not a group: place ${groupAttribute} on its single root child instead`,
    );
  }
  const elements: Element[] = [];
  for (const node of Array.from(boundary.childNodes)) {
    const bare = bareTextPreview(node);
    if (bare !== undefined) {
      throw new Error(
        `<${axiomaticLayoutTag}> takes a single root group (${groupAttribute}="Stack", "Shelf", "Switcher", "Grid", "Cluster", "PairList", "Shell" or "InlineSwitcher"), not text of its own: "${bare}"`,
      );
    }
    if (node.nodeType === 1) elements.push(node as Element);
  }
  if (elements.length === 0) return undefined;
  if (elements.length > 1) {
    throw new Error(
      `<${axiomaticLayoutTag}> takes a single root group (${groupAttribute}="Stack", "Shelf", "Switcher", "Grid", "Cluster", "PairList", "Shell" or "InlineSwitcher"), found ${elements.length} child elements`,
    );
  }
  const child = elements[0]!;
  if (!isRootKind(child)) {
    throw new Error(
      `<${axiomaticLayoutTag}> root child must be a group (${groupAttribute}="Stack", "Shelf", "Switcher", "Grid", "Cluster", "PairList", "Shell" or "InlineSwitcher"): <${child.tagName.toLowerCase()}>`,
    );
  }
  return child as HTMLElement;
}

/** Observe an application-owned group and its native actions. */
export function registerAuthoredComposition(root: HTMLElement): {
  /** Call after changing group membership or arrangement. */
  refresh(): void;
  /** Release the elements and remove the adapter's measurements. */
  dispose(): void;
} {
  return register(root);
}

/**
 * Declarative ownership boundary for an authored composition (`<axiomatic-layout>`).
 *
 * Styles itself as an inline-size container boundary (`display: block;
 * container-type: inline-size; min-inline-size: 0` in `@design-axioms/layout/style.css`),
 * registers its single root composition on `connectedCallback`, automatically
 * refreshes via a microtask-coalesced structural `MutationObserver` when
 * authored children, `[data-axm*]` attributes, or `[hidden]` toggles change
 * (ignoring `[data-axm-mechanical]` probes and nested `<axiomatic-layout>`
 * subtrees), and disposes everything on `disconnectedCallback`.
 *
 * Accepts either zero element children (idle until populated) or a single root
 * group (`data-axm="Stack" | "Shelf" | "Cluster" | "Switcher" | "Grid" | "PairList" | "Shell" | "InlineSwitcher"`).
 * Multiple element children, non-whitespace direct text, non-group single
 * children, or `data-axm` on `<axiomatic-layout>` itself throw before
 * mutating the DOM.
 */
export class AxiomaticLayout extends BaseElement {
  #registration: AuthoredComposition | undefined;
  #root: HTMLElement | undefined;
  #parseAbort: AbortController | undefined;
  #observer: MutationObserver | undefined;
  #refreshing = false;
  #refreshScheduled = false;

  #startObserver(): void {
    if (this.#observer || typeof globalThis.MutationObserver !== "function") {
      return;
    }
    const observer = new globalThis.MutationObserver((records) => {
      if (this.#refreshing || this.isConnected === false) return;
      for (const record of records) {
        if (isRelevantMutation(this, record)) {
          this.#scheduleRefresh();
          return;
        }
      }
    });
    observer.observe(this, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: structuralAttributeFilter,
    });
    this.#observer = observer;
  }

  #stopObserver(): void {
    this.#observer?.disconnect();
    this.#observer = undefined;
    this.#refreshScheduled = false;
  }

  #scheduleRefresh(): void {
    if (
      this.#refreshing ||
      this.#refreshScheduled ||
      this.isConnected === false
    ) {
      return;
    }
    this.#refreshScheduled = true;
    queueMicrotask(() => {
      if (!this.#refreshScheduled || this.isConnected === false) return;
      this.#refreshScheduled = false;
      this.refresh();
    });
  }

  connectedCallback(): void {
    if (this.isConnected === false) return;
    this.refresh();
    this.#startObserver();
    if (this.#registration) return;
    const doc = this.ownerDocument;
    if (
      doc &&
      doc.readyState === "loading" &&
      typeof doc.addEventListener === "function"
    ) {
      this.#parseAbort?.abort();
      const abort = new AbortController();
      this.#parseAbort = abort;
      doc.addEventListener(
        "DOMContentLoaded",
        () => {
          abort.abort();
          if (this.#parseAbort === abort) this.#parseAbort = undefined;
          if (this.isConnected !== false) this.refresh();
        },
        { once: true, signal: abort.signal },
      );
    }
  }

  disconnectedCallback(): void {
    this.#stopObserver();
    this.#parseAbort?.abort();
    this.#parseAbort = undefined;
    this.#registration?.dispose();
    this.#registration = undefined;
    this.#root = undefined;
  }

  /**
   * Re-reads the boundary's root composition and synchronizes its registration.
   * Structural mutations inside a connected `<axiomatic-layout>` trigger this
   * automatically in a coalesced microtask; calling `refresh()` directly forces
   * an immediate synchronous synchronization.
   */
  refresh(): void {
    if (this.isConnected === false) return;
    this.#refreshScheduled = false;
    this.#observer?.takeRecords();
    this.#refreshing = true;
    try {
      const nextRoot = resolveLayoutRoot(this);
      if (nextRoot === undefined) {
        this.#registration?.dispose();
        this.#registration = undefined;
        this.#root = undefined;
        return;
      }
      this.#parseAbort?.abort();
      this.#parseAbort = undefined;
      if (nextRoot === this.#root && this.#registration) {
        this.#registration.refresh();
        return;
      }
      this.#registration?.dispose();
      this.#registration = undefined;
      this.#root = undefined;
      this.#registration = register(nextRoot);
      this.#root = nextRoot;
    } finally {
      this.#observer?.takeRecords();
      this.#refreshing = false;
    }
  }
}

/**
 * Registers `<axiomatic-layout>` on the global `customElements` registry if
 * available and not already defined. Safe to call in SSR/Node environments
 * (returns `false` without throwing when `HTMLElement` or `customElements` is
 * unavailable).
 */
export function defineAxiomaticLayout(): boolean {
  const registry = globalThis.customElements;
  if (
    typeof globalThis.HTMLElement !== "function" ||
    !registry ||
    typeof registry.get !== "function" ||
    typeof registry.define !== "function"
  ) {
    return false;
  }
  if (!registry.get(axiomaticLayoutTag)) {
    registry.define(axiomaticLayoutTag, AxiomaticLayout);
  }
  return true;
}

defineAxiomaticLayout();

export {
  AxiomaticScroll,
  defineAxiomaticScroll,
  registerScrollable,
  type ScrollableRegistration,
  type ScrollAxis,
} from "./scroll.ts";
