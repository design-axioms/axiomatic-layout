import { installMore as install } from "../internal/more.ts";

/** Attribute written on each row part while More is installed. */
export const partAttribute = "data-axiomatic-more";

/** Attribute present on the row while at least one rendered member is behind More. */
export const disclosingAttribute = "data-axiomatic-more-disclosing";

/** Structural elements supplied by the application for a single More row. */
export interface RowBaseParts {
  /** One line of members, then the trigger, then the panel or parking surface. */
  row: HTMLElement;
  /** A child of the row, after its members. Opens the panel or host chooser. */
  trigger: HTMLButtonElement;
  /**
   * The row's immediate members, in authored order. Each is a child of the
   * row or, when a previous arrangement left it there, of the panel or
   * parking surface. Their own boxes are measured.
   */
  members: readonly HTMLElement[];
  /** An empty child of the row. Its inline size is the space offered. */
  slot: HTMLElement;
  /** A child of the row holding two empty boxes, with the row's gap between them. */
  gapMeasure: HTMLElement;
}

/** Parts for a More row, with either its own popover panel or a non-popover inert parking surface. */
export type RowParts = RowBaseParts &
  (
    | {
        /** The row's own popover: a child of the row with a `popover` attribute. */
        panel: HTMLElement;
        parking?: never;
      }
    | {
        /**
         * A non-popover child of the row where overflowing members are parked:
         * laid out for measurement, hidden, and kept `inert` and
         * `aria-hidden="true"` while installed, for rows whose trigger opens a
         * separate application-owned chooser.
         */
        parking: HTMLElement;
        panel?: never;
      }
  );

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
 * Experimental: installs More onto an application-owned row using the shared
 * document coordinator and ownership ledger.
 */
export function installMore(
  parts: RowParts,
  preferred: readonly boolean[] = parts.members.map(() => false),
): More {
  return install(parts, preferred);
}
