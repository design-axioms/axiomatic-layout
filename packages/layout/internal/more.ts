/**
 * More: one row of application-owned native actions, with the ones that do
 * not fit behind one native popover.
 *
 * The application supplies the row's parts ({@link RowParts}) and keeps every
 * element, listener and value. A member is a native link or button, or a
 * natural-size group of them, and it is the same element in the row and in
 * the panel. More decides one thing: which of those two parents each
 * immediate member has. CSS does the rest (`more.css`): every width, the
 * gap, scrolling, whether the trigger shows and where the panel opens.
 *
 * This is a behavior beside the primitives, not one of them. A Switcher
 * changes arrangement without changing any element's parent. More changes
 * parents, so it owns the continuity of what it moves.
 *
 * ## The decision
 *
 * The row is one decision in the document's shared flow
 * (`switcher-coordinator.ts`). The browser reports the space offered, the
 * gap and the border box of each real member and of the real trigger through
 * the coordinator's one observer. Every report in a delivery is recorded,
 * and then the row concludes once. It reads no layout.
 *
 * 1. **A press pauses the row.** While a pointer press, a native drag or a
 *    held Space that began in a member or on the trigger is unfinished,
 *    nothing moves. The current width and focus apply when it completes or
 *    is cancelled (`more-interaction.ts`).
 * 2. **The width chooses** (`more-admission.ts`): every member if all fit;
 *    otherwise More, then preferred members, then the rest, each admitted if
 *    it fits and skipped if not.
 * 3. **The member that contains focus keeps its surface**, the row or the
 *    panel, and the others are admitted around it. Focus anywhere inside a
 *    group retains that whole member. Opening the panel retains nothing.
 * 4. **Only members whose surface changes are moved**, and each keeps
 *    authored order among the members of its surface. A member that stays is
 *    never re-inserted.
 * 5. **More going away is finished natively**: focus that was on the
 *    trigger continues to a member that returned, and a panel left open with
 *    nothing to show is closed.
 *
 * Under 3, the focused member never changes parent while More is installed,
 * so no conclusion re-focuses a control it moved. Only disposal does. The
 * writer holds to that even when application code moves focus part-way
 * through a decision's moves.
 *
 * ## What the reports rely on
 *
 * - A member keeps one natural `max-content` border box in the row and in the
 *   closed panel, and the trigger keeps one border box on every surface.
 *   `more.css` keeps them laid out when they are not seen. While the popover
 *   panel is open (`:popover-open`), members may stretch across the vertical
 *   menu and wrap or unwrap their labels; positive ResizeObserver reports for
 *   already-measured members inside the open panel are ignored so open-panel
 *   presentation cannot corrupt cached row widths, and closed-panel members
 *   are re-observed when the panel closes to pick up any label or font change
 *   that occurred while open. A member whose size depends on its container in
 *   the row or closed panel is outside this contract, and nothing diagnoses it.
 * - A member is **rendered** when the browser has reported a box for it.
 *   For an action, a native link or button, that is its own border box. A
 *   group can be rendered with nothing in it, and then its own box is 0×0,
 *   which is also all the browser reports for `display: none`. So each
 *   group is given one inert child, its rendered signal ({@link signalRole}),
 *   as the authored adapter gives a group a ruler. The signal has a box
 *   exactly while the group does. Its own geometry adds no size; application
 *   child selectors still see it, as described under Ownership below.
 *   A rendered group with nothing in it needs no width, takes its gap and
 *   moves like any member.
 * - A member with no such report is **not rendered**: it takes no width and
 *   no gap, is never moved and is never focused, and the row keeps deciding
 *   for the others. That covers a member hidden since before it was
 *   observed, for which the browser need not send an initial report. Its
 *   absence is evidence only once the row's own boxes have reported: they
 *   are no deeper in the tree than any member or signal, and the browser
 *   reports them no earlier, so by then every box that was rendered when
 *   the row was installed has been reported.
 * - Until then, with the slot, the gap measure or the trigger unreported,
 *   the row is **unknown**: nothing is decided and nothing moves.
 * - An action that is rendered with no size at all cannot be told from a
 *   hidden one, and takes no gap. The authored adapter's atoms have the
 *   same limit.
 * - A member whose parent is neither the row nor the panel is **absent**:
 *   the application removed it or put it elsewhere. It is treated as not
 *   rendered, and it is never brought back.
 * - The slot's width is the space offered, whatever the row holds.
 * - Where a decision around this row can change that space, the slot sits
 *   deeper in the tree than every box whose report can change that
 *   decision, as a nested Switcher's slot does. A row with no decision
 *   around it has no such obligation. What an enclosing decision counts this
 *   row as is its own contract and is not settled here.
 *
 * ## Ownership
 *
 * While installed, More arranges the children of the row and of the panel.
 * The application owns everything inside a member, and must not place
 * members, the trigger or the panel itself: a framework that reconciles the
 * row's children would undo More's moves. The member list is fixed for an
 * installation. To change it, dispose and install again.
 *
 * The one thing More adds inside a member is a group's rendered signal: an
 * appended, inert `div` that takes no room. Like the authored adapter's
 * boxes it counts for `:empty` and `:last-child`, and the group must accept
 * a `div` child. If the application replaces a group's children wholesale,
 * the signal is put back at the row's next decision. A same-task `mark()`
 * still uses the last attached reports synchronously. If a detached report
 * has arrived, its zero box cannot distinguish an empty group from a hidden
 * one: the signal's observation restarts and the row waits for a fresh
 * attached report before deciding. The application need not retain the
 * signal during replacement.
 *
 * Those claims are recorded with the authored adapter's (`claims.ts`), so
 * the two refuse each other's elements in either order of registration.
 * A member may be the outermost group of an authored composition: that
 * composition arranges inside the member, and More places it.
 *
 * ## Application code that runs during a decision
 *
 * Moving an element, `focus()` and `hidePopover()` can run application code
 * synchronously. Each is made at the coordinator's native publication
 * boundary, so that code may call {@link More.mark}, {@link More.dispose},
 * or another registration's `refresh()`, and each finishes before it
 * returns. If it made this row decide again, the newer decision has already
 * answered from current state, and the one that was interrupted stops.
 * What {@link More.whenDecided} calls is application code too, and it is
 * called at that boundary, after the decision's last write.
 *
 * ## When the row is decided
 *
 * The row is **decided** while the surface each member is on is the row's
 * answer to everything it holds now: its marks, its reports and where focus
 * is. That begins when a decision has been written in full, and it ends
 * when an input next changes. It is not a statement that a member moved: a
 * decision that moves nothing decides the row as much as one that moves
 * every member.
 *
 * A row that has been asked and has not answered is not decided. That is a
 * row that is unknown, a row whose decision is due later in the delivery it
 * joined, and a row whose focus has moved since its last decision, until
 * the decision that follows the move. A decision that a newer one
 * interrupted answers nothing: the newer one does.
 *
 * A row that a press pauses is not decided either, whether or not anything
 * has been asked of it since. The pause is there so that the browser's own
 * activation finishes on a page nothing has disturbed, and what continues
 * from a decision is application code that usually moves focus. The row
 * decides when the press completes, and that decision is the answer.
 *
 * {@link More.whenDecided} continues application code from that state. The
 * application states what it wants first, with `mark()` or by moving focus,
 * and then asks. It does not need to know whether the row answered at once
 * or is still waiting for a press to complete, and it has no order of
 * tasks to rely on. This describes one row's decision and nothing wider:
 * not that the browser has laid the result out, and not that the row will
 * stay as it is. Nothing here reads layout, observes anything or schedules
 * anything. The row already knows when it has written a decision.
 *
 * @internal Not exported from the package entry. The names and the shape of
 * {@link RowParts} are the experimental source contract, not a public API.
 */
import {
  claim,
  conflict,
  release,
  type Claimant,
  type Reliance,
} from "./claims.ts";
import { domDepth, subscribeContainerAncestors } from "./container-depth.ts";
import { admit, type Requirements, type Retained } from "./more-admission.ts";
import { watchInteraction, type Interaction } from "./more-interaction.ts";
import {
  switcherCoordinator,
  type Decision,
  type SwitcherCoordinator,
} from "./switcher-coordinator.ts";

/**
 * Names each part for `more.css`. The controller adds it at installation
 * and removes it at disposal; the application does not write it.
 */
export const partAttribute = "data-axm-more";
/**
 * Present on the row while a rendered member is behind More, which is
 * exactly while the trigger takes room in the row. Published by the
 * decision, and written only when it changes.
 */
export const disclosingAttribute = "data-axm-more-disclosing";
/**
 * Marks the boxes the package adds, as the authored adapter marks its own.
 * That adapter skips a child carrying it, so a signal inside a member that
 * is an authored group is not read as one of the group's members.
 */
const mechanicalAttribute = "data-axm-mechanical";
/** The role of a group's rendered signal among the mechanical boxes. */
export const signalRole = "rendered";

/** A member that is one native action. Any other member is a group. */
const isAction = (member: Element) =>
  member.localName === "a" || member.localName === "button";

/** Pick a content-model-valid tag for mechanical measurement boxes. */
const mechanicalTagFor = (parent: Element): "li" | "div" =>
  parent.localName === "ul" ||
  parent.localName === "ol" ||
  parent.localName === "menu"
    ? "li"
    : "div";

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
   * on disposal; supplied elements remain application-owned and are never
   * removed on disposal.
   */
  slot?: HTMLElement;
  /**
   * Optional child of the row holding two empty boxes, with the row's gap
   * between them. When omitted, More appends an inert `aria-hidden="true"`
   * measurement box to `row` and removes it on disposal; supplied elements
   * remain application-owned and are never removed on disposal.
   */
  gapMeasure?: HTMLElement;
}

export interface More {
  /**
   * Changes which members are preferred in the row: one answer for each
   * member, in authored order. The row decides again from its held reports
   * before this returns, unless it is unknown or an interaction pauses it.
   * {@link More.whenDecided} continues after that decision, whenever it is
   * made. A preference names a member of this row. One set on an action
   * inside a group is that group's affair and is not read here.
   */
  mark(marked: readonly boolean[]): void;
  /**
   * Calls `then` once, when the row is decided: when the surface each
   * member is on answers the marks, the reports and the focus the row has
   * now. See "When the row is decided" above.
   *
   * - A decided row calls it before this returns. Nothing need have moved,
   *   and nothing need have been decided since the last call.
   * - Otherwise it is called at the end of the decision that answers,
   *   after that decision's last write. A press that pauses the row is
   *   waited for, even when nothing else has changed.
   * - Either way it is called at the same boundary as a handler that a
   *   move runs. So `then` may call {@link More.mark}, {@link More.dispose}
   *   or another registration's `refresh()`, and may move focus.
   * - Several are called oldest first. One that changes an input leaves
   *   the rest waiting for the decision that answers the change, so none
   *   is told about a placement that is no longer the row's answer.
   *
   * It is never called twice, never after `signal` aborts and never after
   * disposal, and a wait that ends in any of those ways keeps nothing. An
   * error `then` throws leaves through whatever called it: this call, or
   * the decision, whose pass it ends as a conclusion that throws does. It
   * is not called again, and waits behind it are called when the row next
   * decides or is next asked.
   */
  whenDecided(then: () => void, signal?: AbortSignal): void;
  /**
   * Stops deciding and gives the row back as authored: every member still
   * in the panel returns to the row in authored order, a focused control
   * that returns is focused again unless the application has put focus
   * somewhere else, and an open panel is closed. Members already in the
   * row are not touched, and a member the application removed or put
   * elsewhere is left where it is. Then every claim, observation, listener,
   * attribute and rendered signal is released. Calling it again does
   * nothing. Whatever {@link More.whenDecided} is still waiting for is
   * dropped without being called.
   */
  dispose(): void;
}

/** One continuation {@link More.whenDecided} has yet to make. */
interface Wait {
  then(): void;
  /** Ends the wait and releases its abort listener. */
  forget(): void;
}

/** One element the row was given, and what the row relies on about it. */
interface Part {
  /** Its {@link partAttribute}. */
  readonly part: "row" | "panel" | "trigger" | "slot" | "gap" | "member";
  /** How an error names it. */
  readonly called: string;
  readonly element: Element;
  readonly relies: readonly Reliance[];
}

/**
 * More arranges the children of the row and of its panel, and so places
 * every other part. What is inside a member, the trigger's label and where
 * the row itself sits stay the application's.
 */
const partsOf = ({
  row,
  panel,
  trigger,
  slot,
  gapMeasure,
  members,
}: RowParts): Part[] => [
  { part: "row", called: "row", element: row, relies: ["children"] },
  {
    part: "panel",
    called: "panel",
    element: panel,
    relies: ["children", "place"],
  },
  { part: "trigger", called: "trigger", element: trigger, relies: ["place"] },
  ...(slot !== undefined
    ? [
        {
          part: "slot",
          called: "slot",
          element: slot,
          relies: ["place"],
        } as const,
      ]
    : []),
  ...(gapMeasure !== undefined
    ? [
        {
          part: "gap",
          called: "gap measure",
          element: gapMeasure,
          relies: ["place"],
        } as const,
      ]
    : []),
  ...members.map((element): Part => ({
    part: "member",
    called: "member",
    element,
    relies: ["place"],
  })),
];
/** What the row asks of each element around it: not to be sealed. */
const beneath: readonly Reliance[] = ["within"];

/**
 * Everything that can refuse a row, found before anything is changed.
 * Returns the row's ancestors, each of which must stay unsealed.
 */
function admissible(
  row: HTMLElement,
  panel: HTMLElement,
  owned: readonly Part[],
  marked: readonly boolean[],
  owner: Claimant,
): Element[] {
  const members = owned.filter(({ part }) => part === "member");
  if (marked.length !== members.length)
    throw new Error("A More row needs one mark for each member");
  if (new Set(owned.map(({ element }) => element)).size !== owned.length)
    throw new Error("Each part of a More row is a different element");
  for (const { part, called, element } of owned) {
    const existingPart = element.getAttribute(partAttribute);
    if (existingPart !== null && existingPart !== part)
      throw new Error(
        `This ${called} already has the More part "${existingPart}". Dispose that row first`,
      );
    if (part === "row") continue;
    const parent = element.parentNode;
    if (part !== "member") {
      if (parent !== row)
        throw new Error(`A More row's ${called} is a child of the row`);
    } else if (parent !== row && parent !== panel)
      throw new Error(
        "A member of a More row is a child of the row or of its panel",
      );
  }
  if (!panel.hasAttribute("popover"))
    throw new Error("A More row's panel is a popover");

  for (const { called, element, relies } of owned) {
    const found = conflict(owner, element, relies);
    if (found)
      throw new Error(
        `This ${called} already belongs to ${found.holder.name}. ${found.holder.remedy}`,
      );
  }
  // A sealed element around the row is one unit to its registration, which
  // never looks inside it. The row would change that unit's size unseen.
  const around: Element[] = [];
  for (let each = row.parentElement; each; each = each.parentElement) {
    const found = conflict(owner, each, beneath);
    if (found)
      throw new Error(
        `This row is inside an atom that belongs to ${found.holder.name}. ${found.holder.remedy}`,
      );
    around.push(each);
  }
  return around;
}

/**
 * Starts arranging one row. `marked` says which members are preferred in
 * the row, one answer for each member.
 *
 * Throws, before changing anything, if the parts are not one row as
 * {@link RowParts} describes it, or if another registration relies on one of
 * them: another More row, an authored composition that arranges the row or
 * holds a member, or an authored atom around the row. If a part is already
 * observed for some other purpose, everything acquired is released before
 * that error is thrown.
 */
export function installMore(
  parts: RowParts,
  marked: readonly boolean[],
  coordinator: SwitcherCoordinator = switcherCoordinator(
    parts.row.ownerDocument,
  ),
): More {
  if (!parts.panel) throw new Error("A More row requires a panel");
  const { row, panel, trigger } = parts;
  const page = row.ownerDocument;
  const members = [...parts.members];
  const owner: Claimant = {
    name: "a More row",
    remedy: "Dispose that one first",
  };
  const owned = partsOf(parts);
  const around = admissible(row, panel, owned, marked, owner);

  // ---- What the row holds ---------------------------------------------------

  let marks = [...marked];
  let offered: number | undefined;
  let gap: number | undefined;
  /** Border-box inline sizes. `undefined` while a box is not rendered. */
  const natural = new Map<Element, number | undefined>();
  /**
   * Whether each box's own border-box is currently rendered (non-zero).
   * Kept separate from `natural` so hiding and re-showing a member while the
   * panel is open preserves its cached row width instead of seeding from the
   * stretched/wrapped open-panel box.
   */
  const boxRendered = new Map<Element, boolean>();
  /** Controls border-box observation for each member across open-panel moves/closes. */
  const memberObservation = new Map<
    Element,
    {
      /** Stops observing and immediately re-observes (for closed-panel re-sync). */
      resync(): void;
      /** Resumes observation immediately if currently paused after an open-panel move. */
      resumeNow(): void;
      /**
       * Pauses observation across an open-panel DOM move and resumes on the
       * next frame, preventing same-depth ResizeObserver loop errors when
       * stretched open-panel items return to row or shrink as a sibling leaves.
       */
      pauseUntilNextFrame(): void;
      cancelPending(): void;
    }
  >();
  /** Each group's rendered signal, and whether it has a box. */
  const signals = new Map<
    Element,
    {
      holder: Element;
      rendered: boolean;
      /** A repaired signal is unknown until its fresh attached report. */
      pending: boolean;
      again(): void;
    }
  >();
  let disposed = false;
  /** Counts the times this row has begun to write, so that a write
   * interrupted by a newer one can tell. */
  let writes = 0;
  /** Counts the times the row has been asked to decide again. */
  let asked = 0;
  /**
   * What the last decision that was written in full answered: every
   * request up to `asked`, with focus on `focus`. The row is decided while
   * both are still so.
   */
  let answered:
    { readonly asked: number; readonly focus: Element | null } | undefined;
  /** What {@link More.whenDecided} has yet to call, oldest first. */
  const waiting = new Set<Wait>();
  /** Removes only the temporary tabindex we supplied, on blur or disposal. */
  let releaseRowFocus: (() => void) | undefined;

  const present = (member: Element) =>
    member.parentNode === row || member.parentNode === panel;
  /**
   * What a member needs, or `undefined` if nothing reports it as rendered.
   * An absent member is not rendered to this row. A group whose own box has
   * no size needs no width while its signal has a box.
   */
  const needs = (member: Element): number | undefined => {
    if (!present(member)) return undefined;
    if (boxRendered.get(member)) {
      const width = natural.get(member);
      if (width !== undefined) return width;
    }
    const signal = signals.get(member);
    return signal?.rendered && signal.holder.parentNode === member
      ? 0
      : undefined;
  };
  /** What is tried now, once the row's own boxes have reported. */
  const requirements = (): Requirements | undefined => {
    const width = boxRendered.get(trigger) ? natural.get(trigger) : undefined;
    return gap === undefined || width === undefined
      ? undefined
      : { members: members.map(needs), gap, trigger: width };
  };
  /** Whether focus is nowhere: on the document itself. */
  const unfocused = () => {
    const root = row.getRootNode() as Partial<DocumentOrShadowRoot>;
    const active = root.activeElement ?? null;
    // The body can itself host a shadow tree; document focus on that host
    // does not mean there is no deliberate focus inside its tree.
    return (
      (active === null || active === page.body) &&
      (page.activeElement === null || page.activeElement === page.body)
    );
  };
  /** The member that contains focus, and the surface it is on. */
  const retained = (): Retained | undefined => {
    const active = interaction.focus;
    const holder =
      active &&
      members.find((member) => present(member) && member.contains(active));
    return holder
      ? {
          member: members.indexOf(holder),
          on: holder.parentNode === panel ? "panel" : "row",
        }
      : undefined;
  };

  /**
   * Puts one member on a surface, before the next later member already
   * there. Callers work from the last member back, so that member is in its
   * final place and authored order holds on both surfaces. In the row, the
   * last member sits before the trigger.
   *
   * Feature-detects `ParentNode.moveBefore()` for atomic moves that preserve
   * element state (focus, animations, iframe/media state) when both nodes are
   * connected in the same tree, falling back to `insertBefore()` otherwise.
   */
  function place(index: number, to: HTMLElement) {
    const member = members[index]!;
    const later = members.find(
      (other, at) => at > index && other.parentNode === to,
    );
    const end = to === row && trigger.parentNode === row ? trigger : null;
    const before = later ?? end;
    const moveBefore = (
      to as HTMLElement & {
        moveBefore?: (node: Node, child: Node | null) => void;
      }
    ).moveBefore;
    if (
      typeof moveBefore === "function" &&
      member.isConnected &&
      to.isConnected &&
      member.getRootNode() === to.getRootNode()
    ) {
      moveBefore.call(to, member, before);
    } else {
      to.insertBefore(member, before);
    }
  }

  /**
   * Continues from a disappearing More: first a returning control, otherwise
   * its nearest inline predecessor, otherwise the row's location. The browser judges that:
   * a disabled, inert or hidden control declines, focus stays on More, and
   * the next is asked. Once focus has left More the search is over,
   * wherever focus went: an application handler that sends it on has
   * chosen, and is not overruled.
   */
  function continueFromTrigger(
    returned: readonly HTMLElement[],
    stale: () => boolean,
  ) {
    const controls = (member: HTMLElement) => [
      member,
      ...member.querySelectorAll<HTMLElement>("*"),
    ];
    const tryFocus = (candidates: readonly HTMLElement[]): boolean => {
      for (const candidate of candidates) {
        if (!(candidate.tabIndex >= 0)) continue;
        candidate.focus({ preventScroll: true });
        if (stale() || interaction.focus !== trigger) return true;
      }
      return false;
    };
    if (tryFocus(returned.flatMap(controls))) return;
    const inline = members.filter(
      (member) => member.parentNode === row && !returned.includes(member),
    );
    if (tryFocus(inline.flatMap(controls).toReversed())) return;

    // No control remains. Keep a visible location without adding a Tab stop.
    // Removing tabindex immediately would drop focus in real browsers. An
    // authored tabindex, including -1, is left exactly as the author supplied it.
    if (!row.hasAttribute("tabindex")) {
      const clear = () => {
        releaseRowFocus = undefined;
        row.removeEventListener("focusout", onBlur);
        if (row.getAttribute("tabindex") === "-1")
          row.removeAttribute("tabindex");
      };
      const onBlur = (event: FocusEvent) => {
        if (event.target === row) clear();
      };
      releaseRowFocus = clear;
      row.addEventListener("focusout", onBlur);
      row.setAttribute("tabindex", "-1");
    }
    // Attribute reactions, as well as focus handlers, may choose somewhere else.
    if (!stale() && interaction.focus === trigger)
      row.focus({ preventScroll: true });
    if (interaction.focus !== row) releaseRowFocus?.();
  }

  /** Makes the page match the decision, touching only what differs. Every
   * step can run application code, so each asks `stale()` whether it is
   * still wanted. */
  function write(
    sizes: Requirements,
    behind: ReadonlySet<number>,
    stale: () => boolean,
  ) {
    const wasOpen = interaction.open;
    let openPanelChanged = false;
    const returned: HTMLElement[] = [];
    for (let index = members.length - 1; index >= 0; index--) {
      // A member that is not rendered stays where it is.
      if (sizes.members[index] === undefined) continue;
      const member = members[index]!;
      // A reaction to an earlier move can remove or transfer this member.
      if (!present(member)) continue;
      const to = behind.has(index) ? panel : row;
      if (member.parentNode === to) continue;
      // The decision already keeps the member that held focus when it was
      // made. Application code run by an earlier move may since have put
      // focus in this one. It stays too, and the focus change decides again.
      if (member.contains(interaction.focus)) continue;
      if (wasOpen) openPanelChanged = true;
      place(index, to);
      if (stale()) return;
      if (to === row) returned.unshift(member);
    }

    const pauseOpenPanelResizes = () => {
      if (!openPanelChanged) return;
      for (const member of members) {
        if (member.parentNode === panel || returned.includes(member)) {
          memberObservation.get(member)?.pauseUntilNextFrame();
        }
      }
    };

    // Application reactions can focus a member we were about to return, or
    // remove one we meant to disclose. Publish what is actually still there;
    // focus/observer events will reconsider admission from the updated state.
    const disclosing = members.some(
      (member, index) =>
        sizes.members[index] !== undefined && member.parentNode === panel,
    );
    if (disclosing) {
      if (!row.hasAttribute(disclosingAttribute))
        row.setAttribute(disclosingAttribute, "");
      if (!stale()) pauseOpenPanelResizes();
      return;
    }
    // More is going away, or is already gone. Focus leaves the trigger
    // before it is hidden, and the panel closes after focus has left.
    if (interaction.focus === trigger) {
      continueFromTrigger(returned, stale);
      if (stale()) return;
    }
    if (row.hasAttribute(disclosingAttribute)) {
      row.removeAttribute(disclosingAttribute);
      if (stale()) return;
    }
    if (interaction.open) panel.hidePopover();
    if (!stale()) pauseOpenPanelResizes();
  }

  function conclude() {
    // The application may have replaced a group's children since.
    for (const [member, signal] of signals)
      if (present(member) && signal.holder.parentNode !== member) {
        member.append(signal.holder);
        if (signal.pending) signal.again();
      }
    if (
      [...signals].some(([member, signal]) => present(member) && signal.pending)
    )
      return;
    const sizes = requirements();
    // Unknown, or paused: the page stays as it is.
    if (offered === undefined || !sizes || interaction.pressed) return;
    const answering = { asked, focus: interaction.focus };
    const behind = new Set(admit(offered, sizes, marks, retained()));
    // Application code that a write runs can make the row decide again.
    // That newer write has then answered from current state, and this one
    // must not finish over it.
    const mine = ++writes;
    const stale = () => disposed || writes !== mine;
    // A reaction to a move can remove a member, or put focus in one that
    // then stays. Either leaves a member where this decision did not put it.
    const written = () =>
      sizes.members.every(
        (needs, index) =>
          needs === undefined ||
          members[index]!.parentNode === (behind.has(index) ? panel : row),
      );
    coordinator.publish(() => {
      write(sizes, behind, stale);
      if (stale() || !written()) return;
      answered = answering;
      proceed();
    });
  }

  /**
   * Whether the members are where the row's current inputs put them. A
   * request made since the last decision that was written in full is not
   * answered: the row was unknown or paused, or the request came during
   * that write. Neither is focus that has moved since, which the next
   * decision reads. A press begins without asking anything, and it pauses
   * the row all the same; its end always asks.
   */
  const decided = () =>
    !disposed &&
    !interaction.pressed &&
    answered?.asked === asked &&
    answered.focus === interaction.focus;

  /** Says an input may have changed, which leaves the row undecided until
   * a decision answers it. Every invalidation is made here. */
  function reconsider() {
    asked++;
    decision.invalidate();
  }

  /**
   * Calls what is waiting, oldest first, for as long as the row stays
   * decided. Each is application code and is forgotten before it is
   * called. If it changes an input, the rest wait for the decision that
   * answers the change; if that decision was made before it returned, it
   * has already called them. Both callers make this call through the
   * coordinator's `publish()`, so what is called may make a row decide.
   */
  function proceed() {
    while (decided()) {
      const [next] = waiting;
      if (!next) return;
      next.forget();
      next.then();
    }
  }

  /** Returns the row as authored. Members in the panel come back; nothing
   * else is touched. */
  function restore() {
    let lost: Element | null = null;
    for (let index = members.length - 1; index >= 0; index--) {
      const member = members[index]!;
      if (member.parentNode !== panel) continue;
      // An earlier return may have run an application handler that focused
      // a different member still in the panel. Continue from that choice.
      const active = interaction.focus;
      if (active && member.contains(active)) lost = active;
      place(index, row);
    }
    // The move took focus from a control that is still the application's.
    // If application code has put focus somewhere since, it stays there.
    if (lost && row.contains(lost) && unfocused())
      (lost as HTMLElement).focus({ preventScroll: true });
    if (interaction.open) panel.hidePopover();
    row.removeAttribute(disclosingAttribute);
  }

  // ---- Acquire, releasing everything if any step is refused ------------------

  const releases: (() => void)[] = [];
  let decision: Decision;
  let interaction: Interaction;
  try {
    for (const { element, relies } of [
      ...owned,
      ...around.map((element) => ({ element, relies: beneath })),
    ]) {
      claim(owner, element, relies);
      releases.push(() => release(owner, element));
    }
    // The names `more.css` selects on. One already there is left there.
    for (const { part, element } of owned) {
      if (element.getAttribute(partAttribute) === part) continue;
      element.setAttribute(partAttribute, part);
      releases.push(() => {
        if (element.getAttribute(partAttribute) === part)
          element.removeAttribute(partAttribute);
      });
    }

    // Keep a closed popover panel `inert` while installed so descendants with
    // explicit `visibility: visible` cannot receive focus or pointer input.
    // Remove `inert` synchronously in `beforetoggle` (opening) before HTML's
    // popover focusing steps run; restore `inert` in `toggle` (closed) AFTER
    // HTML's native `focusPreviousElement` has already returned focus to the
    // trigger (never during closing `beforetoggle`, which would clear focus
    // inside the popover before the UA inspects it).
    const authoredInert = panel.getAttribute("inert");
    const panelInertEvents = new AbortController();
    const setPanelInert = (inert: boolean) => {
      if (inert) {
        if (!panel.hasAttribute("inert")) panel.setAttribute("inert", "");
      } else if (panel.hasAttribute("inert")) {
        panel.removeAttribute("inert");
      }
    };
    let pendingOpenCheck: ReturnType<typeof setTimeout> | null = null;
    const clearPendingOpenCheck = () => {
      if (pendingOpenCheck !== null) {
        clearTimeout(pendingOpenCheck);
        pendingOpenCheck = null;
      }
    };
    setPanelInert(!panel.matches(":popover-open"));
    panel.addEventListener(
      "beforetoggle",
      (event) => {
        if (event.defaultPrevented) return;
        const next = (event as ToggleEvent).newState;
        if (
          next === "open" ||
          (next === undefined && !panel.matches(":popover-open"))
        ) {
          setPanelInert(false);
          // If the trigger click/Space press already completed and is only
          // waiting on `afterGesture`'s one-task tail, flush admission now
          // before the popover enters top-layer layout so blurred inline
          // members move first and the trigger anchor does not shift mid-open.
          if (interaction.releaseCompletedPress(trigger)) {
            reconsider();
          }
          clearPendingOpenCheck();
          // If a later beforetoggle listener cancels opening with preventDefault(),
          // no toggle event follows to restore inertness. Check on the next task
          // (after showPopover finishes updating :popover-open in all engines).
          pendingOpenCheck = setTimeout(() => {
            pendingOpenCheck = null;
            if (
              !panelInertEvents.signal.aborted &&
              !panel.matches(":popover-open")
            ) {
              setPanelInert(true);
            }
          }, 0);
        }
      },
      { signal: panelInertEvents.signal },
    );
    panel.addEventListener(
      "toggle",
      (event) => {
        const next = (event as ToggleEvent).newState;
        if (next === "open") {
          clearPendingOpenCheck();
          return;
        }
        if (
          (next === "closed" || next === undefined) &&
          !panel.matches(":popover-open")
        ) {
          clearPendingOpenCheck();
          setPanelInert(true);
          // Members snap back from open-panel stretch/wrap to closed-panel
          // max-content on close, and any member whose observation was paused
          // after an open-panel move needs observation restored too.
          for (const member of members) {
            if (member.parentNode === panel) {
              memberObservation.get(member)?.resync();
            } else {
              memberObservation.get(member)?.resumeNow();
            }
          }
        }
      },
      { signal: panelInertEvents.signal },
    );
    releases.push(() => {
      clearPendingOpenCheck();
      panelInertEvents.abort();
      if (authoredInert === null) panel.removeAttribute("inert");
      else panel.setAttribute("inert", authoredInert);
    });

    decision = coordinator.decide(conclude);
    releases.push(decision.stop);
    interaction = watchInteraction(
      row,
      panel,
      (target) =>
        trigger.contains(target)
          ? trigger
          : members.find(
              (member) => present(member) && member.contains(target),
            ),
      reconsider,
    );
    releases.push(interaction.dispose);
    releases.push(() => releaseRowFocus?.());

    // Supply inert measurement boxes when the application omits `slot` or
    // `gapMeasure`, and remove only the internally created boxes on disposal.
    const createMechanical = (part: "slot" | "gap"): HTMLElement => {
      const element = page.createElement(mechanicalTagFor(row));
      element.setAttribute(partAttribute, part);
      element.setAttribute(mechanicalAttribute, part);
      element.setAttribute("aria-hidden", "true");
      element.setAttribute("inert", "");
      row.append(element);
      releases.push(() => element.remove());
      return element;
    };
    const slotHolder = parts.slot ?? createMechanical("slot");
    let gapMeasure = parts.gapMeasure;
    if (!gapMeasure) {
      gapMeasure = createMechanical("gap");
      gapMeasure.append(page.createElement("div"), page.createElement("div"));
    }

    // The coordinator receives every report in a delivery before the row
    // concludes. A report that changes nothing asks for no decision.
    const onSlot = (entry: ResizeObserverEntry) => {
      // Its content box is the row's. No space at all means the row is
      // not rendered.
      const size = entry.contentBoxSize[0]?.inlineSize || undefined;
      if (size === offered) return;
      offered = size;
      reconsider();
    };
    let slotBelow = 0;
    let slotPadding: Element | undefined;
    let stopSlot: (() => void) | undefined;
    const releaseSlotObserver = () => {
      stopSlot?.();
      stopSlot = undefined;
      slotPadding?.remove();
      slotPadding = undefined;
      slotBelow = 0;
    };
    const syncSlot = () => {
      if (disposed) return;
      const extFloor = ancestors.floor();
      const holderDepth = domDepth(slotHolder);
      const neededBelow =
        extFloor > 0 ? Math.max(1, extFloor - holderDepth + 2) : 1;
      if (slotBelow === neededBelow) return;
      stopSlot?.();
      stopSlot = undefined;
      slotPadding?.remove();
      slotPadding = undefined;
      let target: Element = slotHolder;
      for (let level = 1; level < neededBelow; level++) {
        const next = page.createElement("div");
        if (level === 1) {
          next.setAttribute("aria-hidden", "true");
          next.setAttribute("inert", "");
          slotPadding = next;
        }
        target.append(next);
        target = next;
      }
      slotBelow = neededBelow;
      stopSlot = coordinator.measure(target, onSlot);
    };
    const ancestors = subscribeContainerAncestors(row, syncSlot);
    ancestors.resubscribe();
    releases.push(() => ancestors.dispose());
    releases.push(releaseSlotObserver);
    syncSlot();
    /** A box that is not rendered is reported as 0×0. That does not mean
     * it needs no room. */
    const rendered = (entry: ResizeObserverEntry): number | undefined => {
      const box = entry.borderBoxSize[0];
      return box && (box.inlineSize > 0 || box.blockSize > 0)
        ? box.inlineSize
        : undefined;
    };
    releases.push(
      coordinator.measure(
        gapMeasure,
        (entry) => {
          // The ruler is 1px tall, so a gap of zero is still reported, and
          // no report means the row is not rendered.
          const size = rendered(entry);
          if (size === gap) return;
          gap = size;
          reconsider();
        },
        { box: "border-box" },
      ),
    );
    for (const box of [...members, trigger]) {
      const receive = (entry: ResizeObserverEntry) => {
        const rect = entry.borderBoxSize[0];
        const inOpenPanel =
          box !== trigger && box.parentNode === panel && interaction.open;
        // Inside an open stretched panel (`align-items: stretch`), an empty
        // group has `inlineSize > 0` and `blockSize === 0`, which represents an
        // empty (0px-needed) group rather than a stretched member.
        const size = inOpenPanel
          ? rect && rect.inlineSize > 0 && rect.blockSize > 0
            ? rect.inlineSize
            : undefined
          : rendered(entry);
        const nowRendered = size !== undefined;
        const wasRendered = boxRendered.get(box) ?? false;
        // While the popover is open, rendered members inside it may stretch or
        // wrap for vertical-menu presentation. Preserve their cached row width
        // until the panel closes (including across hide/show transitions), while
        // still updating rendered visibility immediately.
        if (inOpenPanel) {
          if (wasRendered === nowRendered) return;
          boxRendered.set(box, nowRendered);
          reconsider();
          return;
        }
        if (wasRendered === nowRendered && natural.get(box) === size) return;
        boxRendered.set(box, nowRendered);
        natural.set(box, size);
        reconsider();
      };
      let stop: (() => void) | undefined = coordinator.measure(box, receive, {
        box: "border-box",
      });
      let resumeHandle: { readonly cancel: () => void } | undefined;
      const cancelPending = () => {
        resumeHandle?.cancel();
        resumeHandle = undefined;
      };
      const startObserving = () => {
        if (disposed || stop) return;
        stop = coordinator.measure(box, receive, { box: "border-box" });
      };
      if (box !== trigger) {
        memberObservation.set(box, {
          resync() {
            if (disposed) return;
            cancelPending();
            stop?.();
            stop = undefined;
            startObserving();
          },
          resumeNow() {
            if (disposed) return;
            cancelPending();
            startObserving();
          },
          pauseUntilNextFrame() {
            if (disposed) return;
            stop?.();
            stop = undefined;
            if (resumeHandle) return;
            const win = page.defaultView;
            if (win && typeof win.requestAnimationFrame === "function") {
              const id = win.requestAnimationFrame(() => {
                resumeHandle = undefined;
                startObserving();
              });
              resumeHandle = { cancel: () => win.cancelAnimationFrame(id) };
            } else {
              const id = setTimeout(() => {
                resumeHandle = undefined;
                startObserving();
              }, 0);
              resumeHandle = { cancel: () => clearTimeout(id) };
            }
          },
          cancelPending,
        });
      }
      releases.push(() => {
        cancelPending();
        stop?.();
        stop = undefined;
      });
    }
    // A group's rendered signal: a holder of no size that contains a box
    // 1px tall (`more.css`). Only that inner box is observed.
    for (const member of members) {
      if (isAction(member)) continue;
      const holder = page.createElement(mechanicalTagFor(member));
      holder.setAttribute(mechanicalAttribute, signalRole);
      holder.setAttribute("aria-hidden", "true");
      holder.setAttribute("inert", "");
      const box = page.createElement("div");
      holder.append(box);
      member.append(holder);
      releases.push(() => holder.remove());
      const receive = (entry: ResizeObserverEntry) => {
        // A detached signal's zero box says nothing about its group's
        // visibility. Restore it, then ask for a fresh attached report.
        if (holder.parentNode !== member) {
          signal.pending = true;
          reconsider();
          return;
        }
        const pending = signal.pending;
        signal.pending = false;
        const now = rendered(entry) !== undefined;
        if (signal.rendered === now && !pending) return;
        signal.rendered = now;
        reconsider();
      };
      let stop = coordinator.measure(box, receive, { box: "border-box" });
      const signal = {
        holder,
        rendered: false,
        pending: false,
        again() {
          stop();
          stop = coordinator.measure(box, receive, { box: "border-box" });
        },
      };
      signals.set(member, signal);
      releases.push(() => stop());
    }
  } catch (error) {
    for (const undo of releases.reverse()) undo();
    throw error;
  }

  return {
    mark(next) {
      if (disposed) return;
      if (next.length !== members.length)
        throw new Error("A More row needs one mark for each member");
      marks = [...next];
      reconsider();
    },
    whenDecided(then, signal) {
      if (disposed || signal?.aborted) return;
      const wait: Wait = {
        then,
        forget() {
          waiting.delete(wait);
          signal?.removeEventListener("abort", wait.forget);
        },
      };
      waiting.add(wait);
      signal?.addEventListener("abort", wait.forget);
      // A decided row may be asked from inside a pass in which it has
      // already concluded. `then` is called at the same boundary as when a
      // decision calls it, so it can do the same things either way.
      coordinator.publish(proceed);
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      // Stop deciding first: a conclusion already due in this delivery is
      // not made, and nothing the restoration runs can start another.
      decision.stop();
      interaction.dispose();
      // The row will not be decided again, so nothing waits for it.
      for (const wait of [...waiting]) wait.forget();
      try {
        coordinator.publish(restore);
      } finally {
        for (const undo of releases.reverse()) undo();
      }
    },
  };
}
