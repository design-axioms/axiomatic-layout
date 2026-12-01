/**
 * Which of a row's members go behind More, for the space the row is offered.
 *
 * The row is one line of natural-width members with one gap between them. If
 * every member fits, all of them are in the row and More takes no room.
 * Otherwise More is in the row, and each member is tried beside it:
 * preferred members first, then the rest, each group in authored order. A
 * member joins the row if it fits beside More and those already admitted.
 * One that does not fit goes behind More, and the next is still tried.
 *
 * So a preference is soft. Nothing is guaranteed a place, the rule does not
 * look for the largest set that fits, and a wider space can replace one
 * member with another: with a preferred member that just misses, a later
 * unpreferred one can take the room, and lose it again when the space grows
 * enough for the preferred one.
 *
 * A member that is in use keeps the surface it is on ({@link Retained}), and
 * the others are admitted around it by the same rule. That is the only
 * history here: without a retained member the answer is a function of the
 * sizes alone.
 *
 * Everything here is arithmetic over sizes the row already holds. Members
 * are numbered in authored order, and every list of them is in that order.
 *
 * @internal More's selection; not exported from the package entry.
 */
import { fitTolerance } from "./switcher-coordinator.ts";

/** What each part of a row needs, in px, wherever it is shown now. */
export interface Requirements {
  /**
   * Each member's border-box inline size, or `undefined` for a member that
   * is not rendered. A rendered member with nothing in it needs `0` and
   * still takes its gap; a member that is not rendered takes neither, and
   * is never chosen for either surface.
   */
  readonly members: readonly (number | undefined)[];
  readonly gap: number;
  /** The More trigger's border-box inline size. */
  readonly trigger: number;
}

/** Where a member is shown: in the row, or in the panel behind More. */
export type Surface = "row" | "panel";

/** A member that keeps its surface whatever the width says. */
export interface Retained {
  readonly member: number;
  readonly on: Surface;
}

/**
 * Whether a row needing this much fits the space offered. Equality fits,
 * with the coordinator's slack for two boxes laid out a layout unit apart.
 * The slack does not depend on what is shown now, so it is not a dead band.
 */
export const fits = (needs: number, offered: number): boolean =>
  needs <= offered + fitTolerance;

/** The width of a row holding these members, with or without More. */
export function rowNeeds(
  inline: readonly number[],
  trigger: boolean,
  sizes: Requirements,
): number {
  const boxes = inline.length + Number(trigger);
  return (
    inline.reduce((sum, member) => sum + (sizes.members[member] ?? 0), 0) +
    (trigger ? sizes.trigger : 0) +
    Math.max(0, boxes - 1) * sizes.gap
  );
}

/**
 * The rendered members that go behind More, in authored order. More is in
 * the row exactly when this is not empty.
 *
 * A retained member is not tried. Kept in the row, it takes its width and
 * its gap before anything else is admitted, even when that leaves no room
 * and the row scrolls. Kept in the panel, it takes no room and keeps More
 * in the row. Retention therefore outranks a preference.
 */
export function admit(
  offered: number,
  sizes: Requirements,
  preferred: readonly boolean[],
  retained?: Retained,
): number[] {
  const rendered = sizes.members.flatMap((size, member) =>
    size === undefined ? [] : [member],
  );
  // A member that is not rendered cannot be in use.
  const kept =
    retained && rendered.includes(retained.member) ? retained : undefined;

  if (kept?.on !== "panel" && fits(rowNeeds(rendered, false, sizes), offered))
    return [];

  const inline = kept?.on === "row" ? [kept.member] : [];
  const behind = kept?.on === "panel" ? [kept.member] : [];
  const others = rendered.filter((member) => member !== kept?.member);
  for (const member of [
    ...others.filter((member) => preferred[member]),
    ...others.filter((member) => !preferred[member]),
  ])
    (fits(rowNeeds([...inline, member], true, sizes), offered)
      ? inline
      : behind
    ).push(member);
  return behind.sort((a, b) => a - b);
}
