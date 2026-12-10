import {
  disclosingAttribute as moreDisclosingAttribute,
  installMore as install,
  partAttribute as morePartAttribute,
} from "./internal/more.ts";

/** Attribute written on each row part while More is installed. */
export const partAttribute = morePartAttribute;

/** Attribute present on the row while at least one rendered member is behind More. */
export const disclosingAttribute = moreDisclosingAttribute;

/** Structural elements supplied by the application for a single More row. */
export interface RowParts {
  /** One line of members, then the trigger, then the popover panel. */
  row: HTMLElement;
  /** A child of the row, after its members. Opens the native popover panel. */
  trigger: HTMLButtonElement;
  /** The row's own popover: a child of the row with a `popover` attribute. */
  panel: HTMLElement;
  /**
   * The row's immediate members, in authored order. Each is a child of the
   * row or, when a previous arrangement left it there, of the panel. Their
   * own boxes are measured.
   */
  members: readonly HTMLElement[];
  /**
   * Optional empty child of the row whose inline size is the space offered.
   * When omitted, More appends an inert `aria-hidden="true"` box (`<li>`
   * inside `<ul>`/`<ol>`/`<menu>`, `<div>` otherwise) to `row` and removes it
   * on disposal; supplied elements stay application-owned.
   */
  slot?: HTMLElement;
  /**
   * Optional child of the row holding two empty boxes, with the row's gap
   * between them. When omitted, More appends an inert `aria-hidden="true"`
   * measurement box to `row` and removes it on disposal; supplied elements
   * stay application-owned.
   */
  gapMeasure?: HTMLElement;
}

/** Installed More controller for one application-owned row. */
export interface More {
  /** Sets preferred members in authored order and refreshes the row. */
  mark(preferred: readonly boolean[]): void;
  /** Runs `callback` at the next publication boundary once the row is decided. */
  whenDecided(callback: () => void, signal?: AbortSignal): void;
  /** Restores members, removes attributes and signals, and stops observing. */
  dispose(): void;
}

/**
 * Installs More onto an application-owned row using the shared document
 * coordinator, ownership ledger, and container-depth registry.
 */
export function installMore(
  parts: RowParts,
  preferred: readonly boolean[] = parts.members.map(() => false),
): More {
  return install(parts, preferred);
}
