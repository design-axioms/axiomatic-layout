import { registerScrollable as register } from "./internal/scrollable.ts";

export type ScrollAxis = "inline" | "block" | "both";

export interface ScrollableRegistration {
  /** Schedule a check after changes outside the scrollport. */
  refresh(): void;
  /** Release this registration and, for the last owner, its temporary stop. */
  dispose(): void;
}

/** Make an existing CSS scrollport keyboard reachable as needed. */
export function registerScrollable(
  element: HTMLElement,
): ScrollableRegistration {
  return register(element);
}

const BaseElement: typeof HTMLElement =
  typeof globalThis.HTMLElement === "function"
    ? globalThis.HTMLElement
    : (class {} as typeof HTMLElement);

export class AxiomaticScroll extends BaseElement {
  #registration: ScrollableRegistration | undefined;

  connectedCallback(): void {
    this.#registration ??= registerScrollable(this);
  }

  disconnectedCallback(): void {
    this.#registration?.dispose();
    this.#registration = undefined;
  }

  refresh(): void {
    this.#registration?.refresh();
  }
}

export function defineAxiomaticScroll(): boolean {
  const registry = globalThis.customElements;
  if (
    typeof globalThis.HTMLElement !== "function" ||
    typeof registry?.get !== "function" ||
    typeof registry.define !== "function"
  )
    return false;
  if (!registry.get("axiomatic-scroll"))
    registry.define("axiomatic-scroll", AxiomaticScroll);
  return true;
}

defineAxiomaticScroll();
