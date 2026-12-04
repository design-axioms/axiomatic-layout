/**
 * One of the page's experiments: its words, and how it describes itself. The
 * page reads the words each time it shows the experiment.
 */
export interface Experiment {
  /** Matches `data-experiment` on the elements that belong to it. */
  id: string;
  label: string;
  title: string;
  frame: string;
  tryIt: string;
  /** What is proposed, illustrative or left out. Shown with the experiment. */
  standing: string;
  /** The space its rows are offered at first, in ch. */
  startsAt: number;
  /**
   * Rewrites the experiment's captions from what the browser reports, given
   * the space its rows have. Returns one sentence about the two rows
   * together, or nothing while a size is still unreported.
   */
  describe(has: number): string | undefined;
}

/** What an experiment needs from the page to describe itself. */
export interface Page {
  /**
   * Names a box to report, while the page is being set up. The result reads
   * its latest inline size in ch, or nothing while the box is not rendered.
   * Reading a size sets nothing.
   */
  watch(target: Element): () => number | undefined;
  /** Converts a reported size in px to ch, to one decimal place. */
  ch(pixels: number): number;
  /** Asks the page to describe the current experiment again. */
  changed(): void;
  /**
   * Tells the page that an experiment's words changed, so it shows the
   * current experiment again.
   */
  reworded(): void;
}

/** Writes text only when it differs, so an unchanged caption costs nothing. */
export function write(target: Element, text: string): void {
  if (target.textContent !== text) target.textContent = text;
}

/** The element in `section` that shows the named caption. */
export function bound(section: Element, name: string): HTMLElement {
  return section.querySelector<HTMLElement>(`[data-bind="${name}"]`)!;
}

/** A length for a caption, such as `28ch`. */
export const shown = (ch: number): string => `${Math.round(ch * 10) / 10}ch`;
