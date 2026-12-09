import { installInline as install } from "./internal/inline.ts";

/** Sizing and measurement mode for {@link installInline}. */
export type InlineMode = "proportional" | "monospace";

/** Report for one `[data-axm-inline="group"]` after an inline layout pass. */
export interface InlineGroupReport {
  readonly element: HTMLElement;
  readonly label: string;
  readonly state: "flat" | "break";
  readonly flatWidth: number;
  readonly suffixBeforeBreak: number;
  readonly lineX: number;
}

/** Summary report emitted after an {@link installInline} layout pass. */
export interface InlineReport {
  readonly mode: InlineMode;
  readonly availableWidth: number;
  readonly rootFlatWidth: number;
  readonly groups: readonly InlineGroupReport[];
  readonly columns?: number | undefined;
}

/** Options configuring {@link installInline}. */
export interface InlineOptions {
  readonly mode?: InlineMode | undefined;
  readonly lines?: readonly HTMLElement[] | undefined;
  readonly observeTargets?: readonly HTMLElement[] | undefined;
  readonly availableWidth?:
    | ((
        line: HTMLElement,
        rootInnerWidth: number,
        ch: number,
      ) => number | undefined)
    | undefined;
  readonly ignoreElement?: ((element: Element) => boolean) | undefined;
  readonly onUpdate?: ((report: InlineReport) => void) | undefined;
}

/** Controller returned by {@link installInline}. */
export interface InlineRegistration {
  /** Invalidates cached measurements, re-scans structure, and re-layouts. */
  refresh(): void;
  /** Removes owned attributes, probes, observers, and font listeners. */
  dispose(): void;
}

/**
 * Installs adaptive Wadler-Lindig inline group breaking onto `root`.
 *
 * Uses the document's shared `ResizeObserver` coordinator and element ownership
 * ledger (`claims.ts`), supporting both `"proportional"` (`Range` flat-width
 * caching) and `"monospace"` (`100ch` mechanical ruler + UTF-16 column counting)
 * modes.
 */
export function installInline(
  root: HTMLElement,
  options?: InlineOptions,
): InlineRegistration {
  return install(root, options);
}
