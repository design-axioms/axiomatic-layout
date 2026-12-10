// A small stand-in for the parts of the DOM that More uses, so its contract
// can be tested without a browser: parents and order, native focus, a
// popover, bubbling and capturing events, and a ResizeObserver whose
// deliveries the test controls. It models what the platform specifies, not
// one engine. Real engines are qualified separately.

import { inspect } from "node:util";

type Listener = (event: FakeEvent) => void;
interface Registration {
  readonly type: string;
  readonly listener: Listener;
  readonly capture: boolean;
}
interface ListenerOptions {
  signal?: AbortSignal;
  capture?: boolean;
}

export class FakeEvent {
  readonly type: string;
  target: FakeElement | FakeWindow | null = null;
  relatedTarget: FakeElement | null = null;
  key = "";
  repeat = false;
  button = 0;
  pointerId = 1;
  defaultPrevented = false;
  oldState: "open" | "closed" | undefined;
  newState: "open" | "closed" | undefined;
  constructor(type: string, init: Partial<FakeEvent> = {}) {
    this.type = type;
    Object.assign(this, init);
  }
  preventDefault() {
    this.defaultPrevented = true;
  }
}

class Target {
  readonly #registrations: Registration[] = [];
  addEventListener(
    type: string,
    listener: Listener,
    options: ListenerOptions = {},
  ) {
    const registration = { type, listener, capture: Boolean(options.capture) };
    this.#registrations.push(registration);
    options.signal?.addEventListener("abort", () => {
      const at = this.#registrations.indexOf(registration);
      if (at !== -1) this.#registrations.splice(at, 1);
    });
  }
  removeEventListener(type: string, listener: Listener) {
    const at = this.#registrations.findIndex(
      (entry) =>
        entry.type === type && entry.listener === listener && !entry.capture,
    );
    if (at !== -1) this.#registrations.splice(at, 1);
  }

  /** Listeners still registered: how a test sees that cleanup was complete. */
  get listening(): number {
    return this.#registrations.length;
  }
  /** As the platform does, an exception in a listener is reported and does
   * not reach whoever dispatched the event. */
  run(event: FakeEvent, capture: boolean, report: (error: unknown) => void) {
    for (const registration of [...this.#registrations])
      if (registration.type === event.type && registration.capture === capture)
        try {
          registration.listener(event);
        } catch (error) {
          report(error);
        }
  }
}

export class FakeWindow extends Target {
  readonly ResizeObserver = Deliveries as unknown as typeof ResizeObserver;
  [inspect.custom](): string {
    return `<${this.constructor.name}>`;
  }
}

const bubbling = new Set([
  "focusin",
  "focusout",
  "pointerdown",
  "pointerup",
  "pointercancel",
  "dragstart",
  "dragend",
  "keydown",
  "keyup",
  "click",
]);

export class FakeElement extends Target {
  readonly nodeType = 1;
  readonly tagName: string;
  readonly ownerDocument: FakeDocument;
  readonly attributes = new Map<string, string>();
  readonly children: FakeElement[] = [];
  parentNode: FakeElement | null = null;
  /** As the IDL attribute: zero or more for what the keyboard reaches. */
  tabIndex = -1;
  disabled = false;
  /** `display: none`, set by the application. */
  hidden = false;
  /** Counts the times this element left a parent: how a test sees a move. */
  detached = 0;
  /** Counts the times script focused this element. */
  focused = 0;
  /** Stands in for a custom element's reactions. */
  connected: (() => void) | undefined;
  attributeChanged: ((name: string) => void) | undefined;
  #open = false;
  /** The platform's "popover showing or hiding": a nested call fires no
   * events of its own. */
  #toggling = false;

  constructor(tagName: string, ownerDocument: FakeDocument) {
    super();
    this.tagName = tagName.toUpperCase();
    this.ownerDocument = ownerDocument;
    if (this.tagName === "A" || this.tagName === "BUTTON") this.tabIndex = 0;
  }
  [inspect.custom](): string {
    const id = this.getAttribute("id");
    return `<${this.constructor.name} ${this.localName}${id ? `#${id}` : ""}>`;
  }

  get localName() {
    return this.tagName.toLowerCase();
  }
  get parentElement() {
    return this.parentNode;
  }
  get isConnected(): boolean {
    return this === this.ownerDocument.body || !!this.parentNode?.isConnected;
  }
  get childNodes() {
    return this.children;
  }

  setAttribute(name: string, value: string) {
    this.attributes.set(name, value);
    this.attributeChanged?.(name);
  }
  getAttribute(name: string) {
    return this.attributes.get(name) ?? null;
  }
  hasAttribute(name: string) {
    return this.attributes.has(name);
  }
  removeAttribute(name: string) {
    if (!this.attributes.delete(name)) return;
    this.attributeChanged?.(name);
  }

  contains(other: FakeElement | null): boolean {
    for (let each = other; each; each = each.parentNode)
      if (each === this) return true;
    return false;
  }
  querySelectorAll(selector: string): FakeElement[] {
    if (selector !== "*") throw new Error(`Unsupported selector ${selector}`);
    return this.children.flatMap((child) => [
      child,
      ...child.querySelectorAll("*"),
    ]);
  }
  getRootNode() {
    return this.isConnected ? this.ownerDocument : this;
  }

  remove() {
    const siblings = this.parentNode?.children;
    if (!siblings) return;
    siblings.splice(siblings.indexOf(this), 1);
    this.parentNode = null;
    this.detached++;
    // Removing the focused element moves focus to the document without an
    // event, as the platform specifies.
    const document = this.ownerDocument;
    if (this.contains(document.activeElement)) document.activeElement = null;
    // A popover that leaves the document is hidden.
    for (const each of [this, ...this.querySelectorAll("*")])
      each.#open = false;
  }
  insertBefore(node: FakeElement, before: FakeElement | null) {
    if (before && before.parentNode !== this)
      throw new Error("NotFoundError: the reference is not a child");
    if (node.contains(this))
      throw new Error("HierarchyRequestError: a node cannot contain itself");
    node.remove();
    node.parentNode = this;
    if (before) this.children.splice(this.children.indexOf(before), 0, node);
    else this.children.push(node);
    for (const each of [node, ...node.querySelectorAll("*")])
      each.connected?.();
    return node;
  }
  append(...nodes: FakeElement[]) {
    for (const node of nodes) this.insertBefore(node, null);
  }

  /** Whether the browser would move focus here. */
  get focusable(): boolean {
    if (!this.isConnected || this.disabled || this.tabIndex < -1) return false;
    if (this.tabIndex < 0 && !this.hasAttribute("tabindex")) return false;
    for (let each: FakeElement | null = this; each; each = each.parentNode)
      if (
        each.hidden ||
        each.hasAttribute("inert") ||
        this.ownerDocument.invisible(each)
      )
        return false;
    return true;
  }
  focus(_options?: { preventScroll?: boolean }) {
    this.focused++;
    const document = this.ownerDocument;
    const from = document.activeElement;
    if (!this.focusable || from === this) return;
    // The document is active between the two events.
    document.activeElement = null;
    if (from) document.dispatch(from, "focusout", { relatedTarget: this });
    document.activeElement = this;
    document.dispatch(this, "focusin", { relatedTarget: from });
  }
  /** What a person does: leave whatever has focus, for somewhere else. */
  blur() {
    const document = this.ownerDocument;
    if (document.activeElement !== this) return;
    document.activeElement = null;
    document.dispatch(this, "focusout", {});
  }

  matches(selector: string): boolean {
    if (selector !== ":popover-open")
      throw new Error(`Unsupported selector ${selector}`);
    return this.#open;
  }
  showPopover() {
    if (!this.hasAttribute("popover"))
      throw new Error("NotSupportedError: not a popover");
    if (this.#open) return;
    this.ownerDocument.dispatch(this, "beforetoggle", {
      oldState: "closed",
      newState: "open",
    });
    this.#open = true;
    queueMicrotask(() =>
      this.ownerDocument.dispatch(this, "toggle", {
        oldState: "closed",
        newState: "open",
      }),
    );
  }
  hidePopover() {
    if (!this.hasAttribute("popover"))
      throw new Error("NotSupportedError: not a popover");
    if (!this.#open) return;
    const nested = this.#toggling;
    this.#toggling = true;
    try {
      if (!nested)
        this.ownerDocument.dispatch(this, "beforetoggle", {
          oldState: "open",
          newState: "closed",
        });
      // A handler may already have hidden it.
      if (!this.#open) return;
      this.#open = false;
      queueMicrotask(() =>
        this.ownerDocument.dispatch(this, "toggle", {
          oldState: "open",
          newState: "closed",
        }),
      );
    } finally {
      if (!nested) this.#toggling = false;
    }
  }
}

export class FakeDocument extends Target {
  readonly defaultView = new FakeWindow();
  readonly body: FakeElement;
  activeElement: FakeElement | null = null;
  /** What listeners threw: the page's reported errors. */
  readonly errors: unknown[] = [];
  /** Stands in for a stylesheet's `visibility: hidden`. */
  invisible: (element: FakeElement) => boolean = () => false;

  constructor() {
    super();
    this.body = new FakeElement("body", this);
  }
  [inspect.custom](): string {
    return `<${this.constructor.name}>`;
  }
  createElement(tagName: string) {
    return new FakeElement(tagName, this);
  }
  /** Capturing listeners from the document down, then the target, then
   * bubbling listeners up to the document. */
  dispatch(
    target: FakeElement,
    type: string,
    init: Partial<FakeEvent> = {},
  ): FakeEvent {
    const event = new FakeEvent(type, { ...init, target });
    const path: Target[] = [];
    for (let each: FakeElement | null = target; each; each = each.parentNode)
      path.push(each);
    if (target.isConnected) path.push(this);
    const report = (error: unknown) => this.errors.push(error);
    for (const each of path.toReversed()) each.run(event, true, report);
    for (const each of bubbling.has(type) ? path : path.slice(0, 1))
      each.run(event, false, report);
    return event;
  }
}

/** A ResizeObserver whose deliveries the test controls. */
export class Deliveries {
  static created: Deliveries[] = [];
  readonly targets = new Set<FakeElement>();
  readonly observations: FakeElement[] = [];
  readonly #callback: ResizeObserverCallback;
  constructor(callback: ResizeObserverCallback) {
    this.#callback = callback;
    Deliveries.created.push(this);
  }
  observe(target: FakeElement) {
    this.observations.push(target);
    this.targets.add(target);
  }
  unobserve(target: FakeElement) {
    this.targets.delete(target);
  }
  disconnect() {
    this.targets.clear();
  }
  /** Each report is `[target, inline size, block size]`, for both boxes.
   * A report for a box no longer observed is dropped, as the browser's is. */
  deliver(...reports: (readonly [FakeElement, number, number])[]) {
    const entries = reports
      .filter(([target]) => this.targets.has(target))
      .map(([target, inlineSize, blockSize]) => ({
        target,
        contentBoxSize: [{ inlineSize, blockSize }],
        borderBoxSize: [{ inlineSize, blockSize }],
      }));
    this.#callback(
      entries as unknown as ResizeObserverEntry[],
      this as unknown as ResizeObserver,
    );
  }
}

/** Lets queued microtasks and the one task after a gesture run. */
export const settle = () =>
  new Promise<void>((resolve) => setTimeout(resolve, 0));
