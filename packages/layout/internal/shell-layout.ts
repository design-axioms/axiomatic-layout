/**
 * Pure region-docking decision math for `Shell` (`1` / `2` / `2-outline` / `3`).
 *
 * @internal Owned by `shell.ts`; not exported from the package entry.
 */
import type { ShellRegionLayout, ShellRegionState } from "../index.ts";
import { fitTolerance } from "./switcher-coordinator.ts";

export interface ShellLayoutInput {
  readonly slotWidth: number;
  readonly proseMin: number;
  readonly navWidth: number;
  readonly outlineWidth: number;
  readonly gap: number;
  readonly hasPrimary: boolean;
  readonly hasSecondary: boolean;
  readonly userCollapsed: boolean;
}

export interface ShellLayoutDecision {
  readonly regions: ShellRegionLayout;
  readonly primaryState: ShellRegionState;
  readonly secondaryState: ShellRegionState;
  readonly canDockPrimary: boolean;
}

/**
 * Decides how many regions dock given the Shell's slot width, resolved track
 * metrics, rail presence, and user-collapsed state.
 */
export function shellRegionsFor(input: ShellLayoutInput): ShellLayoutDecision {
  const {
    slotWidth,
    proseMin,
    navWidth,
    outlineWidth,
    gap,
    hasPrimary,
    hasSecondary,
    userCollapsed,
  } = input;

  const canDockPrimary =
    hasPrimary && slotWidth + fitTolerance >= navWidth + proseMin + gap;
  const canDockBoth =
    canDockPrimary &&
    hasSecondary &&
    !userCollapsed &&
    slotWidth + fitTolerance >= navWidth + proseMin + outlineWidth + gap * 2;
  const dockPrimary = canDockPrimary && !userCollapsed;
  const canDockOutlineOnly =
    hasSecondary &&
    (!hasPrimary || userCollapsed) &&
    slotWidth + fitTolerance >= proseMin + outlineWidth + gap;

  if (canDockBoth) {
    return {
      regions: "3",
      primaryState: "docked",
      secondaryState: "docked",
      canDockPrimary,
    };
  }
  if (dockPrimary) {
    return {
      regions: "2",
      primaryState: "docked",
      secondaryState: "disclosed",
      canDockPrimary,
    };
  }
  if (canDockOutlineOnly) {
    return {
      regions: "2-outline",
      primaryState: "disclosed",
      secondaryState: "docked",
      canDockPrimary,
    };
  }
  return {
    regions: "1",
    primaryState: "disclosed",
    secondaryState: "disclosed",
    canDockPrimary,
  };
}
