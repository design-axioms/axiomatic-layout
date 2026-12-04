import {
  arrangementAttribute,
  type SwitcherCoordinator,
} from "../../documentation/components/source/switcher-coordinator.ts";

/** A live Switcher whose fit is measured from a separate starting row. */
export interface SwitcherRow {
  /** The starting row's width in px, once the browser has reported it. */
  readonly requirement: number | undefined;
  /** Whether the live Switcher is one row now. */
  readonly row: boolean;
}

/**
 * Registers `live` with the shared coordinator, which publishes one row or
 * one column. `live` contains a zero-height `.slot`. `startRow` holds the same
 * members under the same rules at the row's starting size, so its width does
 * not depend on the live arrangement or on how the live members are stretched.
 *
 * `changed` is called whenever the requirement or the arrangement changes.
 */
export function installSwitcherRow(
  live: HTMLElement,
  startRow: Element,
  coordinator: SwitcherCoordinator,
  changed: () => void,
): SwitcherRow {
  let requirement: number | undefined;
  const registration = coordinator.registerDerived({
    switcher: live,
    slot: live.querySelector(".slot")!,
    requirement: () => requirement,
  });
  // The starting row's width goes through the coordinator, so a decision it
  // changes is made in the same delivery, before the frame paints. A width
  // of zero means the row is not rendered; the arrangement is then kept.
  coordinator.measure(startRow, (entry) => {
    requirement = entry.contentBoxSize[0]?.inlineSize || undefined;
    registration.invalidate();
    changed();
  });
  new MutationObserver(changed).observe(live, {
    attributes: true,
    attributeFilter: [arrangementAttribute],
  });
  return {
    get requirement() {
      return requirement;
    },
    get row() {
      return live.getAttribute(arrangementAttribute) === "row";
    },
  };
}
