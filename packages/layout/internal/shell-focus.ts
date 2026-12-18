/**
 * Focusability, visibility, and focus-continuation helpers for `Shell`.
 *
 * @internal Owned by `shell.ts`; not exported from the package entry.
 */

export function isElementHidden(el: Element): boolean {
  return (
    el.hasAttribute("hidden") || (el as Partial<HTMLElement>).hidden === true
  );
}

export function setElementHidden(el: HTMLElement, hidden: boolean): void {
  if (hidden) {
    if (!el.hasAttribute("hidden")) el.setAttribute("hidden", "");
    el.hidden = true;
  } else {
    if (el.hasAttribute("hidden")) el.removeAttribute("hidden");
    el.hidden = false;
  }
}

export function getActiveElement(
  rootNode: Node,
  doc: Document,
): Element | null {
  if ("activeElement" in rootNode && rootNode.activeElement instanceof Object) {
    return (rootNode as Document | ShadowRoot).activeElement;
  }
  return doc.activeElement ?? null;
}

export function isLocallyVisible(el: Element): boolean {
  if (isElementHidden(el)) return false;
  if (typeof globalThis.getComputedStyle === "function") {
    const style = globalThis.getComputedStyle(el);
    if (style.display === "none" || style.visibility === "hidden") {
      return false;
    }
  }
  return true;
}

function isInsideDisabledFieldset(el: Element): boolean {
  let cur = el.parentElement;
  while (cur) {
    if (cur.localName === "fieldset" && cur.hasAttribute("disabled")) {
      let firstLegend: Element | null = null;
      for (const child of Array.from(cur.children ?? [])) {
        if (child.localName === "legend") {
          firstLegend = child;
          break;
        }
      }
      if (!firstLegend || !(el === firstLegend || firstLegend.contains(el))) {
        return true;
      }
    }
    cur = cur.parentElement;
  }
  return false;
}

function isInertElement(el: Element): boolean {
  for (let cur: Element | null = el; cur; cur = cur.parentElement) {
    if (cur.hasAttribute("inert")) return true;
  }
  return false;
}

function isFocusableCandidate(el: HTMLElement): boolean {
  if (!isLocallyVisible(el)) return false;
  if (isInertElement(el)) return false;
  if (
    (el as Partial<HTMLButtonElement>).disabled ||
    el.hasAttribute("disabled")
  )
    return false;
  const tag = el.localName;
  if (tag === "input" && (el as Partial<HTMLInputElement>).type === "hidden") {
    return false;
  }
  if (
    (tag === "button" ||
      tag === "input" ||
      tag === "select" ||
      tag === "textarea") &&
    isInsideDisabledFieldset(el)
  ) {
    return false;
  }
  const tabindexAttr = el.getAttribute("tabindex");
  if (tabindexAttr !== null) {
    const parsed = Number.parseInt(tabindexAttr, 10);
    return Number.isFinite(parsed) && parsed >= 0;
  }
  if (tag === "a") return el.hasAttribute("href");
  return (
    tag === "button" ||
    tag === "input" ||
    tag === "select" ||
    tag === "textarea" ||
    tag === "summary"
  );
}

/** Visits descendant elements of `root` in document pre-order in O(n) time. */
export function walkElements(root: Node, visit: (el: Element) => void): void {
  const start =
    "body" in root && (root as Document).body ? (root as Document).body : root;
  const stack: Element[] = [];
  const initial = (start as Element).children;
  if (initial) {
    for (let i = initial.length - 1; i >= 0; i--) {
      stack.push(initial[i]!);
    }
  }
  while (stack.length > 0) {
    const el = stack.pop()!;
    visit(el);
    const kids = el.children;
    if (kids && kids.length > 0) {
      for (let i = kids.length - 1; i >= 0; i--) {
        stack.push(kids[i]!);
      }
    }
  }
}

function collectFocusableCandidates(
  container: HTMLElement,
  skipAttribute: string,
): HTMLElement[] {
  const candidates: HTMLElement[] = [];
  const stack: Element[] = [];
  const initial = container.children;
  if (initial) {
    for (let i = initial.length - 1; i >= 0; i--) {
      stack.push(initial[i]!);
    }
  }
  while (stack.length > 0) {
    const el = stack.pop() as HTMLElement;
    if (!isLocallyVisible(el) || el.hasAttribute("inert")) continue;
    if (el.hasAttribute(skipAttribute)) continue;
    if (isFocusableCandidate(el)) candidates.push(el);
    const kids = el.children;
    if (kids && kids.length > 0) {
      for (let i = kids.length - 1; i >= 0; i--) {
        stack.push(kids[i]!);
      }
    }
  }
  return candidates;
}

export function focusMoved(
  intended: Element,
  before: Element | null,
  rootNode: Node,
  doc: Document,
): boolean {
  const after = getActiveElement(rootNode, doc);
  if (after === intended) return true;
  return after !== null && after !== before && after !== doc.body;
}

export function focusFirstVisibleIn(
  container: HTMLElement,
  rootNode: Node,
  doc: Document,
  skipAttribute: string,
): boolean {
  const before = getActiveElement(rootNode, doc);
  for (const candidate of collectFocusableCandidates(
    container,
    skipAttribute,
  )) {
    candidate.focus({ preventScroll: true });
    if (focusMoved(candidate, before, rootNode, doc)) return true;
  }
  if (!container.hasAttribute("tabindex")) {
    container.setAttribute("tabindex", "-1");
  }
  container.focus({ preventScroll: true });
  return focusMoved(container, before, rootNode, doc);
}

export function focusElementIfValid(
  el: HTMLElement | undefined | null,
  rootNode: Node,
  doc: Document,
  excludeContainer?: Element,
): boolean {
  if (
    !el ||
    isElementHidden(el) ||
    (el as Partial<HTMLButtonElement>).disabled ||
    el.hasAttribute("disabled") ||
    (excludeContainer && excludeContainer.contains(el))
  ) {
    return false;
  }
  const before = getActiveElement(rootNode, doc);
  el.focus({ preventScroll: true });
  if (!focusMoved(el, before, rootNode, doc)) return false;
  const after = getActiveElement(rootNode, doc);
  return !excludeContainer || !excludeContainer.contains(after);
}
