import {
  disclosingAttribute as stableDisclosingAttribute,
  installMore as stableInstallMore,
  partAttribute as stablePartAttribute,
} from "../more.ts";

/** @deprecated Import from `@design-axioms/layout/more` instead. */
export const partAttribute = stablePartAttribute;

/** @deprecated Import from `@design-axioms/layout/more` instead. */
export const disclosingAttribute = stableDisclosingAttribute;

/** @deprecated Import from `@design-axioms/layout/more` instead. */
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
  /**
   * Optional empty child of the row whose inline size is the space offered.
   * When omitted, More appends an inert `aria-hidden="true"` `<div>` to `row`
   * and removes it on disposal; supplied elements stay application-owned.
   */
  slot?: HTMLElement;
  /**
   * Optional child of the row holding two empty boxes, with the row's gap
   * between them. When omitted, More appends an inert `aria-hidden="true"`
   * measurement `<div>` to `row` and removes it on disposal; supplied elements
   * stay application-owned.
   */
  gapMeasure?: HTMLElement;
}

/** @deprecated Import from `@design-axioms/layout/more` instead. */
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

/** @deprecated Import from `@design-axioms/layout/more` instead. */
export interface More {
  /** Sets preferred members in authored order and refreshes the row. */
  mark(preferred: readonly boolean[]): void;
  /** Runs `callback` at the next publication boundary once the row is decided. */
  whenDecided(callback: () => void, signal?: AbortSignal): void;
  /** Restores members, removes attributes and signals, and stops observing. */
  dispose(): void;
}

/**
 * @deprecated Import from `@design-axioms/layout/more` instead.
 */
export function installMore(
  parts: RowParts,
  preferred: readonly boolean[] = parts.members.map(() => false),
): More {
  return stableInstallMore(parts, preferred);
}
