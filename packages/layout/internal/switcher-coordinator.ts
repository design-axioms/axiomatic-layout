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
 * names the two boxes that carry its numbers; `primitives.ts` builds them for
 * the controlled Composition tree. Where no one box can carry the
 * requirement, a registrant derives it from several reported sizes instead:
 * the authored adapter does so for elements an application owns.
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
 * conclusions never nest, and repeating an already-concluded decision is
 * refused (see {@link Decision.invalidate}). Joining the pass does not
 * refresh cached layout sizes or solve geometry dependencies through
 * callback order.
 *
 * @internal Scheduling mechanism shared by the package and guide adapters;
 * not exported from the package entry. Behavior-specific policy belongs to
 * its registrant, not this coordinator.
 */

export type Arrangement = "row" | "column";

/** Where the decision is published. CSS may still derive a row from the host
 * (see `primitives.css`), so read `flex-direction` for the effective mode. */
export const arrangementAttribute = "data-axiomatic-arrangement";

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
   * Says the requirement may have changed. Inside a delivery the Switcher is
   * decided with the rest of that delivery; otherwise it is decided now. The
   * contract is {@link Decision.invalidate}'s.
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
   * - Outside a delivery it concludes now, before this call returns.
   * - While decisions are concluding, a decision that has not yet concluded
   *   in that pass joins it and concludes once. Conclusions never nest.
   * - A decision that has already concluded in that pass, including the one
   *   concluding now, cannot be invalidated again: this throws. Concluding
   *   it again would make one conclusion depend on another through script,
   *   and nothing would bound the repetition. Such a dependency belongs in
   *   layout, where the browser reports it in the next round. The error
   *   ends the pass, as an error thrown by any conclusion does: decisions
   *   still due in it are not concluded, and later passes are unaffected.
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
  #size = 0;
  /**
   * What the pass in progress has still to conclude, in the order it was
   * invalidated. A pass is one delivery, or one invalidation outside any.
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
      const rendered = size.inlineSize > 0 || size.blockSize > 0;
      reported = rendered ? size.inlineSize : undefined;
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
    this.#receivers.set(target, receive);
    this.#observer.observe(target, options);
    let measuring = true;
    return () => {
      if (!measuring) return;
      measuring = false;
      this.#observer.unobserve(target);
      this.#receivers.delete(target);
    };
  }

  #switcher(
    switcher: Element,
    slot: Element,
    required: () => number | undefined,
  ) {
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
        if (written) switcher.setAttribute(arrangementAttribute, arrangement);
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
    try {
      for (const entry of entries) this.#receivers.get(entry.target)?.(entry);
    } catch (error) {
      this.#due = undefined;
      throw error;
    }
    this.#conclude(due);
  }

  #conclude(due: Set<Participant>) {
    this.#due = due;
    const concluded = (this.#concluded = new Set());
    const decisions: SwitcherDecision[] = [];
    try {
      // A Set is visited in insertion order and includes what is added while
      // it is visited, so a decision invalidated by a conclusion is reached
      // later in this same loop, and never from inside that conclusion.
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
