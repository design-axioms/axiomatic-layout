/**
 * Pure column-count arithmetic for `data-axm="Grid"`.
 *
 * Given N rendered members, a mode-independent equal-track width `itemWidth`,
 * an inline `gap`, and available `slot`, computes the largest orphan-free
 * balanced column count that fits without leaving a single-item orphan row
 * (when k > 1).
 *
 * Strictly monotone in `slot` for any fixed `(count, maxColumns, itemWidth, gap)`
 * and free of history or layout reads.
 *
 * @internal Shared by `authored-elements.ts` and unit tests.
 */
import { fitTolerance } from "./switcher-coordinator.ts";

export const gridColumnsAttribute = "data-axm-columns";
export const gridMaxColumnsAttribute = "data-axm-max-columns";
/** Maximum column count mapped by `primitives.css` (`data-axm-columns="1".."12"`). */
export const maxGridColumns = 12;

/**
 * Computes the balanced, orphan-free column count for a Grid.
 *
 * - `count <= 1` -> `1`
 * - `kFit` = largest integer in `[1..cap]` satisfying
 *   `k * itemWidth + (k - 1) * gap <= slot + k * fitTolerance`
 *   (scaling tolerance per track prevents 1/64px layout-unit noise from
 *   accumulating past `fitTolerance` when `k >= 5`).
 * - Starting from `kFit`, computes minimal row count `r = ceil(count / kFit)`
 *   and balanced `k = ceil(count / r)`. If `k > 1` leaves a single-item orphan
 *   row (`count % k === 1`), steps down to the largest `c < k` that does not
 *   leave a single-item orphan (`c === 1 || count % c !== 1`), then re-balances
 *   within its row count if a smaller `c` preserves the same rows without an
 *   orphan.
 *
 * Examples (uncapped):
 * - N = 3 -> 3, 1 (never 2+1)
 * - N = 4 -> 4, 2, 1 (never 3+1)
 * - N = 5 -> 5, 3, 1 (never 4+1 or 2+2+1)
 * - N = 6 -> 6, 3, 2, 1 (never 5+1 or 4+2)
 * - N = 7 -> 7, 4, 1 (never 3+3+1 or 2+2+2+1)
 * - N = 8 -> 8, 4, 3, 2, 1
 * - N = 9 -> 9, 5, 3, 1
 * - N = 10 -> 10, 5, 4, 2, 1
 * - N = 12 -> 12, 6, 4, 3, 2, 1
 */
export function gridColumnsFor(
  count: number,
  itemWidth: number,
  gap: number,
  slot: number,
  maxColumns?: number,
): number {
  if (!Number.isFinite(count) || count <= 1) return 1;
  const n = Math.floor(count);
  const cap =
    maxColumns !== undefined && Number.isFinite(maxColumns) && maxColumns >= 1
      ? Math.min(n, Math.floor(maxColumns), maxGridColumns)
      : Math.min(n, maxGridColumns);
  if (cap <= 1) return 1;

  const w = Math.max(0, Number.isFinite(itemWidth) ? itemWidth : 0);
  const g = Math.max(0, Number.isFinite(gap) ? gap : 0);
  const s = Math.max(0, Number.isFinite(slot) ? slot : 0);

  let kFit = 1;
  for (let k = cap; k >= 2; k--) {
    const required = k * w + (k - 1) * g;
    if (required <= s + k * fitTolerance) {
      kFit = k;
      break;
    }
  }

  return balancedOrphanFreeColumns(n, kFit);
}

/**
 * Given `n >= 2` items and capacity `kFit` (`1 <= kFit <= n`), returns the
 * largest orphan-free balanced column count `k <= kFit`.
 *
 * Strictly non-decreasing in `kFit` for any fixed `n`.
 */
export function balancedOrphanFreeColumns(n: number, kFit: number): number {
  if (n <= 1 || kFit <= 1) return 1;
  const fit = Math.min(n, Math.floor(kFit));
  // Candidate set: all orphan-free k in [1..n] that are minimal for their row
  // count `r = ceil(n / k)` (so e.g. for n=6, k=4 and k=5 have r=2 just like
  // k=3, so only k=3 is retained; for n=7, k=3 has 3+3+1 so it is excluded).
  // Picking the largest candidate <= fit is guaranteed monotone in `fit`.
  let best = 1;
  for (let k = 2; k <= fit; k++) {
    if (n % k === 1) continue;
    const rows = Math.ceil(n / k);
    const minForRows = Math.ceil(n / rows);
    if (minForRows === k) {
      best = k;
    }
  }
  return best;
}

/** Parses `data-axm-max-columns` (integer in `1..12` or undefined). */
export function parseMaxColumns(raw: string | null): number | undefined {
  if (raw === null || raw.trim() === "") return undefined;
  const parsed = Number.parseInt(raw.trim(), 10);
  if (
    !Number.isFinite(parsed) ||
    parsed < 1 ||
    parsed > maxGridColumns ||
    `${parsed}` !== raw.trim()
  ) {
    throw new Error(
      `A ${gridMaxColumnsAttribute} attribute must be an integer between 1 and ${maxGridColumns}, not "${raw}"`,
    );
  }
  return parsed;
}
