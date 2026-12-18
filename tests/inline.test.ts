import assert from "node:assert/strict";
import { test } from "node:test";
import {
  AxiomaticLayout as SsrAxiomaticLayout,
  defineAxiomaticLayout as ssrDefineAxiomaticLayout,
  registerAuthoredComposition,
} from "../packages/layout/index.ts";
import { installInline, type InlineReport } from "../packages/layout/inline.ts";
import { Deliveries, FakeDocument, FakeElement } from "./more-dom.ts";

class InlineStyle {
  private readonly props = new Map<string, string>();
  private readonly element: InlineFakeElement;

  constructor(element: InlineFakeElement) {
    this.element = element;
  }

  getPropertyValue(name: string): string {
    return this.props.get(name) ?? "";
  }

  setProperty(name: string, value: string): void {
    if (value === "") {
      this.removeProperty(name);
      return;
    }
    this.props.set(name, value);
    this.syncAttr();
  }

  removeProperty(name: string): string {
    const prev = this.props.get(name) ?? "";
    this.props.delete(name);
    this.syncAttr();
    return prev;
  }

  clear(): void {
    this.props.clear();
  }

  loadFromString(raw: string): void {
    this.props.clear();
    for (const part of raw.split(";")) {
      const idx = part.indexOf(":");
      if (idx === -1) continue;
      const name = part.slice(0, idx).trim();
      const val = part.slice(idx + 1).trim();
      if (name) this.props.set(name, val);
    }
  }

  private syncAttr(): void {
    const serialized = [...this.props.entries()]
      .map(([k, v]) => `${k}: ${v}`)
      .join("; ");
    if (serialized === "") {
      this.element.attributes.delete("style");
    } else {
      this.element.attributes.set("style", serialized);
    }
  }
}

class InlineFakeText {
  readonly nodeType = 3;
  nodeValue: string;
  parentNode: InlineFakeElement | null = null;
  readonly ownerDocument: InlineFakeDocument;

  constructor(value: string, ownerDocument: InlineFakeDocument) {
    this.nodeValue = value;
    this.ownerDocument = ownerDocument;
  }

  get textContent(): string {
    return this.nodeValue;
  }

  remove(): void {
    if (!this.parentNode) return;
    const list = this.parentNode.rawNodes;
    const idx = list.indexOf(this);
    if (idx !== -1) list.splice(idx, 1);
    this.parentNode = null;
  }
}

type InlineChild = InlineFakeElement | InlineFakeText;

class InlineFakeElement extends FakeElement {
  readonly style: InlineStyle;
  readonly rawNodes: InlineChild[] = [];
  clientWidth = 0;
  boxWidth = 0;

  constructor(tagName: string, ownerDocument: InlineFakeDocument) {
    super(tagName, ownerDocument);
    this.style = new InlineStyle(this);
  }

  override get childNodes(): FakeElement[] {
    return this.rawNodes as unknown as FakeElement[];
  }

  override setAttribute(name: string, value: string): void {
    super.setAttribute(name, value);
    if (name === "style") this.style.loadFromString(value);
  }

  override removeAttribute(name: string): void {
    super.removeAttribute(name);
    if (name === "style") this.style.clear();
  }

  prepend(...nodes: Array<FakeElement | string>): void {
    for (let i = nodes.length - 1; i >= 0; i--) {
      const item = nodes[i]!;
      const node =
        typeof item === "string"
          ? new InlineFakeText(item, this.ownerDocument as InlineFakeDocument)
          : item;
      this.insertBefore(
        node as FakeElement,
        (this.rawNodes[0] as FakeElement | null) ?? null,
      );
    }
  }

  override append(...nodes: Array<FakeElement | string>): void {
    for (const item of nodes) {
      const node =
        typeof item === "string"
          ? new InlineFakeText(item, this.ownerDocument as InlineFakeDocument)
          : item;
      this.insertBefore(node as FakeElement, null);
    }
  }

  override insertBefore(
    node: FakeElement | InlineFakeText,
    before: FakeElement | null,
  ): FakeElement {
    if (node.nodeType === 3) {
      const textNode = node as InlineFakeText;
      textNode.remove();
      textNode.parentNode = this;
      if (before) {
        const idx = this.rawNodes.indexOf(before as InlineChild);
        if (idx === -1) throw new Error("NotFoundError");
        this.rawNodes.splice(idx, 0, textNode);
      } else {
        this.rawNodes.push(textNode);
      }
      return textNode as unknown as FakeElement;
    }
    const el = node as InlineFakeElement;
    el.remove();
    el.parentNode = this;
    if (before) {
      const rawIdx = this.rawNodes.indexOf(before as InlineChild);
      const childIdx = this.children.indexOf(before);
      if (rawIdx === -1) throw new Error("NotFoundError");
      this.rawNodes.splice(rawIdx, 0, el);
      this.children.splice(childIdx, 0, el);
    } else {
      this.rawNodes.push(el);
      this.children.push(el);
    }
    for (const each of [el, ...el.querySelectorAll("*")]) {
      each.connected?.();
    }
    return el;
  }

  override remove(): void {
    const parent = this.parentNode as InlineFakeElement | null;
    if (parent) {
      const rawIdx = parent.rawNodes.indexOf(this);
      if (rawIdx !== -1) parent.rawNodes.splice(rawIdx, 1);
    }
    super.remove();
  }

  getBoundingClientRect(): { width: number; height: number } {
    const doc = this.ownerDocument as InlineFakeDocument;
    if (this.getAttribute("data-axm-mechanical") === "inline-indent") {
      return { width: doc.indentStepPx, height: 0 };
    }
    if (this.getAttribute("data-axm-mechanical") === "inline-ruler") {
      return { width: doc.rulerWidthPx, height: 1 };
    }
    return { width: this.boxWidth, height: 20 };
  }
}

class FakeRange {
  private readonly doc: InlineFakeDocument;
  private startNode: InlineChild | InlineFakeElement | null = null;
  private endNode: InlineChild | InlineFakeElement | null = null;
  private startAfterFlag = false;
  private endBeforeFlag = false;

  constructor(doc: InlineFakeDocument) {
    this.doc = doc;
  }

  selectNode(node: Node): void {
    this.startNode = node as unknown as InlineChild;
    this.endNode = node as unknown as InlineChild;
    this.startAfterFlag = false;
    this.endBeforeFlag = false;
  }

  selectNodeContents(node: Node): void {
    this.startNode = node as unknown as InlineChild;
    this.endNode = node as unknown as InlineChild;
    this.startAfterFlag = false;
    this.endBeforeFlag = false;
  }

  setStartBefore(node: Node): void {
    this.startNode = node as unknown as InlineChild;
    this.startAfterFlag = false;
  }

  setStartAfter(node: Node): void {
    this.startNode = node as unknown as InlineChild;
    this.startAfterFlag = true;
  }

  setEndBefore(node: Node): void {
    this.endNode = node as unknown as InlineChild;
    this.endBeforeFlag = true;
  }

  setEndAfter(node: Node): void {
    this.endNode = node as unknown as InlineChild;
    this.endBeforeFlag = false;
  }

  getBoundingClientRect(): { width: number; height: number } {
    if (!this.startNode || !this.endNode) return { width: 0, height: 0 };
    if (
      this.startNode === this.endNode &&
      !this.startAfterFlag &&
      !this.endBeforeFlag
    ) {
      return { width: this.measureSubtree(this.startNode), height: 20 };
    }
    // Flatten document-order leaf tokens from body/root ancestor.
    let root: InlineFakeElement | null =
      this.startNode.nodeType === 1
        ? (this.startNode as InlineFakeElement)
        : this.startNode.parentNode;
    while (root?.parentNode) root = root.parentNode as InlineFakeElement;
    if (!root) return { width: 0, height: 0 };

    const flatTokens: Array<{ node: InlineChild; width: number }> = [];
    const visit = (cur: InlineChild): void => {
      if (cur.nodeType === 3) {
        flatTokens.push({
          node: cur,
          width: (cur as InlineFakeText).nodeValue.length * this.doc.pxPerChar,
        });
        return;
      }
      const el = cur as InlineFakeElement;
      if (
        el.getAttribute("data-axm-inline") === "source" ||
        el.hasAttribute("data-axm-mechanical")
      ) {
        return;
      }
      const children = el.rawNodes ?? el.children;
      if (children.length === 0) {
        flatTokens.push({ node: el, width: 0 });
        return;
      }
      for (const child of children) visit(child);
    };
    visit(root);

    const firstTokenOf = (target: InlineChild): number => {
      if (target.nodeType === 3) {
        return flatTokens.findIndex((t) => t.node === target);
      }
      const el = target as InlineFakeElement;
      return flatTokens.findIndex(
        (t) => t.node === el || el.contains(t.node as unknown as FakeElement),
      );
    };
    const lastTokenOf = (target: InlineChild): number => {
      if (target.nodeType === 3) {
        return flatTokens.findIndex((t) => t.node === target);
      }
      const el = target as InlineFakeElement;
      for (let i = flatTokens.length - 1; i >= 0; i--) {
        const t = flatTokens[i]!.node;
        if (t === el || el.contains(t as unknown as FakeElement)) return i;
      }
      return -1;
    };

    const startIdx = this.startAfterFlag
      ? lastTokenOf(this.startNode) + 1
      : firstTokenOf(this.startNode);
    const endIdx = this.endBeforeFlag
      ? firstTokenOf(this.endNode) - 1
      : lastTokenOf(this.endNode);
    if (startIdx < 0 || endIdx < startIdx) return { width: 0, height: 0 };
    let total = 0;
    for (let i = startIdx; i <= endIdx; i++) {
      total += flatTokens[i]!.width;
    }
    return { width: total, height: 20 };
  }

  private measureSubtree(node: InlineChild): number {
    if (node.nodeType === 3) {
      return (node as InlineFakeText).nodeValue.length * this.doc.pxPerChar;
    }
    const el = node as InlineFakeElement;
    if (
      el.getAttribute("data-axm-inline") === "source" ||
      el.hasAttribute("data-axm-mechanical")
    ) {
      return 0;
    }
    let sum = 0;
    for (const child of el.rawNodes) sum += this.measureSubtree(child);
    return sum;
  }
}

class InlineFakeFonts {
  status: string = "loaded";
  private readonly listeners = new Set<() => void>();
  readyResolver: (() => void) | undefined;
  readonly ready = new Promise<void>((resolve) => {
    this.readyResolver = resolve;
  });

  get listenerCount(): number {
    return this.listeners.size;
  }

  addEventListener(
    type: string,
    listener: () => void,
    options?: { signal?: AbortSignal },
  ): void {
    if (type !== "loadingdone") return;
    if (options?.signal?.aborted) return;
    this.listeners.add(listener);
    options?.signal?.addEventListener("abort", () => {
      this.listeners.delete(listener);
    });
  }

  triggerLoadingDone(): void {
    for (const fn of Array.from(this.listeners)) fn();
  }
}

class InlineFakeDocument extends FakeDocument {
  pxPerChar = 10;
  indentStepPx = 20;
  rulerWidthPx = 800; // 8ch per column at 100ch
  readonly fonts = new InlineFakeFonts();

  override createElement(tagName: string): InlineFakeElement {
    return new InlineFakeElement(tagName, this);
  }

  createRange(): Range {
    return new FakeRange(this) as unknown as Range;
  }
}

function makeInlineEl(
  doc: InlineFakeDocument,
  tag: string,
  attrs: Record<string, string>,
  ...children: Array<InlineFakeElement | string>
): InlineFakeElement {
  const el = doc.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    el.setAttribute(k, v);
  }
  el.append(...children);
  return el;
}

function withRafQueue(fn: (flushRaf: () => void) => void): void {
  const queue: FrameRequestCallback[] = [];
  const prevRaf = globalThis.requestAnimationFrame;
  const prevCancel = globalThis.cancelAnimationFrame;
  globalThis.requestAnimationFrame = (cb: FrameRequestCallback) => {
    queue.push(cb);
    return queue.length;
  };
  globalThis.cancelAnimationFrame = () => {
    queue.length = 0;
  };
  try {
    fn(() => {
      const batch = queue.splice(0, queue.length);
      for (const cb of batch) cb(0);
    });
  } finally {
    globalThis.requestAnimationFrame = prevRaf;
    globalThis.cancelAnimationFrame = prevCancel;
  }
}

test("proportional mode: Wadler-Lindig suffixBeforeBreak, nested span breaks, indent accumulation, and dispose cleanup", () => {
  const doc = new InlineFakeDocument();
  doc.pxPerChar = 10;
  doc.indentStepPx = 20;

  // Build: export function fn(<break><group params><group opts>{<break>a: 1;<break>b: 2}</group></group>): Reg
  const root = makeInlineEl(doc, "div", { "data-axm": "InlineSwitcher" });
  root.clientWidth = 500;

  const brFn = makeInlineEl(doc, "span", { "data-axm-inline": "break" });
  const brOpt1 = makeInlineEl(
    doc,
    "span",
    { "data-axm-inline": "break" },
    makeInlineEl(doc, "span", { "data-axm-inline": "flat" }, " "),
  );
  // Break nested inside a syntax-highlighting span!
  const hlSpan = makeInlineEl(
    doc,
    "span",
    { class: "hl-punct" },
    makeInlineEl(
      doc,
      "span",
      { "data-axm-inline": "break" },
      makeInlineEl(doc, "span", { "data-axm-inline": "flat" }, " "),
    ),
  );
  const brOpt2 = hlSpan.children[0] as InlineFakeElement;
  const optsGroup = makeInlineEl(
    doc,
    "span",
    {
      "data-axm-inline": "group",
      "data-axm-group-label": "opts",
      "data-axm-indent": "1",
    },
    "{",
    brOpt1,
    "a: 1;",
    hlSpan,
    "b: 2}",
  );
  // Hidden source element should be ignored in layout and measurements.
  const sourceEl = makeInlineEl(
    doc,
    "span",
    { "data-axm-inline": "source" },
    "VERY_LONG_CANONICAL_SOURCE_THAT_MUST_NOT_AFFECT_WIDTH",
  );
  const fnGroup = makeInlineEl(
    doc,
    "span",
    {
      "data-axm-inline": "group",
      "data-axm-group-label": "fn",
      "data-axm-indent": "1",
    },
    "fn(",
    brFn,
    optsGroup,
    sourceEl,
    "): Reg",
  );
  root.append(fnGroup);
  doc.body.append(root);

  const reports: InlineReport[] = [];
  const reg = installInline(root as unknown as HTMLElement, {
    onUpdate: (r) => reports.push(r),
  });

  // At 500px, everything fits flat: "fn(" (30) + "{ a: 1; b: 2}" (130) + "): Reg" (60) = 220px <= 500px
  assert.equal(fnGroup.getAttribute("data-axm-inline-state"), "flat");
  assert.equal(optsGroup.getAttribute("data-axm-inline-state"), "flat");
  assert.equal(brFn.hasAttribute("data-axm-inline-active"), false);
  assert.equal(brOpt2.hasAttribute("data-axm-inline-active"), false);
  assert.equal(root.hasAttribute("data-axm-measuring"), false);
  assert.equal(reports.at(-1)?.mode, "proportional");
  assert.equal(reports.at(-1)?.groups[0]?.suffixBeforeBreak, 0);

  // Shrink via ResizeObserver to 180px:
  // fnGroup (220px) breaks, cursor at brFn -> 1 unit (20px).
  // optsGroup at lineX=20 has flatWidth=130 + suffixBeforeBreak("): Reg"=60) = 210 > 180 -> optsGroup MUST break because of suffixBeforeBreak!
  const observer = Deliveries.created.at(-1)!;
  withRafQueue((flush) => {
    observer.deliver([root, 180, 20]);
    flush();
  });

  assert.equal(fnGroup.getAttribute("data-axm-inline-state"), "break");
  assert.equal(optsGroup.getAttribute("data-axm-inline-state"), "break");
  assert.equal(brFn.hasAttribute("data-axm-inline-active"), true);
  assert.equal(
    brFn.style.getPropertyValue("--axm-inline-indent"),
    "calc(1 * var(--axm-inline-indent-step, 1.25em))",
  );
  // Nested break inside hlSpan gets active + accumulated indent (1 + 1 = 2)!
  assert.equal(brOpt2.hasAttribute("data-axm-inline-active"), true);
  assert.equal(
    brOpt2.style.getPropertyValue("--axm-inline-indent"),
    "calc(2 * var(--axm-inline-indent-step, 1.25em))",
  );
  assert.equal(reports.at(-1)?.groups[1]?.suffixBeforeBreak, 60);

  // Explicit data-axm-indent on break overrides accumulated group indent.
  brOpt1.setAttribute("data-axm-indent", "4");
  reg.refresh();
  assert.equal(
    brOpt1.style.getPropertyValue("--axm-inline-indent"),
    "calc(4 * var(--axm-inline-indent-step, 1.25em))",
  );

  // Dispose cleans up every owned attribute, style property, probe, and observer target.
  reg.dispose();
  assert.equal(fnGroup.hasAttribute("data-axm-inline-state"), false);
  assert.equal(optsGroup.hasAttribute("data-axm-inline-state"), false);
  assert.equal(brFn.hasAttribute("data-axm-inline-active"), false);
  assert.equal(brOpt2.hasAttribute("data-axm-inline-active"), false);
  assert.equal(brOpt1.style.getPropertyValue("--axm-inline-indent"), "");
  assert.equal(brOpt1.hasAttribute("style"), false);
  assert.equal(root.hasAttribute("data-axm-measuring"), false);
  assert.equal(
    root.children.some((c) => c.hasAttribute("data-axm-mechanical")),
    false,
  );
  assert.equal(observer.targets.size, 0);
  assert.equal(doc.fonts.listenerCount, 0);
});

test("shared SwitcherCoordinator reuses document ResizeObserver, filters < 0.25px jitter, coalesces per delivery, and handles fonts loadingdone", () => {
  const doc = new InlineFakeDocument();
  doc.pxPerChar = 10;
  const switcher = makeInlineEl(
    doc,
    "div",
    { "data-axm": "Switcher" },
    makeInlineEl(doc, "a", { "data-axm-atom": "" }, "One"),
  );
  const root = makeInlineEl(
    doc,
    "div",
    { "data-axm": "InlineSwitcher" },
    makeInlineEl(
      doc,
      "span",
      { "data-axm-inline": "group" },
      "alpha",
      makeInlineEl(doc, "span", { "data-axm-inline": "break" }, " "),
      "beta",
    ),
  );
  root.clientWidth = 200;
  doc.body.append(switcher, root);

  const observersBefore = Deliveries.created.length;
  const switcherReg = registerAuthoredComposition(
    switcher as unknown as HTMLElement,
  );
  let updates = 0;
  const reg = installInline(root as unknown as HTMLElement, {
    onUpdate: () => {
      updates++;
    },
  });
  // Reuses the document's single SwitcherCoordinator ResizeObserver!
  assert.equal(Deliveries.created.length, observersBefore + 1);
  assert.equal(updates, 1);
  assert.equal(doc.fonts.listenerCount, 1);

  const observer = Deliveries.created.at(-1)!;
  // Multiple >= 0.25px deliveries in one delivery (root + probe) coalesce into a single rAF update!
  const probeClip = root.children.find(
    (c) => c.getAttribute("data-axm-mechanical") === "inline-ruler-clip",
  )!;
  const probe = probeClip.children.find(
    (c) => c.getAttribute("data-axm-mechanical") === "inline-indent",
  )!;
  withRafQueue((flush) => {
    observer.deliver([root, 200, 20]);
    flush();
    assert.equal(updates, 2); // initial observation recorded

    // Sub-threshold 0.1px jitter should be ignored!
    observer.deliver([root, 200.1, 20]);
    flush();
    assert.equal(updates, 2);

    // Multiple >= 0.25px deliveries in one delivery (root + probe) coalesce into a single rAF update!
    observer.deliver([root, 150, 20]);
    observer.deliver([root, 80, 20], [probe, 20, 0]);
    flush();
    assert.equal(updates, 3);
  });

  // Font loadingdone invalidates cache and re-runs layout.
  doc.pxPerChar = 20;
  doc.fonts.triggerLoadingDone();
  assert.equal(updates, 4);
  assert.equal(
    root.children[0]!.getAttribute("data-axm-inline-state"),
    "break",
  );

  reg.dispose();
  switcherReg.dispose();
  assert.equal(doc.fonts.listenerCount, 0);
  doc.fonts.triggerLoadingDone();
  assert.equal(updates, 4);
});

test("monospace mode: 100ch ruler, UTF-16 counting, flat[data-uncopied], source/ignoreElement, multi-line & availableWidth", () => {
  const doc = new InlineFakeDocument();
  doc.rulerWidthPx = 1000; // 1ch = 10px

  const pre = makeInlineEl(doc, "pre", {
    "data-axm": "InlineSwitcher",
    "data-axm-inline-mode": "monospace",
  });
  pre.clientWidth = 250; // 25 columns

  // Line 1: const msg = <group><break data-axm-indent="2"><source>\n  </source><flat data-uncopied> </flat></break>"😀hello world!"</group>;
  // Notice "😀" is 2 UTF-16 code units! Total line = 12 + 1 + 15 + 1 = 29 cols (> 25).
  const sourceBreak = makeInlineEl(
    doc,
    "span",
    { "data-axm-inline": "source" },
    "\n  ",
  );
  const flatBreak = makeInlineEl(
    doc,
    "span",
    { "data-axm-inline": "flat", "data-uncopied": "" },
    " ",
  );
  const brLine1 = makeInlineEl(
    doc,
    "span",
    { "data-axm-inline": "break", "data-axm-indent": "2" },
    sourceBreak,
    flatBreak,
  );
  const ignoredBadge = makeInlineEl(
    doc,
    "span",
    { class: "ignored-badge" },
    "IGNORED_BADGE_TEXT_1234567890",
  );
  const uncopiedTag = makeInlineEl(
    doc,
    "span",
    { "data-uncopied": "" },
    "UNCOPIED_ANNOTATION_TEXT",
  );
  const grpLine1 = makeInlineEl(
    doc,
    "span",
    { "data-axm-inline": "group" },
    brLine1,
    '"😀hello world!"',
    ignoredBadge,
    uncopiedTag,
  );
  const line1 = makeInlineEl(
    doc,
    "span",
    { "data-axm-inline": "line" },
    "const msg = ",
    grpLine1,
    ";",
  );

  // Line 2 inside a collapsed fold (availableWidth returns undefined -> skipped!)
  const grpLine2 = makeInlineEl(
    doc,
    "span",
    { "data-axm-inline": "group" },
    "veryLongLineInsideCollapsedFold()",
    makeInlineEl(doc, "span", {
      "data-axm-inline": "break",
      "data-axm-indent": "4",
    }),
    "tail",
  );
  const line2 = makeInlineEl(
    doc,
    "span",
    { "data-axm-inline": "line", class: "folded-line" },
    grpLine2,
  );
  const foldTarget = makeInlineEl(doc, "div", { class: "fold-box" }, line2);

  pre.append(line1, foldTarget);
  doc.body.append(pre);

  let foldOpen = false;
  const reports: InlineReport[] = [];
  const reg = installInline(pre as unknown as HTMLElement, {
    observeTargets: [foldTarget as unknown as HTMLElement],
    ignoreElement: (el) => el.getAttribute("class") === "ignored-badge",
    availableWidth: (line, rootInner) =>
      line.getAttribute("class")?.includes("folded-line")
        ? foldOpen
          ? 120
          : undefined
        : rootInner,
    onUpdate: (r) => reports.push(r),
  });

  // Mechanical 100ch ruler prepended inside clipped holder with aria-hidden and data-uncopied
  const clipHolder = pre.children[0]!;
  assert.equal(
    clipHolder.getAttribute("data-axm-mechanical"),
    "inline-ruler-clip",
  );
  const ruler = clipHolder.children[0]!;
  assert.equal(ruler.getAttribute("data-axm-mechanical"), "inline-ruler");
  assert.equal(ruler.getAttribute("aria-hidden"), "true");
  assert.equal(ruler.hasAttribute("data-uncopied"), true);

  // Line 1 broken (29 > 25), indent = 2ch. Line 2 skipped!
  assert.equal(grpLine1.getAttribute("data-axm-inline-state"), "break");
  assert.equal(brLine1.hasAttribute("data-axm-inline-active"), true);
  assert.equal(brLine1.style.getPropertyValue("--axm-inline-indent"), "2ch");
  assert.equal(grpLine2.hasAttribute("data-axm-inline-state"), false);
  assert.equal(reports.at(-1)?.mode, "monospace");
  assert.equal(reports.at(-1)?.columns, 25);

  // Open fold and deliver resize on observeTarget
  foldOpen = true;
  const observer = Deliveries.created.at(-1)!;
  withRafQueue((flush) => {
    observer.deliver([foldTarget, 120, 20]);
    flush();
  });
  assert.equal(grpLine2.getAttribute("data-axm-inline-state"), "break");
  assert.equal(
    (grpLine2.children[0] as InlineFakeElement).style.getPropertyValue(
      "--axm-inline-indent",
    ),
    "4ch",
  );

  // Widen pre to 300px (30 cols) -> Line 1 fits flat (29 <= 30)!
  withRafQueue((flush) => {
    observer.deliver([pre, 300, 20]);
    flush();
  });
  assert.equal(grpLine1.getAttribute("data-axm-inline-state"), "flat");
  assert.equal(brLine1.hasAttribute("data-axm-inline-active"), false);
  assert.equal(brLine1.style.getPropertyValue("--axm-inline-indent"), "");

  reg.dispose();
  assert.equal(
    pre.children.some((c) => c.hasAttribute("data-axm-mechanical")),
    false,
  );
  assert.equal(grpLine1.hasAttribute("data-axm-inline-state"), false);
  assert.equal(grpLine2.hasAttribute("data-axm-inline-state"), false);
  assert.equal(observer.targets.size, 0);
});

test('claims refusal and <axiomatic-layout> integration for data-axm="InlineSwitcher"', async () => {
  assert.equal(typeof ssrDefineAxiomaticLayout, "function");
  assert.equal(typeof SsrAxiomaticLayout, "function");

  const doc = new InlineFakeDocument();
  const root = makeInlineEl(
    doc,
    "div",
    { "data-axm": "InlineSwitcher" },
    makeInlineEl(doc, "span", { "data-axm-inline": "group" }, "hello"),
  );
  root.clientWidth = 300;
  doc.body.append(root);

  const reg = registerAuthoredComposition(root as unknown as HTMLElement);
  assert.equal(root.children[0]!.getAttribute("data-axm-inline-state"), "flat");

  // Duplicate installInline on the same root throws via claims.ts
  assert.throws(
    () => installInline(root as unknown as HTMLElement),
    /already belongs to/,
  );

  // Switching data-axm from InlineSwitcher to Stack and calling refresh() disposes inline attrs/probes cleanly
  root.setAttribute("data-axm", "Stack");
  const atomChild = root.children[0]!;
  atomChild.setAttribute("data-axm-atom", "");
  reg.refresh();
  assert.equal(atomChild.hasAttribute("data-axm-inline-state"), false);
  assert.equal(root.getAttribute("data-axm-level"), "1");

  reg.dispose();
});

test("Codex regressions: probe rebind on replaceChildren, ownership release on move, ignored elements in proportional range, and 0px indent step", () => {
  const doc = new InlineFakeDocument();
  doc.pxPerChar = 10;
  doc.indentStepPx = 0; // Valid zero-width --axm-inline-indent-step: 0px

  // 1. Valid 0px indent step + ignored elements excluded in proportional mode:
  //    outer ("fn(" = 30px) + break + inner ("abc" = 30px + 200px ignored badge) + tail ("xyz" = 30px)
  //    With 0px indent step and ignored badge excluded, inner fits at 70px (0 + 30 + 30 = 60 <= 70).
  const root = makeInlineEl(doc, "div", { "data-axm": "InlineSwitcher" });
  root.clientWidth = 70;

  const badge = makeInlineEl(
    doc,
    "span",
    { class: "ignored-badge" },
    "TWENTY_CHAR_BADGE_20",
  );
  const uncopied = makeInlineEl(
    doc,
    "span",
    { "data-uncopied": "" },
    "TEN_CHARS_",
  );
  const inner = makeInlineEl(
    doc,
    "span",
    { "data-axm-inline": "group", "data-axm-indent": "1" },
    "abc",
    badge,
  );
  const outer = makeInlineEl(
    doc,
    "span",
    { "data-axm-inline": "group", "data-axm-indent": "1" },
    "fn(",
    makeInlineEl(doc, "span", { "data-axm-inline": "break" }),
    inner,
    uncopied,
    "xyz",
  );
  root.append(outer);
  doc.body.append(root);

  const reg = installInline(root as unknown as HTMLElement, {
    ignoreElement: (el) => el.getAttribute("class") === "ignored-badge",
  });
  // outer (90px > 70px) breaks, inner (30px + suffix 30px = 60px at lineX=0 because indentStepPx=0) stays flat!
  assert.equal(outer.getAttribute("data-axm-inline-state"), "break");
  assert.equal(inner.getAttribute("data-axm-inline-state"), "flat");

  // 2. Replace root children (detaching probe) -> refresh() -> probe rebinds to ResizeObserver
  const oldProbeClip = root.children.find(
    (c) => c.getAttribute("data-axm-mechanical") === "inline-ruler-clip",
  )!;
  for (const child of [...root.children]) child.remove();
  const movedGroup = makeInlineEl(
    doc,
    "span",
    { "data-axm-inline": "group" },
    "alpha",
    makeInlineEl(doc, "span", { "data-axm-inline": "break" }, " "),
    "beta",
  );
  root.append(movedGroup);
  reg.refresh();
  const newProbeClip = root.children.find(
    (c) => c.getAttribute("data-axm-mechanical") === "inline-ruler-clip",
  )!;
  const newIndentProbe = newProbeClip.children.find(
    (c) => c.getAttribute("data-axm-mechanical") === "inline-indent",
  )!;
  const newFontProbe = newProbeClip.children.find(
    (c) => c.getAttribute("data-axm-mechanical") === "inline-font",
  )!;
  const observer = Deliveries.created.at(-1)!;
  assert.ok(observer.targets.has(newIndentProbe));
  assert.ok(observer.targets.has(newFontProbe));
  assert.ok(newProbeClip === oldProbeClip);

  // Even when indent step stays fixed at 0px, resizing inline-font probe invalidates cached flat widths!
  doc.pxPerChar = 20;
  withRafQueue((flush) => {
    observer.deliver([newFontProbe, 1200, 1]);
    flush();
  });
  assert.equal(movedGroup.getAttribute("data-axm-inline-state"), "break");

  // 3. Moving movedGroup to a destination root + refreshing both releases cleanup ownership
  doc.pxPerChar = 10;
  const destRoot = makeInlineEl(doc, "div", { "data-axm": "InlineSwitcher" });
  destRoot.clientWidth = 500;
  doc.body.append(destRoot);
  destRoot.append(movedGroup);
  reg.refresh();
  const destReg = installInline(destRoot as unknown as HTMLElement);
  assert.equal(movedGroup.getAttribute("data-axm-inline-state"), "flat");

  // Disposing source registration must NOT strip destination group's state!
  reg.dispose();
  assert.equal(movedGroup.getAttribute("data-axm-inline-state"), "flat");

  destReg.dispose();
  assert.equal(movedGroup.hasAttribute("data-axm-inline-state"), false);
  assert.equal(observer.targets.size, 0);
});

test("Codex round-2 regressions: monospace hidden/ignored breaks and overlapping inline registrations", () => {
  const doc = new InlineFakeDocument();
  doc.rulerWidthPx = 1000; // 1ch = 10px

  // 1. Monospace hidden/ignored break must NOT reset column to 0:
  //    10 cols available: "abcdef" (6) + <break hidden> + <group>"123456"</group> (6)
  //    With hidden break ignored, group starts at col 6 and 6 + 6 = 12 > 10 -> MUST break!
  const pre = makeInlineEl(doc, "pre", {
    "data-axm": "InlineSwitcher",
    "data-axm-inline-mode": "monospace",
  });
  pre.clientWidth = 100; // 10 cols
  const hiddenBreak = makeInlineEl(doc, "span", {
    "data-axm-inline": "break",
    hidden: "",
  });
  const ignoredBreak = makeInlineEl(doc, "span", {
    "data-axm-inline": "break",
    class: "skip-break",
  });
  const innerGrp = makeInlineEl(
    doc,
    "span",
    { "data-axm-inline": "group" },
    "123",
    makeInlineEl(doc, "span", {
      "data-axm-inline": "break",
      "data-axm-indent": "2",
    }),
    "456",
  );
  const outerGrp = makeInlineEl(
    doc,
    "span",
    { "data-axm-inline": "group" },
    "abcdef",
    hiddenBreak,
    ignoredBreak,
    innerGrp,
  );
  pre.append(outerGrp);
  doc.body.append(pre);

  const monoReg = installInline(pre as unknown as HTMLElement, {
    ignoreElement: (el) => el.getAttribute("class") === "skip-break",
  });
  assert.equal(outerGrp.getAttribute("data-axm-inline-state"), "break");
  assert.equal(innerGrp.getAttribute("data-axm-inline-state"), "break");
  assert.equal(hiddenBreak.hasAttribute("data-axm-inline-active"), false);
  assert.equal(ignoredBreak.hasAttribute("data-axm-inline-active"), false);

  // 2. Overlapping inline registrations rejected in BOTH orders without mutating DOM!
  assert.throws(
    () => installInline(innerGrp as unknown as HTMLElement),
    /already belongs to/,
  );
  // Inner still retains outer's state!
  assert.equal(innerGrp.getAttribute("data-axm-inline-state"), "break");
  monoReg.dispose();

  // Reverse order: register inner first, then outer -> outer throws!
  const innerReg = installInline(innerGrp as unknown as HTMLElement, {
    mode: "monospace",
  });
  assert.throws(
    () => installInline(pre as unknown as HTMLElement),
    /already belongs to/,
  );
  assert.equal(outerGrp.hasAttribute("data-axm-inline-state"), false);
  innerReg.dispose();

  // 3. Dynamically inserting a flat group+break, refreshing, moving it out, and disposing source releases flat break claim!
  const src = makeInlineEl(doc, "div", { "data-axm": "InlineSwitcher" });
  src.clientWidth = 500;
  const dst = makeInlineEl(doc, "div", { "data-axm": "InlineSwitcher" });
  dst.clientWidth = 500;
  doc.body.append(src, dst);
  const srcReg = installInline(src as unknown as HTMLElement);
  const dynamicBr = makeInlineEl(
    doc,
    "span",
    { "data-axm-inline": "break" },
    " ",
  );
  const dynamicGrp = makeInlineEl(
    doc,
    "span",
    { "data-axm-inline": "group" },
    "x",
    dynamicBr,
    "y",
  );
  src.append(dynamicGrp);
  srcReg.refresh();
  assert.equal(dynamicGrp.getAttribute("data-axm-inline-state"), "flat");

  dst.append(dynamicGrp);
  srcReg.refresh();
  srcReg.dispose();
  const dstReg = installInline(dst as unknown as HTMLElement);
  assert.equal(dynamicGrp.getAttribute("data-axm-inline-state"), "flat");
  dstReg.dispose();
});

test("proportional measurement with ignored elements measures each leaf once", () => {
  const doc = new InlineFakeDocument();
  doc.pxPerChar = 10;

  let rangeMeasures = 0;
  const origCreateRange = doc.createRange.bind(doc);
  doc.createRange = () => {
    const r = origCreateRange();
    const origRect = r.getBoundingClientRect.bind(r);
    r.getBoundingClientRect = () => {
      rangeMeasures += 1;
      return origRect();
    };
    return r;
  };

  const badge = makeInlineEl(
    doc,
    "span",
    { class: "ignored-badge" },
    "IGNORED_BADGE",
  );
  const innerBr = makeInlineEl(
    doc,
    "span",
    { "data-axm-inline": "break" },
    " ",
  );
  const inner = makeInlineEl(
    doc,
    "span",
    { "data-axm-inline": "group" },
    "a",
    innerBr,
    "b",
    badge,
  );
  const outer = makeInlineEl(
    doc,
    "div",
    { "data-axm": "InlineSwitcher", "data-axm-inline": "group" },
    "fn(",
    inner,
    ")",
  );
  outer.clientWidth = 200;
  doc.body.append(outer);

  const reg = installInline(outer as unknown as HTMLElement, {
    ignoreElement: (el) => el.getAttribute("class") === "ignored-badge",
  });
  // 5 leaf/break measurements total ("fn(", "a", innerBr, "b", ")") — no double pass.
  assert.equal(rangeMeasures, 5);
  assert.equal(outer.getAttribute("data-axm-inline-state"), "flat");
  assert.equal(inner.getAttribute("data-axm-inline-state"), "flat");
  reg.dispose();
});
