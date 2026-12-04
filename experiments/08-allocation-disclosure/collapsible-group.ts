/**
 * One decision for one group in a Shelf: is the group in the row, or behind
 * its trigger?
 *
 * The group is in the row when the whole row, with the group expanded, fits
 * the space the Shelf is offered. Otherwise the group collapses. A row that
 * exactly fits is in the row. The decision compares two numbers and keeps no
 * history, so the same content and width give the same answer from either
 * direction.
 *
 * This is local to this experiment. Its rule differs from a Switcher's,
 * but both receive sizes and conclude through the document's shared
 * coordinator. The expanded-row specimen stays independent of the live
 * group's form; this adapter does not decide nested disclosure precedence.
 *
 * The decision is published as the `popover` attribute on the group's own
 * element, written only when the answer changes. CSS does the rest
 * (actions.css). No width is assigned and no control is moved.
 */
import {
  switcherCoordinator,
  type SwitcherCoordinator,
} from "../../documentation/components/source/switcher-coordinator.ts";

/**
 * Engines keep layout sizes in fixed-point units, so two boxes laid out from
 * the same content can report sizes a fraction of a pixel apart. This is the
 * Switcher coordinator's tolerance for the same comparison. It is not a dead
 * band: it does not depend on the current form.
 */
const fitTolerance = 1 / 16;

export interface CollapsibleGroupParts {
  /** The Shelf. Focus or a press inside it holds the group's form. */
  row: HTMLElement;
  /** The group's own element. It becomes the popover when collapsed. */
  group: HTMLElement;
  /**
   * Its inline size is the space the Shelf is offered. It must not depend on
   * the group's form.
   */
  slot: Element;
  /**
   * Its inline size is the width of the whole row with the group expanded,
   * laid out independently of the live row: a passive copy of the labels
   * under the same styles. A size of zero means it is not rendered.
   */
  expandedRow: Element;
}

/** Why the group is keeping a form that its row no longer calls for. */
export type Hold = "open" | "focus" | "press";

export interface CollapsibleGroup {
  /** Whether the group is behind its trigger now. */
  readonly collapsed: boolean;
  /** The expanded row's width in px, once the browser has reported it. */
  readonly rowNeeds: number | undefined;
  /**
   * Set while the row calls for the other form and someone is using the
   * group. The form changes when they finish.
   */
  readonly hold: Hold | undefined;
  dispose(): void;
}

/**
 * Starts deciding for one group. `changed` is called whenever something a
 * caption might describe has changed.
 *
 * While someone is using the row, the group keeps its form: while the panel
 * is open, while focus is in the row, and while a control is being pressed.
 * The row may scroll in the meantime. The decision is made again when that
 * ends, so a control is never taken from under a reader, and Escape always
 * returns to a trigger that is still there.
 */
export function installCollapsibleGroup(
  parts: CollapsibleGroupParts,
  changed: () => void,
  coordinator: SwitcherCoordinator = switcherCoordinator(
    parts.row.ownerDocument,
  ),
): CollapsibleGroup {
  const { row, group, slot, expandedRow } = parts;
  let offered: number | undefined;
  let needed: number | undefined;
  let pressing = false;

  const collapsed = () => group.hasAttribute("popover");
  /** Collapsed, in the row, or unknown while nothing is rendered. */
  const called = (): boolean | undefined =>
    offered === undefined || needed === undefined
      ? undefined
      : needed > offered + fitTolerance;
  const holding = (): Hold | undefined =>
    group.matches(":popover-open")
      ? "open"
      : row.contains(document.activeElement)
        ? "focus"
        : pressing
          ? "press"
          : undefined;

  function decide(): void {
    const collapse = called();
    if (collapse !== undefined && collapse !== collapsed() && !holding()) {
      if (collapse) group.setAttribute("popover", "auto");
      else group.removeAttribute("popover");
    }
    changed();
  }

  // Every report in a delivery is received before this decision concludes.
  // Both measured inputs remain independent of the group's current form.
  // If an enclosing decision can resize this slot, it carries the same
  // depth obligations as a nested Switcher's slot.
  const decision = coordinator.decide(decide);
  const stops = [
    coordinator.measure(slot, (entry) => {
      offered = entry.contentBoxSize[0]!.inlineSize || undefined;
      decision.invalidate();
    }),
    coordinator.measure(expandedRow, (entry) => {
      needed = entry.contentBoxSize[0]!.inlineSize || undefined;
      decision.invalidate();
    }),
  ];

  // Each way a hold ends. The decision reads the page's state when it runs,
  // so an end that turns out not to be one changes nothing.
  const events = new AbortController();
  const { signal } = events;
  const later = () => queueMicrotask(decision.invalidate);
  row.addEventListener(
    "focusout",
    (event) => {
      const next = event.relatedTarget;
      if (!(next instanceof Node && row.contains(next))) later();
    },
    { signal },
  );
  group.addEventListener("toggle", later, { signal });
  row.addEventListener(
    "pointerdown",
    (event) => {
      if (event.target instanceof Element && event.target.closest(".control"))
        pressing = true;
    },
    { signal },
  );
  for (const type of ["pointerup", "pointercancel"])
    document.addEventListener(
      type,
      () => {
        if (!pressing) return;
        pressing = false;
        later();
      },
      { signal, capture: true },
    );

  return {
    get collapsed() {
      return collapsed();
    },
    get rowNeeds() {
      return needed;
    },
    get hold() {
      const collapse = called();
      return collapse !== undefined && collapse !== collapsed()
        ? holding()
        : undefined;
    },
    dispose() {
      decision.stop();
      for (const stop of stops) stop();
      events.abort();
    },
  };
}
