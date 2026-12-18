/**
 * Shared low-level DOM, attribute, style, and ResizeObserver probe helpers
 * used across the package's layout adapters.
 *
 * @internal Shared by the package's adapters; not exported from the package
 * entry.
 */

/** Marks inert measurement boxes the package appends. Skip them when listing members. */
export const mechanicalAttribute = "data-axm-mechanical";

/**
 * Creates an inert, `aria-hidden="true"` mechanical measurement element with
 * `data-axm-mechanical="<role>"`.
 */
export function createMechanical(
  doc: Document,
  role: string,
  tag: "div" | "li" | "span" = "div",
): HTMLElement {
  const element = doc.createElement(tag) as HTMLElement;
  element.setAttribute(mechanicalAttribute, role);
  element.setAttribute("aria-hidden", "true");
  element.setAttribute("inert", "");
  return element;
}

/**
 * Sets or removes an inline style property idempotently, removing an empty
 * `style=""` attribute after cleanup.
 */
export function setStyleProperty(
  element: Element,
  name: string,
  value: string | undefined,
): void {
  const style = (element as Partial<HTMLElement>).style;
  if (!style) return;
  const hasRead = typeof style.getPropertyValue === "function";
  if (value !== undefined) {
    if (!hasRead || style.getPropertyValue(name) !== value) {
      style.setProperty(name, value);
    }
  } else if (!hasRead || style.getPropertyValue(name) !== "") {
    style.removeProperty(name);
    if (element.getAttribute("style") === "") {
      element.removeAttribute("style");
    }
  }
}

/** Writes `name=value` only when it differs; reports whether it changed. */
export function setAttrIfChanged(
  element: Element,
  name: string,
  value: string,
): boolean {
  if (element.getAttribute(name) !== value) {
    element.setAttribute(name, value);
    return true;
  }
  return false;
}

/** Removes `name` only when present; reports whether it was removed. */
export function removeAttrIfPresent(element: Element, name: string): boolean {
  if (element.hasAttribute(name)) {
    element.removeAttribute(name);
    return true;
  }
  return false;
}

/**
 * Extracts the inline size of a rendered `ResizeObserverSize` box. A box
 * reported as `0×0` is not rendered (`undefined`), not a zero-width requirement.
 */
export function renderedInlineSize(
  size: ResizeObserverSize | undefined,
): number | undefined {
  return size && (size.inlineSize > 0 || size.blockSize > 0)
    ? size.inlineSize
    : undefined;
}

/**
 * Computes how many levels below `holderDepth` a slot target must sit so that
 * it is strictly deeper than any enclosing container's observer `extFloor`
 * (`holderDepth + below - 1 === extFloor + 1`, minimum `1`).
 */
export function slotPaddingDepth(
  holderDepth: number,
  extFloor: number,
): number {
  return extFloor > 0 ? Math.max(1, extFloor - holderDepth + 2) : 1;
}

/**
 * Appends `below - 1` nested `<div>`s under `holder` and returns the deepest
 * observed `target` (`holder` itself when `below <= 1`) together with the
 * outermost `padding` wrapper to remove on rebuild or disposal.
 */
export function padSlotTarget(
  doc: Document,
  holder: Element,
  below: number,
  markPaddingInert = false,
): { readonly target: Element; readonly padding: HTMLElement | undefined } {
  let target: Element = holder;
  let padding: HTMLElement | undefined;
  for (let level = 1; level < below; level++) {
    const next = doc.createElement("div") as HTMLElement;
    if (level === 1) {
      if (markPaddingInert) {
        next.setAttribute("aria-hidden", "true");
        next.setAttribute("inert", "");
      }
      padding = next;
    }
    target.append(next);
    target = next;
  }
  return { target, padding };
}

/**
 * Returns a trimmed preview (up to 40 chars) if `node` is a non-whitespace
 * text node (`nodeType === 3`), or `undefined` otherwise.
 */
export function bareTextPreview(node: Node): string | undefined {
  if (node.nodeType === 3 && /[^ \t\n\r\f]/.test(node.nodeValue ?? "")) {
    return (node.nodeValue ?? "").trim().slice(0, 40);
  }
  return undefined;
}
