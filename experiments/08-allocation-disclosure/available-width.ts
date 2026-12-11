// The page's one width control: a number field and a native range slider
// positioned along the rows' draggable edge. The edge also takes focus when
// a pointer starts resizing the rows.

/** The narrowest and widest space the page offers the rows, in ch. */
export const widthRange = { min: 20, max: 100 } as const;

/** Dragging and native range input snap to half characters. */
const step = 0.5;

/** What the page knows about the rows' space, in ch unless noted. */
export interface WidthState {
  /** What was asked for. CSS offers this much where the page has room. */
  requested: number;
  /** What the browser reports the rows are offered. */
  actual: number | undefined;
  /** The most the page can offer at its current size. */
  limit: number | undefined;
  /** One ch in px, for turning a drag into characters. */
  unit: number;
}

/**
 * The rows' one width control: a number field and the draggable native range
 * edge beside both rows. Native `<input type="range">` handles Arrow keys,
 * PageUp/PageDown, and RTL; Shift+Arrow steps by five; Home and End reach
 * its limits.
 *
 * `request` receives the requested width. Typed requests may exceed the space
 * the page currently offers. Edge gestures stay within that space and move
 * from the width in effect: the request, or the page's smaller limit. Call
 * `show` whenever state changes, including straight after a request.
 */
export function bindAvailableWidth(
  field: HTMLInputElement,
  edge: HTMLInputElement,
  note: HTMLElement,
  request: (width: number) => void,
): { show(state: WidthState): void } {
  let state: WidthState = {
    requested: widthRange.min,
    actual: undefined,
    limit: undefined,
    unit: 1,
  };
  const most = () => Math.min(widthRange.max, state.limit ?? widthRange.max);
  const requestedWithinRange = (width: number) =>
    Math.min(
      widthRange.max,
      Math.max(widthRange.min, Math.round(width / step) * step),
    );
  const within = (width: number) =>
    Math.min(most(), requestedWithinRange(width));
  // Known as soon as a request is made, so two key presses in one frame move
  // two steps without waiting for the browser to report the first.
  const inEffect = () => Math.min(state.requested, most());

  field.addEventListener("input", () => {
    const typed = field.valueAsNumber;
    if (typed >= widthRange.min && typed <= widthRange.max) request(typed);
  });
  field.addEventListener("change", () => {
    const typed = field.valueAsNumber;
    // A typed request survives a narrower page. The edge moves within the
    // space currently available. Restore the committed field even while it
    // still has focus, including an empty Enter followed by blur.
    const next = Number.isFinite(typed)
      ? requestedWithinRange(typed)
      : state.requested;
    field.value = String(next);
    request(next);
  });

  // Native range keyboard / assistive-technology input (Arrows, PageUp/Down, RTL).
  edge.addEventListener("input", () => {
    const value = edge.valueAsNumber;
    if (Number.isFinite(value)) request(within(value));
  });

  let drag:
    { pointer: number; x: number; from: number; direction: number } | undefined;
  edge.addEventListener("pointerdown", (event) => {
    if (event.button !== 0) return;
    drag = {
      pointer: event.pointerId,
      x: event.clientX,
      from: inEffect(),
      direction: getComputedStyle(edge).direction === "rtl" ? -1 : 1,
    };
    edge.setPointerCapture(event.pointerId);
    event.preventDefault();
    // Preventing selection also cancels native focus transfer. Taking the
    // edge means leaving the action row; release its focus hold just as
    // focusing the numeric width field does, without scrolling the page.
    edge.focus({ preventScroll: true });
  });
  edge.addEventListener("pointermove", (event) => {
    if (drag?.pointer !== event.pointerId) return;
    request(
      within(
        drag.from + ((event.clientX - drag.x) * drag.direction) / state.unit,
      ),
    );
  });
  edge.addEventListener("lostpointercapture", () => {
    drag = undefined;
  });
  edge.addEventListener("keydown", (event) => {
    const direction = getComputedStyle(edge).direction === "rtl" ? -1 : 1;
    if (event.key === "Home") {
      event.preventDefault();
      request(within(widthRange.min));
      return;
    }
    if (event.key === "End") {
      event.preventDefault();
      request(within(widthRange.max));
      return;
    }
    if (!event.shiftKey) return;
    if (event.key === "ArrowRight" || event.key === "ArrowUp") {
      event.preventDefault();
      request(
        within(inEffect() + 5 * (event.key === "ArrowRight" ? direction : 1)),
      );
    } else if (event.key === "ArrowLeft" || event.key === "ArrowDown") {
      event.preventDefault();
      request(
        within(inEffect() - 5 * (event.key === "ArrowLeft" ? direction : 1)),
      );
    }
  });

  return {
    show(next) {
      state = next;
      const requested = String(state.requested);
      if (document.activeElement !== field && field.value !== requested)
        field.value = requested;
      const actual = state.actual ?? inEffect();
      edge.min = String(widthRange.min);
      edge.max = String(most());
      edge.value = String(actual);
      edge.setAttribute("aria-valuetext", `${actual} ch`);
      // The page may be narrower than the request. Say what the rows have.
      const text =
        actual < state.requested ? `The page fits ${actual}ch here.` : "";
      if (note.textContent !== text) note.textContent = text;
    },
  };
}
