// Shared policy with @design-axioms/interaction's scrollableAxes.
export const SCROLL_OVERFLOW_TOLERANCE_PX = 2;

function permitsScroll(value: string): boolean {
  return value === "auto" || value === "scroll";
}

export function scrollableAxes(
  box: Pick<
    Element,
    "scrollWidth" | "clientWidth" | "scrollHeight" | "clientHeight"
  >,
  style: Pick<CSSStyleDeclaration, "overflowX" | "overflowY">,
) {
  return {
    x:
      permitsScroll(style.overflowX) &&
      box.scrollWidth - box.clientWidth > SCROLL_OVERFLOW_TOLERANCE_PX,
    y:
      permitsScroll(style.overflowY) &&
      box.scrollHeight - box.clientHeight > SCROLL_OVERFLOW_TOLERANCE_PX,
  };
}

export function isScrollable(element: Element): boolean {
  const view = element.ownerDocument.defaultView;
  if (!view) return false;
  const { x, y } = scrollableAxes(element, view.getComputedStyle(element));
  return x || y;
}

const excluded =
  '[hidden], [inert], [aria-hidden="true" i], [data-axm-mechanical]';

function rendered(element: Element): boolean {
  return (
    !element.closest(excluded) &&
    element.getClientRects().length > 0 &&
    element.ownerDocument.defaultView!.getComputedStyle(element).visibility ===
      "visible" &&
    (typeof element.checkVisibility !== "function" ||
      element.checkVisibility({ visibilityProperty: true }))
  );
}

function sequential(
  element: Element,
  pending: ReadonlyMap<Element, boolean>,
): boolean {
  // :disabled includes fieldset inheritance and the first legend exception.
  if (element.matches(':disabled, input[type="hidden" i]')) return false;
  const planned = pending.get(element);
  if (planned !== undefined) return planned;
  const raw = element.getAttribute("tabindex")?.trim();
  if (raw && /^[+-]?\d+$/.test(raw) && Number.isFinite(Number(raw)))
    return Number(raw) >= 0;
  // Do not treat an unregistered bare nested scrollport as a sequential stop:
  // WebKit (#190870 / #277290) skips it, so suppressing the outer registered
  // port would leave neither region keyboard reachable. A nested port
  // suppresses its ancestor only via a planned/published bridge stop or an
  // authored tabindex >= 0 (both checked above).
  return element.matches(
    'button, input, select, textarea, a[href], iframe, [contenteditable]:not([contenteditable="false" i]), audio[controls], video[controls], details > summary:first-of-type',
  );
}

export function needsScrollStop(
  element: HTMLElement,
  pending: ReadonlyMap<Element, boolean>,
): boolean {
  if (!isScrollable(element) || !rendered(element)) return false;
  for (const child of element.querySelectorAll("*")) {
    if (sequential(child, pending) && rendered(child)) return false;
  }
  return true;
}
