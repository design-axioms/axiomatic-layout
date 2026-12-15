import {
  groupAttribute,
  isRootKind,
  registerAuthoredComposition as register,
  type AuthoredComposition,
} from "./internal/authored-elements.ts";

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
    if (node.nodeType === 3 && /[^ \t\n\r\f]/.test(node.nodeValue ?? "")) {
      throw new Error(
        `<${axiomaticLayoutTag}> takes a single root group (${groupAttribute}="Stack", "Shelf", "Switcher", "Grid", "Lead", "Cluster", "RowList", "PairList", "Shell" or "InlineSwitcher"), not text of its own: "${(node.nodeValue ?? "").trim().slice(0, 40)}"`,
      );
    }
    if (node.nodeType === 1) elements.push(node as Element);
  }
  if (elements.length === 0) return undefined;
  if (elements.length > 1) {
    throw new Error(
      `<${axiomaticLayoutTag}> takes a single root group (${groupAttribute}="Stack", "Shelf", "Switcher", "Grid", "Lead", "Cluster", "RowList", "PairList", "Shell" or "InlineSwitcher"), found ${elements.length} child elements`,
    );
  }
  const child = elements[0]!;
  if (!isRootKind(child)) {
    throw new Error(
      `<${axiomaticLayoutTag}> root child must be a group (${groupAttribute}="Stack", "Shelf", "Switcher", "Grid", "Lead", "Cluster", "RowList", "PairList", "Shell" or "InlineSwitcher"): <${child.tagName.toLowerCase()}>`,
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
 * registers its single root composition on `connectedCallback`, and disposes
 * that registration on `disconnectedCallback`.
 *
 * Accepts either zero element children (idle until populated and `refresh()`
 * is called) or a single root group (`data-axm="Stack" | "Shelf" | "Switcher" | "PairList" | "Shell" | "InlineSwitcher"`).
 * Multiple element children, non-whitespace direct text, non-group single
 * children, or `data-axm` on `<axiomatic-layout>` itself throw before
 * mutating the DOM.
 */
export class AxiomaticLayout extends BaseElement {
  #registration: AuthoredComposition | undefined;
  #root: HTMLElement | undefined;
  #parseAbort: AbortController | undefined;

  connectedCallback(): void {
    if (this.isConnected === false) return;
    this.refresh();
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
    this.#parseAbort?.abort();
    this.#parseAbort = undefined;
    this.#registration?.dispose();
    this.#registration = undefined;
    this.#root = undefined;
  }

  /**
   * Re-reads the boundary's root composition and synchronizes its registration.
   * Call after populating an empty boundary, replacing its root child, or
   * changing membership inside the existing root group.
   */
  refresh(): void {
    if (this.isConnected === false) return;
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
