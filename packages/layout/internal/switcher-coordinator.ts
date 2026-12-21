/**
 * The shared decision for atomic Switchers, and the one flow every other
 * decision made from reported sizes joins.
 *
 * CSS lays a Switcher out as one row or one column. It cannot compare the
 * row's intrinsic requirement with the space the Switcher's slot provides, so
 * this module makes that one comparison and publishes the result as an
 * attribute. It reads no geometry itself: the browser reports both numbers
 * through a single ResizeObserver, and the decision is written inside the
 * observer callback, before the frame paints.
 *
 * The module knows nothing about how a Switcher is rendered. A registration
 * names the two boxes that carry its numbers; the guide's `primitives.ts`
 * builds them for the controlled Composition tree. Where no one box can
 * carry the requirement, a registrant derives it from several reported sizes
 * instead: the authored adapter does so for elements an application owns.
 *
 * A Switcher's comparison is one kind of decision. A registrant with another
 * kind supplies its own conclusion through {@link SwitcherCoordinator.decide}
 * and reports its boxes through {@link SwitcherCoordinator.measure}. Every
 * kind shares the one observer and the one progression: every report in a
 * delivery is received, and then each decision that a report invalidated
 * concludes once. Kinds are not phased, and the order of conclusions carries
 * no dependency. This schedules decisions. It computes no size and no
 * position, and it does not iterate towards a fixed point.
 *
 * Dependencies between decisions are carried by the browser, not by a tree
 * walk here. Within a frame, ResizeObserver delivers in rounds, and after a
 * round it redelivers only targets deeper than the shallowest target that
 * round delivered, for any observer in the document. That places these
 * obligations on tree depth, stated for Switchers and holding for every
 * decision:
 *
 * - A nested Switcher's slot is deeper than the slot and requirement of every
 *   enclosing Switcher (see {@link SwitcherRegistration.slot}).
 * - Any other observer of a box that a published arrangement can resize
 *   watches from deeper than that Switcher's slot and requirement. Otherwise
 *   its notification waits a frame and the browser reports a loop error.
 * - A nested Switcher's slot is also deeper than every box whose report can
 *   change the decision of a Switcher around it. A derived requirement is
 *   made from boxes throughout the subtree, so this is a real constraint
 *   there (see {@link SwitcherCoordinator.measure}).
 *
 * Geometry dependencies reach other decisions through browser reports in a
 * later round, to the boxes the obligations above place deeper. Explicit
 * invalidation may add a not-yet-concluded decision to the current pass;
 * conclusions within that pass do not nest, and repeating an already-concluded
 * decision is refused (see {@link Decision.invalidate}). Joining the pass does not
 * refresh cached layout sizes or solve geometry dependencies through
 * callback order.
 *
 * Publishing a Switcher's arrangement is a native call boundary: custom-element
 * reactions can synchronously change membership and call public `refresh()`.
 * The current pass is suspended around that write, so those application calls
 * can finish a fresh pass before returning. The original pass then resumes,
 * including any pending participants also visited by the nested pass. This
 * preserves synchronous refresh and trace behavior; once-per-pass is not a
 * once-per-browser-delivery or application-recursion limit. A decision of
 * another kind whose own native calls can run application code makes them
 * at the same boundary ({@link SwitcherCoordinator.publish}).
 *
 * @internal Scheduling mechanism shared by the package and guide adapters;
 * not exported from the package entry. Behavior-specific policy belongs to
 * its registrant, not this coordinator.
 */

import { renderedInlineSize } from "./probes.ts";

export type Arrangement = "row" | "column";

/** Where the decision is published. CSS may still derive a row from the host
 * (see `primitives.css`), so read `flex-direction` for the effective mode. */
export const arrangementAttribute = "data-axm-arrangement";

/**
 * A row that exactly fits is a row. Engines keep layout sizes in fixed-point
 * units (1/64px in Blink and WebKit, 1/60px in Gecko), so two boxes laid out
 * from the same content can report sizes one unit apart. The tolerance is
 * four Blink units: above that noise, and far below a device pixel.
 */
export const fitTolerance = 1 / 16;

/** The whole decision: a function of two numbers and no history. */
export function arrangementFor(requirement: number, slot: number): Arrangement {
  return requirement <= slot + fitTolerance ? "row" : "column";
}

export interface SwitcherRegistration {
  /** Receives {@link arrangementAttribute}. */
  readonly switcher: Element;
  /**
   * Its inline size is the space available to the row. The published
   * arrangement must not be able to resize this box in a host that imposes a
   * width, and it must sit deeper in the tree than the slot and requirement
   * boxes of every enclosing registered Switcher, so that an ancestor's
   * decision reaches it in the same frame.
   */
  readonly slot: Element;
  /**
   * Its inline size is the row requirement, laid out independently of every
   * Switcher's current arrangement. Its block size is non-zero whenever it is
   * rendered, so a 0×0 report means "not rendered" rather than "needs no room".
   */
  readonly requirement: Element;
}

/**
 * A Switcher whose requirement the registrant derives from several reported
 * sizes, where no single box can carry it. The slot is as in
 * {@link SwitcherRegistration}.
 */
export interface DerivedSwitcherRegistration {
  readonly switcher: Element;
  readonly slot: Element;
  /**
   * The row requirement now, or `undefined` while the Switcher is not
   * rendered. It is asked for when the Switcher is decided, and must answer
   * from numbers the registrant already holds: it must not read layout, and
   * it must not depend on any Switcher's current arrangement.
   */
  requirement(): number | undefined;
}

export interface DerivedSwitcher {
  /**
   * Says the requirement may have changed. While a pass is active the Switcher
   * joins it; otherwise it is decided now, including from application reactions
   * during native publication. The contract is {@link Decision.invalidate}'s.
   */
  invalidate(): void;
  /** Stops deciding. A decision already due in a delivery is not made. */
  unregister(): void;
}

/**
 * A decision of the registrant's own kind, made from sizes it holds. See
 * {@link SwitcherCoordinator.decide}.
 */
export interface Decision {
  /**
   * Says an input may have changed.
   *
   * - While a delivery is being received, the decision concludes with the
   *   rest of that delivery, once, however often it is invalidated.
   * - When no pass is active it concludes now, before this call returns.
   *   This includes application reactions during a Switcher's native attribute
   *   write: they run a fresh pass while the original pass is suspended.
   * - While decisions are concluding, a decision that has not yet concluded
   *   in that pass joins it and concludes once. These conclusions do not nest
   *   within the pass; native publication is the boundary described above.
   * - A decision that has already concluded in that pass, including the one
   *   concluding now, cannot be invalidated again: this throws. Concluding
   *   it again would make one conclusion depend on another through script,
   *   and nothing would bound the repetition. Such a dependency belongs in
   *   layout, where the browser reports it in the next round. The error is
   *   thrown to the caller of `invalidate`. If it propagates out of the
   *   conclusion it ends the pass: decisions still due are not concluded,
   *   and later passes are unaffected. A browser event or custom-element
   *   reaction can report the error without propagating it to the conclusion.
   *
   * After {@link Decision.stop} this does nothing.
   */
  invalidate(): void;
  /**
   * Stops deciding. A conclusion already due in a delivery is not made, even
   * when another receiver or conclusion in that delivery called this. It
   * releases no measured box: stop those separately. Calling it again does
   * nothing.
   */
  stop(): void;
}

/** What one decision concluded for one Switcher. */
export interface SwitcherDecision {
  readonly switcher: Element;
  readonly slot: number;
  /** `undefined` while the requirement is not rendered. */
  readonly requirement: number | undefined;
  /** `undefined` when the previous arrangement was kept for lack of a requirement. */
  readonly arrangement: Arrangement | undefined;
  readonly written: boolean;
}

/** Anything that concludes at the end of a pass. */
interface Participant {
  /** Cleared when it stops. A stopped participant never concludes. */
  active: boolean;
  /** A Switcher returns what it concluded, for the trace. */
  conclude(): SwitcherDecision | void;
}

interface Deciding extends Participant {
  /** Starts at zero, as an unreported ResizeObserver size does. */
  slot: number;
}

type Receive = (entry: ResizeObserverEntry) => void;

export class SwitcherCoordinator {
  /** Diagnostic hook for fixtures: receives every round of decisions. */
  trace: ((decisions: readonly SwitcherDecision[]) => void) | undefined;

  readonly #observer: ResizeObserver;
  // Owners must stop what they start: native observation retains targets.
  // `size` exposes outstanding registrations for lifecycle qualification.
  readonly #receivers = new WeakMap<Element, Receive>();
  readonly #watchers = new Map<Element, Set<() => void>>();
  #delivering = false;
  #paused = false;
  #size = 0;
  /**
   * What the active pass has still to conclude, in invalidation order. Native
   * publication suspends it while an application's explicit calls can run.
   */
  #due: Set<Participant> | undefined;
  /** What the pass has concluded so far, once it starts concluding. */
  #concluded: Set<Participant> | undefined;

  constructor(Observer: typeof ResizeObserver) {
    this.#observer = new Observer((entries) => this.#receive(entries));
  }

  /** Switcher registrations not yet unregistered. */
  get size(): number {
    return this.#size;
  }

  /** Starts deciding for a Switcher. Call the returned function to stop. */
  register(registration: SwitcherRegistration): () => void {
    const { switcher, slot, requirement } = registration;
    if (this.#receivers.has(slot) || this.#receivers.has(requirement))
      throw new Error("This Switcher is already registered");
    let reported: number | undefined;
    const deciding = this.#switcher(switcher, slot, () => reported);
    const stop = this.measure(requirement, (entry) => {
      const size = entry.contentBoxSize[0];
      if (!size) return;
      reported = renderedInlineSize(size);
      this.#invalidate(deciding.state);
    });
    return () => {
      deciding.stop();
      stop();
    };
  }

  /** Starts deciding for a Switcher whose requirement the registrant holds. */
  registerDerived(registration: DerivedSwitcherRegistration): DerivedSwitcher {
    const { switcher, slot } = registration;
    if (this.#receivers.has(slot))
      throw new Error("This Switcher is already registered");
    const deciding = this.#switcher(switcher, slot, () =>
      registration.requirement(),
    );
    return {
      invalidate: () => this.#invalidate(deciding.state),
      unregister: deciding.stop,
    };
  }

  /**
   * Starts a decision of the registrant's own kind. `conclude` is called
   * once at the end of each pass in which the decision was invalidated,
   * after every report in that delivery has been received. Like a derived
   * requirement, it answers from numbers the registrant already holds: it
   * must not read layout.
   *
   * It may write what it concluded, and it should write only what changed.
   * A box that the write can resize carries the depth obligation described
   * at the top of this module. A decision whose write resizes one of its own
   * inputs is outside this contract: nothing here would settle it.
   *
   * A receiver or conclusion that throws aborts that pass; it is not retried.
   * Later invalidations and deliveries can start a fresh pass. Callbacks that
   * invoke application handlers must also respect {@link Decision.invalidate}'s
   * reentrancy boundary; this is not an effect queue or error-isolation layer.
   * A conclusion whose native call runs such handlers makes that call
   * through {@link publish}.
   *
   * It is not a Switcher: it is not counted in {@link size} and does not
   * appear in the {@link trace}.
   */
  decide(conclude: () => void): Decision {
    const participant: Participant = {
      active: true,
      // Whatever the callback returns is not a Switcher's decision, and is
      // kept out of the trace.
      conclude() {
        conclude();
      },
    };
    return {
      invalidate: () => this.#invalidate(participant),
      stop: () => {
        participant.active = false;
      },
    };
  }

  /**
   * Reports a box through the shared observer: the numbers a derived
   * requirement is made from. Every report in a delivery is received before
   * any decision in it concludes. Call the returned function to stop.
   *
   * A target that a published arrangement can resize carries the depth
   * obligation described at the top of this module.
   */
  measure(
    target: Element,
    receive: Receive,
    options?: ResizeObserverOptions,
  ): () => void {
    if (this.#receivers.has(target))
      throw new Error("This box is already observed");
    // Promotion needs a fresh first report even for the same box option.
    if (!this.#paused && this.#watchers.has(target))
      this.#observer.unobserve(target);
    this.#receivers.set(target, receive);
    try {
      this.#observer.observe(target, options);
    } catch (error) {
      this.#receivers.delete(target);
      this.#restorePassive(target);
      throw error;
    }
    let measuring = true;
    return () => {
      if (!measuring) return;
      measuring = false;
      this.#receivers.delete(target);
      this.#restorePassive(target);
    };
  }

  #restorePassive(target: Element) {
    this.#observer.unobserve(target);
    if (!this.#paused && this.#watchers.has(target))
      this.#observer.observe(target);
  }

  /** Invalidation only. The active receiver, if any, always chooses the box. */
  watchSize(target: Element, invalidate: () => void): () => void {
    let watchers = this.#watchers.get(target);
    if (!watchers) {
      if (!this.#paused && !this.#receivers.has(target))
        this.#observer.observe(target);
      this.#watchers.set(target, (watchers = new Set()));
    }
    const notify = () => invalidate();
    watchers.add(notify);
    return () => {
      if (!watchers.delete(notify) || watchers.size) return;
      this.#watchers.delete(target);
      if (!this.#paused && !this.#receivers.has(target))
        this.#observer.unobserve(target);
    };
  }

  /** A flex member or its scrollport can resize at or above the delivery
   * depth. Deferring the read alone would still leave a skipped observation.
   * Resume from current ownership, not a stale snapshot of the targets. */
  suspendPassive() {
    if (!this.#delivering || this.#paused || !this.#watchers.size) return;
    for (const [target, watchers] of this.#watchers) {
      if (this.#receivers.has(target)) continue;
      if (!this.#paused) {
        this.#paused = true;
        target.ownerDocument.defaultView!.requestAnimationFrame(() => {
          this.#paused = false;
          for (const box of this.#watchers.keys())
            if (!this.#receivers.has(box)) this.#observer.observe(box);
        });
      }
      this.#observer.unobserve(target);
      for (const notify of watchers) notify();
    }
  }

  #switcher(
    switcher: Element,
    slot: Element,
    required: () => number | undefined,
  ) {
    const publish = (arrangement: Arrangement) =>
      this.publish(() =>
        switcher.setAttribute(arrangementAttribute, arrangement),
      );
    const state: Deciding = {
      active: true,
      slot: 0,
      conclude(): SwitcherDecision {
        const requirement = required();
        // Without a rendered requirement there is nothing to compare. Keeping
        // the last arrangement lets a hidden Switcher reappear undisturbed.
        const arrangement =
          requirement === undefined
            ? undefined
            : arrangementFor(requirement, state.slot);
        const written =
          arrangement !== undefined &&
          switcher.getAttribute(arrangementAttribute) !== arrangement;
        if (written) publish(arrangement);
        return {
          switcher,
          slot: state.slot,
          requirement,
          arrangement,
          written,
        };
      },
    };
    const stop = this.measure(slot, (entry) => {
      const size = entry.contentBoxSize[0];
      if (!size) return;
      state.slot = size.inlineSize;
      this.#invalidate(state);
    });
    this.#size++;
    return {
      state,
      stop: () => {
        if (!state.active) return;
        state.active = false;
        stop();
        this.#size--;
      },
    };
  }

  /**
   * A native write can run application reactions synchronously. Their explicit
   * refreshes must finish before returning, as they do between deliveries.
   * Suspend this pass while they run, then restore its pending work and guard.
   * This is neither deferred work nor a loop that tries to settle geometry.
   *
   * A Switcher's arrangement is written here. A decision of another kind
   * makes its own native writes here too, when they can run application
   * code: moving an element, moving focus, closing a popover. `write` runs
   * now, once, and its error is the caller's. Outside a pass this only calls
   * it. It is for a native call and what that call runs, and for a call the
   * decision makes into application code directly, as More continues a
   * caller once its row is decided. A conclusion that invalidated its own
   * decision here would repeat itself without the application having asked,
   * and nothing would bound that.
   */
  publish(write: () => void): void {
    this.suspendPassive();
    const due = this.#due;
    const concluded = this.#concluded;
    this.#due = this.#concluded = undefined;
    try {
      write();
    } finally {
      this.#due = due;
      this.#concluded = concluded;
    }
  }

  /** The one way a participant becomes due. {@link Decision.invalidate}. */
  #invalidate(participant: Participant) {
    if (!participant.active) return;
    if (this.#concluded?.has(participant))
      throw new Error(
        "A decision was invalidated after it concluded in the same pass. Each decision may conclude only once per pass; explicit invalidation does not refresh layout measurements",
      );
    if (this.#due) this.#due.add(participant);
    else this.#conclude(new Set([participant]));
  }

  #receive(entries: readonly ResizeObserverEntry[]) {
    // Receive every delivered number before deciding, so the result cannot
    // depend on the order of entries within a delivery.
    const due = (this.#due = new Set());
    this.#delivering = true;
    try {
      let active = false;
      for (const entry of entries) {
        const receive = this.#receivers.get(entry.target);
        if (receive) {
          active = true;
          receive(entry);
        }
        this.#watchers.get(entry.target)?.forEach((notify) => notify());
      }
      if (active || due.size) this.#conclude(due);
    } finally {
      this.#delivering = false;
      this.#due = undefined;
    }
  }

  #conclude(due: Set<Participant>) {
    this.#due = due;
    const concluded = (this.#concluded = new Set());
    const decisions: SwitcherDecision[] = [];
    try {
      // A Set is visited in insertion order and includes what is added while
      // it is visited, so a decision invalidated by a conclusion is reached
      // later in this same loop. Native publication can suspend this pass for
      // a fresh synchronous application pass, without consuming our due set.
      for (const participant of due) {
        // Stopped since it became due, by a receiver or by a conclusion.
        if (!participant.active) continue;
        concluded.add(participant);
        const decision = participant.conclude();
        if (decision) decisions.push(decision);
      }
    } finally {
      this.#due = this.#concluded = undefined;
    }
    this.trace?.(decisions);
  }
}

const coordinators = new WeakMap<Document, SwitcherCoordinator>();

/** The one coordinator, and so the one ResizeObserver, for a document. It
 * serves Switchers in the document and in any of its shadow roots. */
export function switcherCoordinator(document: Document): SwitcherCoordinator {
  let coordinator = coordinators.get(document);
  if (!coordinator) {
    const view = document.defaultView;
    if (!view) throw new Error("Switchers need a document with a window");
    coordinator = new SwitcherCoordinator(view.ResizeObserver);
    coordinators.set(document, coordinator);
  }
  return coordinator;
}
