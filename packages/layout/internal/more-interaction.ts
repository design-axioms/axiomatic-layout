/**
 * What someone is doing in a More row, as the browser reports it through
 * events: where focus is, whether the panel is open, and whether a press
 * has begun that has not yet completed or been cancelled.
 *
 * This reports and decides nothing. `reconsider` is called at every moment
 * one of them may have changed, never during the event itself, and the row
 * then reads them for itself (`more.ts`).
 *
 * A press is recognized by where it begins: inside something the row could
 * move. `pressable` names that thing for a node, the member or the trigger
 * containing it, or nothing. No class or role marks a control, and the
 * browser alone decides what a press activates: nothing here synthesizes or
 * prevents an event.
 *
 * A press is bounded by events, never by a length of time:
 *
 * | Press   | Begins                                | Ends                                                 |
 * | ------- | ------------------------------------- | ---------------------------------------------------- |
 * | pointer | `pointerdown`, main button            | `pointerup` or `pointercancel`, then one task        |
 * | drag    | `dragstart`                           | `dragend`, then one task; or a cancelled `dragstart` |
 * | key     | Space `keydown` on a native button    | Space `keyup`, then one task; or that button's blur  |
 *
 * The one task lets the browser's own click and default action run first.
 * Enter is not a press: a native control activates on its `keydown`. Space
 * is a press only on a native `button`, which activates when it is
 * released. On a link Space scrolls and its release activates nothing, so
 * there is nothing to protect. What a custom control does with Space is not
 * part of this contract. Losing the window ends every press, so a release
 * that never arrives cannot pause a row for good.
 *
 * @internal More's native interaction state; not exported from the package
 * entry.
 */

export interface Interaction {
  /**
   * The element in this row, its panel included, that has focus; or null.
   * It is asked of the tree the row is in: inside a shadow root the
   * document's active element is the host.
   */
  readonly focus: Element | null;
  /** Whether the panel behind More is open. */
  readonly open: boolean;
  /** Whether a press has begun and has not yet completed or been cancelled. */
  readonly pressed: boolean;
  /**
   * Releases any already-completed press on `target` (pointerup/keyup already
   * ran and is only waiting on the one-task `afterGesture` tail) so a native
   * default action such as opening the popover can settle before paint.
   * Returns true if a completed press was cleared.
   */
  releaseCompletedPress(target: Element): boolean;
  /** Removes every listener and forgets every press. The getters above
   * keep answering from the document. */
  dispose(): void;
}

export function watchInteraction(
  row: HTMLElement,
  panel: HTMLElement | undefined,
  pressable: (target: Node) => Element | undefined,
  reconsider: () => void,
): Interaction {
  const events = new AbortController();
  const { signal } = events;
  // A pointer can be released, a drag can end and a key can come up anywhere
  // in the row's own document.
  const page = row.ownerDocument;

  // Remember what a pointer pressed as well as the pointer: ending a native
  // drag must not clear an unrelated pointer's press.
  type Pointer = { readonly on: Element; released: boolean };
  const pointers = new Map<number, Pointer>();
  let drag: { readonly pointers: [number, Pointer][] } | undefined;
  /** The button a Space press began on. */
  let key: { readonly on: Element; released: boolean } | undefined;

  const timers = new Set<ReturnType<typeof setTimeout>>();
  const afterGesture = (finish: () => void) => {
    const timer = setTimeout(() => {
      timers.delete(timer);
      finish();
      reconsider();
    }, 0);
    timers.add(timer);
  };
  const soon = () =>
    queueMicrotask(() => {
      if (!signal.aborted) reconsider();
    });
  const pressed = (event: Event) =>
    event.target ? pressable(event.target as Node) : undefined;

  // ---- Focus and the panel -------------------------------------------------

  row.addEventListener("focusin", soon, { signal });
  row.addEventListener(
    "focusout",
    (event) => {
      // Leaving the button cancels a Space press that began on it.
      if (event.target === key?.on) key = undefined;
      // While focus moves within the row the body is briefly active: Escape
      // returning from the panel to More has not left the row. The focusin
      // that follows reconsiders, once focus has arrived.
      if (!row.contains(event.relatedTarget as Node | null)) soon();
    },
    { signal },
  );
  panel?.addEventListener("toggle", soon, { signal });

  // ---- A pointer press, and a native drag that takes one over --------------

  row.addEventListener(
    "pointerdown",
    (event) => {
      const on = pressed(event);
      if (event.button === 0 && on)
        pointers.set(event.pointerId, { on, released: false });
    },
    { signal },
  );
  for (const type of ["pointerup", "pointercancel"] as const)
    page.addEventListener(
      type,
      (event) => {
        const pointer = pointers.get(event.pointerId);
        if (!pointer) return;
        pointer.released = true;
        afterGesture(() => {
          if (pointers.get(event.pointerId) === pointer)
            pointers.delete(event.pointerId);
        });
      },
      { signal, capture: true },
    );
  row.addEventListener(
    "dragstart",
    (event) => {
      const on = pressed(event);
      if (!on) return;
      const started = {
        pointers: [...pointers].filter(([, pointer]) => pointer.on === on),
      };
      drag = started;
      // A cancelled dragstart has no dragend; its ordinary press remains.
      afterGesture(() => {
        if (event.defaultPrevented && drag === started) drag = undefined;
      });
    },
    { signal },
  );
  page.addEventListener(
    "dragend",
    () => {
      const ended = drag;
      if (!ended) return;
      // Some engines send no pointerup after a drag, so the drag's end also
      // ends the press it began as.
      afterGesture(() => {
        if (drag !== ended) return;
        for (const [id, pointer] of ended.pointers)
          if (pointers.get(id) === pointer) pointers.delete(id);
        drag = undefined;
      });
    },
    { signal, capture: true },
  );

  // ---- Space held on a button -----------------------------------------------

  row.addEventListener(
    "keydown",
    (event) => {
      const target = event.target as Element | null;
      if (
        event.key === " " &&
        !event.repeat &&
        !event.defaultPrevented &&
        target?.localName === "button" &&
        pressed(event)
      )
        key = { on: target, released: false };
    },
    { signal },
  );
  page.addEventListener(
    "keyup",
    (event) => {
      const held = key;
      if (event.key !== " " || !held) return;
      held.released = true;
      afterGesture(() => {
        if (key === held) key = undefined;
      });
    },
    { signal, capture: true },
  );

  // ---- A release that never arrives ------------------------------------------

  page.defaultView?.addEventListener(
    "blur",
    () => {
      pointers.clear();
      drag = undefined;
      key = undefined;
      soon();
    },
    { signal },
  );

  const focus = () => {
    const root = row.getRootNode() as Partial<DocumentOrShadowRoot>;
    const active = root.activeElement ?? null;
    return active && row.contains(active) ? active : null;
  };
  return {
    get focus() {
      return focus();
    },
    get open() {
      return panel ? panel.matches(":popover-open") : false;
    },
    get pressed() {
      // Removal or transfer need not fire focusout. A native Space action
      // no longer belongs to this row once its button has lost focus.
      if (key && !key.released && focus() !== key.on) key = undefined;
      return Boolean(drag || pointers.size || key);
    },
    releaseCompletedPress(target: Element) {
      let cleared = false;
      for (const [id, pointer] of pointers) {
        if (pointer.on === target && pointer.released) {
          pointers.delete(id);
          cleared = true;
        }
      }
      if (key && key.on === target && key.released) {
        key = undefined;
        cleared = true;
      }
      return cleared;
    },
    dispose() {
      events.abort();
      for (const timer of timers) clearTimeout(timer);
      timers.clear();
      pointers.clear();
      drag = undefined;
      key = undefined;
    },
  };
}
