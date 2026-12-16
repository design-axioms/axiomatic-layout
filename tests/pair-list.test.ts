import assert from "node:assert/strict";
import { test } from "node:test";
import { registerAuthoredComposition } from "../packages/layout/index.ts";
import {
  createPairList,
  pairsLayoutAttribute,
} from "../packages/layout/internal/pair-list.ts";
import { SwitcherCoordinator } from "../packages/layout/internal/switcher-coordinator.ts";
import {
  Deliveries,
  FakeDocument,
  FakeElement,
  FakeWindow,
} from "./more-dom.ts";

class PairStyle {
  private readonly props = new Map<
    string,
    { value: string; priority: string }
  >();
  private readonly element: PairFakeElement;

  constructor(element: PairFakeElement) {
    this.element = element;
  }

  get whiteSpace(): string {
    return this.getPropertyValue("white-space");
  }
  set whiteSpace(value: string) {
    this.setProperty("white-space", value);
  }

  getPropertyValue(name: string): string {
    return this.props.get(name)?.value ?? "";
  }
  getPropertyPriority(name: string): string {
    return this.props.get(name)?.priority ?? "";
  }
  setProperty(name: string, value: string, priority = ""): void {
    if (value === "") {
      this.removeProperty(name);
      return;
    }
    this.props.set(name, { value, priority });
    this.syncAttr();
  }
  removeProperty(name: string): string {
    const prev = this.props.get(name)?.value ?? "";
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
      let val = part.slice(idx + 1).trim();
      let priority = "";
      if (val.endsWith("!important")) {
        priority = "important";
        val = val.slice(0, -"!important".length).trim();
      }
      if (name) this.props.set(name, { value: val, priority });
    }
  }
  private syncAttr(): void {
    const serialized = [...this.props.entries()]
      .map(([k, v]) => `${k}: ${v.value}${v.priority ? ` !${v.priority}` : ""}`)
      .join("; ");
    this.element.attributes.set("style", serialized);
  }
}

class PairFakeElement extends FakeElement {
  readonly style: PairStyle;
  naturalWidth = 0;
  measureCount = 0;

  constructor(tagName: string, ownerDocument: FakeDocument) {
    super(tagName, ownerDocument);
    this.style = new PairStyle(this);
  }

  override setAttribute(name: string, value: string): void {
    super.setAttribute(name, value);
    if (name === "style") this.style.loadFromString(value);
  }

  override removeAttribute(name: string): void {
    super.removeAttribute(name);
    if (name === "style") this.style.clear();
  }

  getBoundingClientRect(): { width: number; height: number } {
    this.measureCount++;
    return { width: this.naturalWidth, height: this.naturalWidth > 0 ? 20 : 0 };
  }
}

class PairFakeWindow extends FakeWindow {
  private readonly computedProps: Map<unknown, Map<string, string>>;

  constructor(computedProps: Map<unknown, Map<string, string>>) {
    super();
    this.computedProps = computedProps;
  }

  getComputedStyle(el: unknown) {
    const map = this.computedProps.get(el);
    return {
      getPropertyValue(name: string) {
        return map?.get(name) ?? "";
      },
    };
  }
}

class PairFakeDocument extends FakeDocument {
  readonly computedProps = new Map<unknown, Map<string, string>>();
  override readonly defaultView = new PairFakeWindow(this.computedProps);

  override createElement(tagName: string): PairFakeElement {
    return new PairFakeElement(tagName, this);
  }
}

function makePairList(doc: PairFakeDocument, keys: readonly number[]) {
  const dl = doc.createElement("dl");
  dl.setAttribute("data-axm", "PairList");
  const dts: PairFakeElement[] = [];
  const rows: PairFakeElement[] = [];
  for (const width of keys) {
    const row = doc.createElement("div");
    row.setAttribute("data-axm-pair-row", "");
    const dt = doc.createElement("dt");
    dt.naturalWidth = width;
    const dd = doc.createElement("dd");
    row.append(dt, dd);
    dl.append(row);
    dts.push(dt);
    rows.push(row);
  }
  doc.body.append(dl);
  return { dl, dts, rows };
}

function maxLiveKeyWidth(dl: PairFakeElement): number {
  let max = 0;
  for (const child of dl.children) {
    if (!child.hasAttribute("data-axm-pair-row")) continue;
    if (child.hasAttribute("hidden")) continue;
    const dt = child.children.find((c) => c.localName === "dt") as
      PairFakeElement | undefined;
    if (!dt || dt.hasAttribute("hidden")) continue;
    if (dt.naturalWidth > max) max = dt.naturalWidth;
  }
  return max;
}

function deliverPairList(
  observer: Deliveries,
  dl: PairFakeElement,
  {
    slot = 720,
    gap = 20,
    valueMin = 208,
    ceiling = 400,
    maxKey = maxLiveKeyWidth(dl),
  }: {
    slot?: number;
    gap?: number;
    valueMin?: number;
    ceiling?: number;
    maxKey?: number;
  } = {},
) {
  const slotHolder = dl.children.find(
    (c) => c.getAttribute("data-axm-mechanical") === "slot",
  )!;
  const deepest = (el: FakeElement): FakeElement =>
    el.children.length ? deepest(el.children.at(-1)!) : el;
  const ruler = dl.children.find(
    (c) => c.getAttribute("data-axm-mechanical") === "ruler",
  )!;
  const gapRow = ruler.children.find((c) => !c.hasAttribute("data-axm-ruler"))!;
  const valueMinProbe = ruler.children.find(
    (c) => c.getAttribute("data-axm-ruler") === "value-min",
  )!;
  const ceilingProbe = ruler.children.find(
    (c) => c.getAttribute("data-axm-ruler") === "ceiling",
  )!;
  const keyProbes = ruler.children.find(
    (c) => c.getAttribute("data-axm-ruler") === "key-probes",
  )!;

  observer.deliver(
    [deepest(slotHolder), slot, 0],
    [gapRow, gap, gap > 0 ? 1 : 0],
    [valueMinProbe, valueMin, valueMin > 0 ? 1 : 0],
    [ceilingProbe, ceiling, ceiling > 0 ? 1 : 0],
    [keyProbes, maxKey, maxKey > 0 ? 20 : 1],
  );
}

test("PairList aligns short keys below 46rem and stacks atomically on D4 long keys without getBoundingClientRect", () => {
  const doc = new PairFakeDocument();
  const { dl, dts } = makePairList(doc, [40, 120, 140]);
  const reg = registerAuthoredComposition(dl as unknown as HTMLElement);
  const observer = Deliveries.created.at(-1)!;

  // Below 46rem (736px): at 720px, maxKey=140 <= 0.4*720=288 and 140+20+208=368 <= 720 -> aligned.
  deliverPairList(observer, dl, {
    slot: 720,
    gap: 20,
    valueMin: 208,
    ceiling: 400,
  });
  assert.equal(dl.getAttribute(pairsLayoutAttribute), "aligned");
  assert.equal(dl.style.getPropertyValue("--axm-pair-key-track"), "140px");

  // Still aligned down to 368px (140 <= 0.4*368=147.2 and 140+20+208=368).
  deliverPairList(observer, dl, {
    slot: 368,
    gap: 20,
    valueMin: 208,
    ceiling: 400,
  });
  assert.equal(dl.getAttribute(pairsLayoutAttribute), "aligned");

  // 1px below (367px): stacks atomically and clears --axm-pair-key-track.
  deliverPairList(observer, dl, {
    slot: 367,
    gap: 20,
    valueMin: 208,
    ceiling: 400,
  });
  assert.equal(dl.getAttribute(pairsLayoutAttribute), "stacked");
  assert.equal(dl.style.getPropertyValue("--axm-pair-key-track"), "");

  // Zero synchronous getBoundingClientRect() forced-reflow reads on any key element.
  assert.equal(dts[0]!.measureCount, 0);
  assert.equal(dts[1]!.measureCount, 0);
  assert.equal(dts[2]!.measureCount, 0);

  reg.dispose();
  assert.equal(dl.hasAttribute(pairsLayoutAttribute), false);
  assert.equal(dl.hasAttribute("style"), false);
  assert.equal(observer.targets.size, 0);
});

test("PairList enforces D4 long-key atomic stack and data-axm-key-wrap='allow' ceiling opt-in", () => {
  const doc = new PairFakeDocument();
  // Long key 310px > 0.4 * 720 (288px), even though 310 + 20 + 208 = 538 <= 720.
  const { dl } = makePairList(doc, [80, 310]);
  const reg = registerAuthoredComposition(dl as unknown as HTMLElement);
  const observer = Deliveries.created.at(-1)!;

  deliverPairList(observer, dl, {
    slot: 720,
    gap: 20,
    valueMin: 208,
    ceiling: 400,
  });
  assert.equal(dl.getAttribute(pairsLayoutAttribute), "stacked");

  // With data-axm-key-wrap="allow", key track caps at ceil(0.4 * 720) = 288px and aligns.
  dl.setAttribute("data-axm-key-wrap", "allow");
  reg.refresh();
  assert.equal(dl.getAttribute(pairsLayoutAttribute), "aligned");
  assert.equal(dl.style.getPropertyValue("--axm-pair-key-track"), "288px");

  // Shrink until min(310, 0.4 * slot) + 20 + 208 > slot -> threshold at slot = 380 (152+20+208=380).
  deliverPairList(observer, dl, {
    slot: 380,
    gap: 20,
    valueMin: 208,
    ceiling: 400,
  });
  assert.equal(dl.getAttribute(pairsLayoutAttribute), "aligned");
  assert.equal(dl.style.getPropertyValue("--axm-pair-key-track"), "152px");

  deliverPairList(observer, dl, {
    slot: 379,
    gap: 20,
    valueMin: 208,
    ceiling: 400,
  });
  assert.equal(dl.getAttribute(pairsLayoutAttribute), "stacked");
  assert.equal(dl.style.getPropertyValue("--axm-pair-key-track"), "");

  reg.dispose();
});

test("PairList updates from ResizeObserver key-probe reports on font/content changes, strips interactive mirror attrs, and supports percentage ceiling fallback", () => {
  const doc = new PairFakeDocument();
  const { dl, dts } = makePairList(doc, [100]);
  dts[0]!.setAttribute("id", "unique-key");
  dts[0]!.setAttribute("onclick", "noop()");
  dts[0]!.setAttribute("class", "mono-key");
  // Simulate invalid CSS calc() for ceiling probe (45%) falling back to computed property.
  doc.computedProps.set(dl, new Map([["--axm-key-ceiling", "45%"]]));
  const reg = registerAuthoredComposition(dl as unknown as HTMLElement);
  const observer = Deliveries.created.at(-1)!;

  // Verify the inert key mirror keeps styling classes while stripping id / inline event handlers.
  const ruler = dl.children.find(
    (c) => c.getAttribute("data-axm-mechanical") === "ruler",
  )!;
  const keyProbes = ruler.children.find(
    (c) => c.getAttribute("data-axm-ruler") === "key-probes",
  )!;
  assert.equal(keyProbes.children.length, 1);
  const keyMirror = keyProbes.children[0]!.children[0]!;
  assert.equal(keyMirror.getAttribute("class"), "mono-key");
  assert.equal(keyMirror.hasAttribute("id"), false);
  assert.equal(keyMirror.hasAttribute("onclick"), false);

  deliverPairList(observer, dl, {
    slot: 500,
    gap: 20,
    valueMin: 200,
    ceiling: 0,
    maxKey: 100,
  });
  // 0.45 * 500 = 225 >= 100 and 100 + 20 + 200 = 320 <= 500 -> aligned.
  assert.equal(dl.getAttribute(pairsLayoutAttribute), "aligned");
  assert.equal(dts[0]!.measureCount, 0);

  // Font load or typography change changes the ResizeObserver report on key-probes directly.
  deliverPairList(observer, dl, {
    slot: 500,
    gap: 20,
    valueMin: 200,
    ceiling: 0,
    maxKey: 240,
  });
  assert.equal(dts[0]!.measureCount, 0);
  // 240 > 0.45 * 500 (225) -> stacked.
  assert.equal(dl.getAttribute(pairsLayoutAttribute), "stacked");

  // Shrinking key width via ResizeObserver report restores alignment.
  deliverPairList(observer, dl, {
    slot: 500,
    gap: 20,
    valueMin: 200,
    ceiling: 0,
    maxKey: 220,
  });
  assert.equal(dl.getAttribute(pairsLayoutAttribute), "aligned");
  assert.equal(dl.style.getPropertyValue("--axm-pair-key-track"), "220px");

  // Explicit refresh() re-syncs key mirrors without touching live key elements.
  dts[0]!.setAttribute("class", "mono-key updated");
  reg.refresh();
  assert.equal(
    keyProbes.children[0]!.children[0]!.getAttribute("class"),
    "mono-key updated",
  );
  assert.equal(dts[0]!.measureCount, 0);

  reg.dispose();
});

test("PairList enforces row validation, claims conflicts, container depth nesting, and live kind swaps", () => {
  const doc = new PairFakeDocument();
  const { dl, rows } = makePairList(doc, [100]);

  // Refuses child without data-axm-pair-row before mutating DOM.
  const badChild = doc.createElement("div");
  dl.append(badChild);
  assert.throws(
    () => registerAuthoredComposition(dl as unknown as HTMLElement),
    /must have data-axm-pair-row/,
  );
  assert.equal(dl.hasAttribute("data-axm-level"), false);
  badChild.remove();

  // Refuses data-axm-allocation on PairList.
  dl.setAttribute("data-axm-allocation", "equal");
  assert.throws(
    () => registerAuthoredComposition(dl as unknown as HTMLElement),
    /only supported on Switcher, not PairList/,
  );
  dl.removeAttribute("data-axm-allocation");

  // Claims conflict: registering a second composition on a claimed row throws.
  const reg = registerAuthoredComposition(dl as unknown as HTMLElement);
  rows[0]!.setAttribute("data-axm", "Stack");
  assert.throws(
    () => registerAuthoredComposition(rows[0] as unknown as HTMLElement),
    /already belongs to another authored composition/,
  );
  rows[0]!.removeAttribute("data-axm");

  // Nested PairList inside data-axm-atom="container" gets padded slot depth.
  const outer = doc.createElement("div");
  outer.setAttribute("data-axm", "Switcher");
  const container = doc.createElement("div");
  container.setAttribute("data-axm-atom", "container");
  const innerDl = doc.createElement("dl");
  innerDl.setAttribute("data-axm", "PairList");
  const innerRow = doc.createElement("div");
  innerRow.setAttribute("data-axm-pair-row", "");
  innerRow.append(doc.createElement("dt"), doc.createElement("dd"));
  innerDl.append(innerRow);
  container.append(innerDl);
  const deepAtom = doc.createElement("button");
  deepAtom.setAttribute("data-axm-atom", "");
  const deepStack = doc.createElement("div");
  deepStack.setAttribute("data-axm", "Stack");
  deepStack.append(deepAtom);
  outer.append(container, deepStack);
  doc.body.append(outer);

  const outerReg = registerAuthoredComposition(outer as unknown as HTMLElement);
  const innerReg = registerAuthoredComposition(
    innerDl as unknown as HTMLElement,
  );
  const domDepth = (el: FakeElement) => {
    let d = 0;
    for (let p = el.parentElement; p; p = p.parentElement) d++;
    return d;
  };
  const slotHolder = (el: FakeElement) =>
    el.children.find((c) => c.getAttribute("data-axm-mechanical") === "slot")!;
  const deepest = (el: FakeElement): FakeElement =>
    el.children.length ? deepest(el.children.at(-1)!) : el;
  assert.ok(
    domDepth(deepest(slotHolder(innerDl))) > domDepth(deepAtom),
    "nested PairList slot must sit strictly deeper than enclosing Switcher probes",
  );

  // Live swap from PairList -> Stack via refresh() cleans up PairList probes & attributes.
  const observer = Deliveries.created.at(-1)!;
  deliverPairList(observer, dl, {
    slot: 600,
    gap: 20,
    valueMin: 200,
    ceiling: 400,
  });
  assert.equal(dl.getAttribute(pairsLayoutAttribute), "aligned");
  for (const r of rows) {
    r.removeAttribute("data-axm-pair-row");
    r.setAttribute("data-axm-atom", "");
  }
  dl.setAttribute("data-axm", "Stack");
  reg.refresh();
  assert.equal(dl.hasAttribute(pairsLayoutAttribute), false);
  assert.equal(dl.style.getPropertyValue("--axm-pair-key-track"), "");
  assert.equal(
    dl.children.some((c) => c.hasAttribute("data-axm-mechanical")),
    false,
  );

  innerReg.dispose();
  outerReg.dispose();
  reg.dispose();
});

test("PairList works with Stack/Shelf/Switcher without creating MutationObservers for non-PairList groups, and preserves Node/SSR safety", () => {
  assert.equal(typeof globalThis.MutationObserver, "undefined");

  const doc = new PairFakeDocument();
  const switcher = doc.createElement("div");
  switcher.setAttribute("data-axm", "Switcher");
  const a1 = doc.createElement("button");
  a1.setAttribute("data-axm-atom", "");
  const a2 = doc.createElement("button");
  a2.setAttribute("data-axm-atom", "");
  switcher.append(a1, a2);
  doc.body.append(switcher);
  const reg = registerAuthoredComposition(switcher as unknown as HTMLElement);
  reg.dispose();

  // Direct createPairList in Node without MutationObserver or FontFaceSet does not throw.
  const coordinator = new SwitcherCoordinator(
    Deliveries as unknown as typeof ResizeObserver,
  );
  const dl = doc.createElement("dl");
  dl.setAttribute("data-axm", "PairList");
  const ctrl = createPairList({
    element: dl as unknown as HTMLElement,
    coordinator,
  });
  ctrl.placeSlot(0, 1);
  ctrl.refresh();
  ctrl.dispose();
});

test("PairList nested directly inside a Switcher invalidates its own requirement and never mutates live key styles", () => {
  const doc = new PairFakeDocument();
  const switcher = doc.createElement("div");
  switcher.setAttribute("data-axm", "Switcher");
  const atom = doc.createElement("button");
  atom.setAttribute("data-axm-atom", "");
  const { dl, dts } = makePairList(doc, [400]);
  dts[0]!.setAttribute("style", "white-space-collapse: preserve; color: red");
  switcher.append(atom, dl);
  doc.body.append(switcher);

  const reg = registerAuthoredComposition(switcher as unknown as HTMLElement);
  const observer = Deliveries.created.at(-1)!;
  const deepest = (el: FakeElement): FakeElement =>
    el.children.length ? deepest(el.children.at(-1)!) : el;
  const switcherSlot = deepest(
    switcher.children.find(
      (c) => c.getAttribute("data-axm-mechanical") === "slot",
    )!,
  );
  const switcherGap = switcher.children
    .find((c) => c.getAttribute("data-axm-mechanical") === "ruler")!
    .children.find((c) => !c.hasAttribute("data-axm-ruler"))!;
  const dlEnclosure = dl.children.find(
    (c) => c.getAttribute("data-axm-mechanical") === "enclosure",
  )!;

  const dlSlot = deepest(
    dl.children.find((c) => c.getAttribute("data-axm-mechanical") === "slot")!,
  );
  const dlRuler = dl.children.find(
    (c) => c.getAttribute("data-axm-mechanical") === "ruler",
  )!;
  const dlGap = dlRuler.children.find(
    (c) => !c.hasAttribute("data-axm-ruler"),
  )!;
  const dlValueMin = dlRuler.children.find(
    (c) => c.getAttribute("data-axm-ruler") === "value-min",
  )!;
  const dlCeiling = dlRuler.children.find(
    (c) => c.getAttribute("data-axm-ruler") === "ceiling",
  )!;
  const dlKeyProbes = dlRuler.children.find(
    (c) => c.getAttribute("data-axm-ruler") === "key-probes",
  )!;

  // 500px Switcher containing 100px atom + 16px gap + PairList with 400px key -> 516px > 500px -> column.
  observer.deliver(
    [atom, 100, 20],
    [switcherGap, 16, 1],
    [dlEnclosure, 0, 1],
    [dlGap, 20, 1],
    [dlValueMin, 200, 1],
    [dlCeiling, 400, 1],
    [dlKeyProbes, 400, 20],
    [switcherSlot, 500, 0],
    [dlSlot, 500, 0],
  );
  assert.equal(switcher.getAttribute("data-axm-arrangement"), "column");
  assert.equal(dts[0]!.measureCount, 0);
  // Authored white-space-collapse longhand style is never mutated.
  assert.equal(
    dts[0]!.getAttribute("style"),
    "white-space-collapse: preserve; color: red",
  );

  // At 516px, Switcher switches to row.
  observer.deliver([switcherSlot, 516, 0]);
  assert.equal(switcher.getAttribute("data-axm-arrangement"), "row");

  // Even standalone PairList keeps its slot target strictly deeper than its own ruler probes.
  const standalone = makePairList(doc, [80]);
  const standaloneReg = registerAuthoredComposition(
    standalone.dl as unknown as HTMLElement,
  );
  const domDepth = (el: FakeElement) => {
    let d = 0;
    for (let p = el.parentElement; p; p = p.parentElement) d++;
    return d;
  };
  const standaloneSlot = deepest(
    standalone.dl.children.find(
      (c) => c.getAttribute("data-axm-mechanical") === "slot",
    )!,
  );
  const standaloneKeyProbes = standalone.dl.children
    .find((c) => c.getAttribute("data-axm-mechanical") === "ruler")!
    .children.find((c) => c.getAttribute("data-axm-ruler") === "key-probes")!;
  assert.ok(domDepth(standaloneSlot) > domDepth(standaloneKeyProbes));
  standaloneReg.dispose();

  reg.dispose();
});
