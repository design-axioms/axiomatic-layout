import { test } from "node:test";
import assert from "node:assert/strict";
import { inspect } from "node:util";
import { registerAuthoredComposition } from "../packages/layout/internal/authored-elements.ts";
import { Switcher } from "../documentation/components/source/composition.ts";
import { mountComposition } from "../documentation/components/source/primitives.ts";
import { SwitcherCoordinator } from "../documentation/components/source/switcher-coordinator.ts";

/** The DOM operations the adapter and the renderer use. `detached` counts
 * every time the element left a parent, which is how a test sees a move. */
class FakeElement {
  readonly nodeType = 1;
  readonly nodeValue = null;
  /** Text and comment children. Their place among the elements is not
   * modelled: nothing under test depends on it. */
  readonly others: { nodeType: 3 | 8; nodeValue: string }[] = [];
  readonly tagName: string;
  readonly ownerDocument: FakeDocument;
  readonly attributes = new Map<string, string>();
  readonly children: FakeElement[] = [];
  parentElement: FakeElement | null = null;
  textContent = "";
  detached = 0;
  constructor(tagName: string, ownerDocument: FakeDocument) {
    this.tagName = tagName.toUpperCase();
    this.ownerDocument = ownerDocument;
  }
  [inspect.custom](): string {
    return `<FakeElement ${this.tagName.toLowerCase()}>`;
  }
  setAttribute(name: string, value: string) {
    this.attributes.set(name, value);
  }
  getAttribute(name: string) {
    return this.attributes.get(name) ?? null;
  }
  hasAttribute(name: string) {
    return this.attributes.has(name);
  }
  removeAttribute(name: string) {
    this.attributes.delete(name);
  }
  append(...added: FakeElement[]) {
    for (const child of added) {
      child.remove();
      child.parentElement = this;
      this.children.push(child);
    }
  }
  remove() {
    const siblings = this.parentElement?.children;
    if (!siblings) return;
    siblings.splice(siblings.indexOf(this), 1);
    this.parentElement = null;
    this.detached++;
  }
  replaceWith(next: FakeElement) {
    const parent = this.parentElement!;
    next.remove();
    parent.children[parent.children.indexOf(this)] = next;
    next.parentElement = parent;
    this.parentElement = null;
  }
  get childNodes() {
    return [...this.children, ...this.others];
  }
  get depth(): number {
    return this.parentElement ? this.parentElement.depth + 1 : 0;
  }
}
class FakeDocument {
  [inspect.custom](): string {
    return "<FakeDocument>";
  }
  createElement(tagName: string) {
    return new FakeElement(tagName, this);
  }
}

/** A ResizeObserver whose deliveries the test controls. */
type Report = readonly [
  target: FakeElement,
  content: readonly [number, number],
  border: readonly [number, number],
];
class Deliveries {
  static created: Deliveries[] = [];
  readonly targets = new Set<FakeElement>();
  observations = 0;
  readonly #callback: ResizeObserverCallback;
  constructor(callback: ResizeObserverCallback) {
    this.#callback = callback;
    Deliveries.created.push(this);
  }
  observe(target: FakeElement) {
    this.targets.add(target);
    this.observations++;
  }
  unobserve(target: FakeElement) {
    this.targets.delete(target);
  }
  disconnect() {
    this.targets.clear();
  }
  deliver(...reports: Report[]) {
    const entries = reports.map(([target, content, border]) => ({
      target,
      contentBoxSize: [{ inlineSize: content[0], blockSize: content[1] }],
      borderBoxSize: [{ inlineSize: border[0], blockSize: border[1] }],
    }));
    this.#callback(
      entries as unknown as ResizeObserverEntry[],
      this as unknown as ResizeObserver,
    );
  }
}

const mechanical = "data-axm-mechanical";
const arrangement = "data-axm-arrangement";
const level = "data-axm-level";

function setup() {
  const document = new FakeDocument();
  const coordinator = new SwitcherCoordinator(
    Deliveries as unknown as typeof ResizeObserver,
  );
  const observer = Deliveries.created.at(-1)!;
  const group = (kind: string, ...members: FakeElement[]) => {
    const element = document.createElement("div");
    element.setAttribute("data-axm", kind);
    element.append(...members);
    return element;
  };
  const atom = (tagName = "button") => {
    const element = document.createElement(tagName);
    element.setAttribute("data-axm-atom", "");
    return element;
  };
  const register = (root: FakeElement) =>
    registerAuthoredComposition(root as unknown as HTMLElement, coordinator);
  return { document, coordinator, observer, group, atom, register };
}

const added = (group: FakeElement, role: string) =>
  group.children.find((child) => child.getAttribute(mechanical) === role);
const authored = (group: FakeElement) =>
  group.children.filter((child) => !child.hasAttribute(mechanical));
function deepest(element: FakeElement): FakeElement {
  return element.children[0] ? deepest(element.children[0]) : element;
}

/** An atom's border box. Its content box is narrower, as a padded button's
 * is, so a test that passes is reading the border box. */
const wide = (target: FakeElement, inline: number): Report => [
  target,
  [inline - 24, 20],
  [inline, 32],
];
const gone = (target: FakeElement): Report => [target, [0, 0], [0, 0]];
/** A rendered group's ruler: its row gap, 1px tall. */
const gap = (group: FakeElement, inline: number): Report => {
  const row = added(group, "ruler")!.children[0]!;
  return [row, [inline, 1], [inline, 1]];
};
const slotOf = (group: FakeElement) => deepest(added(group, "slot")!);
/** A Switcher's slot: its content-box inline size at zero height. */
const slot = (group: FakeElement, inline: number): Report => [
  slotOf(group),
  [inline, 0],
  [inline, 0],
];
const mode = (group: FakeElement) => group.getAttribute(arrangement);

test("flat actions are one row while their border boxes and gaps fit the slot", () => {
  const { observer, group, atom, register } = setup();
  const [open, runs, alert] = [atom("a"), atom(), atom()];
  const actions = group("Switcher", open, runs, alert);
  register(actions);

  // 180 + 90 + 110 and two 14px gaps: a row needs 408px.
  const sizes = [
    wide(open, 180),
    wide(runs, 90),
    wide(alert, 110),
    gap(actions, 14),
  ];
  observer.deliver(...sizes, slot(actions, 408));
  assert.equal(mode(actions), "row", "a row that exactly fits is a row");
  observer.deliver(slot(actions, 407));
  assert.equal(mode(actions), "column");
  observer.deliver(slot(actions, 600));
  assert.equal(mode(actions), "row");

  assert.deepEqual(authored(actions), [open, runs, alert]);
  assert.deepEqual(
    [open, runs, alert, actions].map((element) => element.detached),
    [0, 0, 0, 0],
    "no authored element was moved",
  );
  for (const role of ["slot", "ruler"]) {
    const box = added(actions, role)!;
    assert.equal(box.getAttribute("aria-hidden"), "true");
    assert.ok(box.hasAttribute("inert"));
  }
});

test("at a fixed width, text, spacing and visibility each reach the decision", () => {
  const { observer, group, atom, register } = setup();
  const [open, runs, alert] = [atom(), atom(), atom()];
  const actions = group("Switcher", open, runs, alert);
  register(actions);
  observer.deliver(
    wide(open, 180),
    wide(runs, 90),
    wide(alert, 110),
    gap(actions, 14),
    slot(actions, 420),
  );
  assert.equal(mode(actions), "row");

  // Longer text, or a larger font.
  observer.deliver(wide(runs, 110));
  assert.equal(mode(actions), "column", "400 + 28 no longer fits 420");
  observer.deliver(wide(runs, 90));
  assert.equal(mode(actions), "row");

  // Density: two gaps of 24px.
  observer.deliver(gap(actions, 24));
  assert.equal(mode(actions), "column", "380 + 48 no longer fits 420");

  // A hidden action takes no room and no gap: 180 + 110 + 24.
  observer.deliver(gone(runs));
  assert.equal(mode(actions), "row");
  observer.deliver(wide(runs, 90));
  assert.equal(mode(actions), "column");
});

test("an inserted member counts after refresh; a removed one is released", () => {
  const { observer, group, atom, register } = setup();
  const [open, runs] = [atom(), atom()];
  const actions = group("Switcher", open, runs);
  const composition = register(actions);
  observer.deliver(
    wide(open, 180),
    wide(runs, 90),
    gap(actions, 14),
    slot(actions, 300),
  );
  assert.equal(mode(actions), "row");

  const alert = atom();
  actions.append(alert);
  assert.ok(!observer.targets.has(alert), "not measured before refresh");
  composition.refresh();
  assert.ok(observer.targets.has(alert));
  assert.equal(mode(actions), "row", "nothing to add until it is reported");
  observer.deliver(wide(alert, 110));
  assert.equal(mode(actions), "column");

  // The browser sends no report for a member that refresh released, so
  // refresh decides from the sizes already held.
  alert.remove();
  composition.refresh();
  assert.equal(mode(actions), "row");
  assert.ok(!observer.targets.has(alert));
});

test("a refresh that finds nothing changed observes and writes nothing", () => {
  const { observer, group, atom, register } = setup();
  const inner = group("Switcher", atom(), atom());
  const outer = group("Switcher", atom(), inner);
  const composition = register(outer);
  const boxes = [...outer.children, ...inner.children];
  const observations = observer.observations;
  const targets = [...observer.targets];
  composition.refresh();
  composition.refresh();
  assert.equal(observer.observations, observations);
  assert.deepEqual([...observer.targets], targets);
  assert.deepEqual([...outer.children, ...inner.children], boxes);
});

test("a nested Switcher contributes its own row, whatever it is doing now", () => {
  const { observer, group, atom, register } = setup();
  const [primary, first, second] = [atom(), atom(), atom()];
  const inner = group("Switcher", first, second);
  const outer = group("Switcher", primary, inner);
  register(outer);

  // Inner row: 100 + 120 + 14 = 234. Outer row: 200 + 14 + 234 = 448.
  const sizes = [
    wide(primary, 200),
    wide(first, 100),
    wide(second, 120),
    gap(outer, 14),
    gap(inner, 14),
  ];
  // Under a row, the inner Switcher is as wide as its own row.
  observer.deliver(...sizes, slot(outer, 448), slot(inner, 234));
  assert.deepEqual([mode(outer), mode(inner)], ["row", "row"]);

  // Outside in: the outer column gives the inner group the whole width.
  observer.deliver(slot(outer, 447));
  assert.equal(mode(outer), "column");
  observer.deliver(slot(inner, 447));
  assert.equal(mode(inner), "row", "the inner group stays intact");

  observer.deliver(slot(outer, 233), slot(inner, 233));
  assert.deepEqual([mode(outer), mode(inner)], ["column", "column"]);

  // Widening with the inner group still a column: the outer requirement is
  // the inner row, not the 120px the inner column now occupies.
  observer.deliver(slot(outer, 340), slot(inner, 340));
  assert.deepEqual([mode(outer), mode(inner)], ["column", "row"]);
  observer.deliver(slot(outer, 448));
  assert.equal(mode(outer), "row");
});

test("a Stack contributes its widest member and a Shelf its whole row", () => {
  const { observer, group, atom, register } = setup();
  const [label, first, second, third, last] = [
    atom("span"),
    atom(),
    atom(),
    atom(),
    atom(),
  ];
  const inner = group("Switcher", first, second);
  const stack = group("Stack", label, inner);
  const shelf = group("Shelf", third, last);
  const outer = group("Switcher", stack, shelf);
  register(outer);

  // Stack: max(150, 60 + 10 + 70) = 150. Shelf: 80 + 20 + 90 = 190.
  observer.deliver(
    wide(label, 150),
    wide(first, 60),
    wide(second, 70),
    wide(third, 80),
    wide(last, 90),
    gap(outer, 30),
    gap(stack, 8),
    gap(inner, 10),
    gap(shelf, 20),
    slot(outer, 370),
    slot(inner, 150),
  );
  assert.equal(mode(outer), "row", "150 + 30 + 190 fits 370");
  assert.equal(mode(inner), "row", "through the Stack, in the Stack's width");

  // The nested row now exceeds the label, so it sets the Stack's width.
  observer.deliver(wide(second, 90));
  assert.equal(mode(outer), "column", "160 + 30 + 190 does not fit 370");
});

test("groups above every Switcher are laid out by CSS alone", () => {
  const { coordinator, observer, group, atom, register } = setup();
  const root = group(
    "Stack",
    atom("h2"),
    group("Shelf", atom(), atom()),
    group("Stack"),
  );
  register(root);
  assert.equal(coordinator.size, 0);
  assert.equal(observer.targets.size, 0);
  const [, shelf, empty] = root.children as [
    FakeElement,
    FakeElement,
    FakeElement,
  ];
  for (const element of [root, shelf, empty])
    assert.deepEqual(element.children, authored(element), "nothing was added");
  assert.deepEqual(
    [root, shelf, empty].map((element) => element.getAttribute(level)),
    ["2", "1", "1"],
  );
});

test("empty and single-member groups are arranged and counted as authored", () => {
  const { observer, group, atom, register } = setup();
  const only = atom();
  const single = group("Switcher", only);
  const empty = group("Switcher");
  const hidden = group("Stack");
  const lead = atom();
  const outer = group("Switcher", lead, single, empty, hidden);
  register(outer);

  // A rendered empty group is a member of zero width that still has a gap
  // on each side; a group that is not rendered has neither.
  observer.deliver(
    wide(lead, 100),
    wide(only, 80),
    gap(outer, 10),
    gap(single, 10),
    gap(empty, 10),
    slot(outer, 200),
    slot(single, 80),
    slot(empty, 0),
  );
  assert.equal(mode(single), "row", "one member needs no gap");
  assert.equal(mode(empty), "row", "nothing needs no room");
  assert.equal(mode(outer), "row", "100 + 80 + 0 and two gaps fit 200");
  observer.deliver(slot(outer, 199));
  assert.equal(mode(outer), "column");

  // The Stack appears, empty: one more gap.
  observer.deliver(slot(outer, 200), gap(hidden, 10));
  assert.equal(mode(outer), "column", "three gaps do not fit 200");
  observer.deliver(gone(added(hidden, "ruler")!.children[0]!));
  assert.equal(mode(outer), "row");
});

test("a composition registered while hidden is decided when it is shown", () => {
  const { observer, group, atom, register } = setup();
  const [open, runs] = [atom(), atom()];
  const actions = group("Switcher", open, runs);
  register(actions);
  assert.equal(mode(actions), null, "nothing is published before a report");

  observer.deliver(
    wide(open, 180),
    wide(runs, 90),
    gap(actions, 14),
    slot(actions, 300),
  );
  assert.equal(mode(actions), "row");

  // display: none reports every box as 0x0.
  observer.deliver(
    gone(open),
    gone(runs),
    gone(added(actions, "ruler")!.children[0]!),
    gone(slotOf(actions)),
  );
  assert.equal(mode(actions), "row", "hiding is not a failure to fit");

  // Shown again, narrower.
  observer.deliver(
    wide(open, 180),
    wide(runs, 90),
    gap(actions, 14),
    slot(actions, 200),
  );
  assert.equal(mode(actions), "column");
});

test("each group states its structural level, and refresh keeps it current", () => {
  const { group, atom, register } = setup();
  const inner = group("Switcher", atom(), atom());
  const middle = group("Switcher", atom(), inner);
  const section = group("Stack", atom("h2"), middle);
  const page = group("Stack", section, group("Stack"));
  const root = group("Stack", page);
  const composition = register(root);
  const levels = () =>
    [inner, middle, section, page, root].map((element) =>
      element.getAttribute(level),
    );
  assert.deepEqual(levels(), ["1", "2", "3", "3", "3"]);
  assert.equal(root.children[0]!.children[1]!.getAttribute(level), "1");

  inner.remove();
  composition.refresh();
  assert.deepEqual(levels(), [null, "1", "2", "3", "3"]);
  assert.equal(added(inner, "slot"), undefined, "a group that left is cleaned");
  assert.equal(added(inner, "ruler"), undefined);
});

test("a nested slot is deeper than every box that can change a decision above it", () => {
  const { observer, group, atom, register } = setup();
  const [first, second] = [atom(), atom()];
  const inner = group("Switcher", first, second);
  const outer = group("Switcher", atom(), group("Stack", inner));
  const composition = register(outer);

  const check = () => {
    const slots = new Set([slotOf(outer), slotOf(inner)]);
    const measured = [...observer.targets].filter((box) => !slots.has(box));
    const deepestMeasured = Math.max(...measured.map((box) => box.depth));
    assert.equal(slotOf(outer).depth, outer.depth + 1);
    assert.ok(slotOf(inner).depth > deepestMeasured);
    assert.ok(slotOf(inner).depth > slotOf(outer).depth);
  };
  check();

  observer.deliver(
    ...[...authored(outer), first, second]
      .filter((element) => element.hasAttribute("data-axm-atom"))
      .map((element) => wide(element, 100)),
    gap(outer, 10),
    gap(inner, 10),
    gap(authored(outer)[1]!, 10),
    slot(outer, 400),
    slot(inner, 210),
  );
  assert.deepEqual([mode(outer), mode(inner)], ["row", "row"]);

  // Deeper content arrives. The slots move below it, and each Switcher
  // keeps its arrangement until its new slot reports.
  const deep = group("Shelf", group("Stack", group("Stack", atom())));
  inner.append(deep);
  composition.refresh();
  check();
  assert.deepEqual([mode(outer), mode(inner)], ["row", "row"]);
  assert.deepEqual(authored(inner), [first, second, deep]);
});

test("disposal removes what was added, and the composition can be registered again", () => {
  const { coordinator, observer, group, atom, register } = setup();
  const [open, runs] = [atom(), atom()];
  const inner = group("Switcher", runs);
  const root = group("Stack", group("Switcher", open, inner));
  const outer = root.children[0]!;
  const composition = register(root);
  assert.equal(coordinator.size, 2);
  assert.throws(() => register(outer), /already belongs/);

  observer.deliver(
    wide(open, 100),
    wide(runs, 100),
    gap(outer, 10),
    gap(inner, 10),
    slot(outer, 300),
    slot(inner, 100),
  );
  composition.dispose();
  composition.dispose();
  composition.refresh();
  assert.equal(coordinator.size, 0);
  assert.equal(observer.targets.size, 0);
  for (const element of [root, outer, inner]) {
    assert.deepEqual(element.children, authored(element));
    assert.deepEqual([...element.attributes.keys()], ["data-axm"]);
  }
  assert.deepEqual(
    [root, outer, inner, open, runs].map((element) => element.detached),
    [0, 0, 0, 0, 0],
  );

  const again = register(root);
  assert.equal(coordinator.size, 2);
  observer.deliver(
    wide(open, 100),
    wide(runs, 100),
    gap(outer, 10),
    gap(inner, 10),
    slot(outer, 209),
  );
  assert.equal(mode(outer), "column", "decided afresh: 210 does not fit");
  again.dispose();
});

test("a member that is neither a group nor an atom is refused before any change", () => {
  const { document, coordinator, observer, group, atom, register } = setup();
  const stray = document.createElement("p");
  const actions = group("Switcher", atom(), stray);
  assert.throws(() => register(actions), /group or an atom.*<p>/);
  assert.throws(() => register(stray), /starts at a group/);
  assert.deepEqual([...actions.attributes.keys()], ["data-axm"]);
  assert.equal(actions.children.length, 2);
  assert.equal(coordinator.size, 0);
  assert.equal(observer.targets.size, 0);

  // A refresh that fails leaves the registration as it was.
  stray.setAttribute("data-axm-atom", "");
  const composition = register(actions);
  const targets = [...observer.targets];
  actions.append(document.createElement("p"));
  assert.throws(() => composition.refresh(), /group or an atom/);
  assert.deepEqual([...observer.targets], targets);
});

test("a group that stops being a Switcher is no longer decided", () => {
  const { coordinator, observer, group, atom, register } = setup();
  const [open, runs] = [atom(), atom()];
  const actions = group("Switcher", open, runs);
  const composition = register(actions);
  observer.deliver(
    wide(open, 100),
    wide(runs, 100),
    gap(actions, 10),
    slot(actions, 300),
  );
  assert.equal(mode(actions), "row");
  actions.setAttribute("data-axm", "Stack");
  composition.refresh();
  assert.equal(mode(actions), null);
  assert.equal(coordinator.size, 0);
  assert.equal(observer.targets.size, 0);
  assert.deepEqual(actions.children, [open, runs]);
});

test("authored and rendered compositions share one coordinator", () => {
  const { document, coordinator, observer, group, atom, register } = setup();
  const [open, runs] = [atom(), atom()];
  const actions = group("Switcher", open, runs);
  const composition = register(actions);
  const host = document.createElement("div");
  const mounted = mountComposition(
    host as unknown as Element,
    Switcher({ kind: "Text", text: "a" }, { kind: "Text", text: "b" }),
    coordinator,
  );
  assert.equal(Deliveries.created.at(-1), observer, "one observer");
  assert.equal(coordinator.size, 2);

  const rendered = mounted.switchers[0]!;
  const box = (element: Element, inline: number, block: number): Report => [
    element as unknown as FakeElement,
    [inline, block],
    [inline, block],
  ];
  observer.deliver(
    wide(open, 100),
    wide(runs, 100),
    gap(actions, 10),
    slot(actions, 300),
    box(rendered.slot, 100, 0),
    box(rendered.requirement, 200, 21),
  );
  assert.equal(mode(actions), "row");
  assert.equal(rendered.switcher.getAttribute(arrangement), "column");

  mounted.dispose();
  assert.equal(coordinator.size, 1);
  observer.deliver(slot(actions, 200));
  assert.equal(mode(actions), "column");
  composition.dispose();
  assert.equal(coordinator.size, 0);
});

test("a moved Switcher's slot is rebuilt to keep its depth below the one around it", () => {
  const { observer, group, atom, register } = setup();
  const [open, runs, follow] = [atom("a"), atom(), atom()];
  follow.setAttribute("aria-pressed", "true");
  const inner = group("Switcher", runs, follow);
  const oldParent = group("Stack", inner);
  // This equally deep sibling keeps the deepest measured box where it was,
  // so the depth wanted for the inner slot does not change.
  const peer = group("Stack", group("Stack", atom()));
  const outer = group("Switcher", open, oldParent, peer);
  const composition = register(outer);

  const check = () => {
    const slots = new Set([slotOf(outer), slotOf(inner)]);
    const measured = [...observer.targets].filter((box) => !slots.has(box));
    assert.equal(slotOf(outer).depth, outer.depth + 1);
    assert.ok(
      slotOf(inner).depth > Math.max(...measured.map((box) => box.depth)),
    );
    assert.ok(slotOf(inner).depth > slotOf(outer).depth);
  };
  check();
  observer.deliver(
    wide(open, 100),
    wide(runs, 100),
    wide(follow, 100),
    wide(deepest(peer), 100),
    gap(outer, 10),
    gap(oldParent, 10),
    gap(inner, 10),
    gap(peer, 10),
    gap(peer.children[0]!, 10),
    slot(outer, 430),
    slot(inner, 210),
  );
  assert.deepEqual([mode(outer), mode(inner)], ["row", "row"]);
  const wanted = slotOf(inner).depth;

  // The application moves the intact group one level up.
  oldParent.children.splice(oldParent.children.indexOf(inner), 1);
  outer.children.splice(outer.children.indexOf(oldParent), 0, inner);
  inner.parentElement = outer;
  composition.refresh();

  assert.equal(slotOf(inner).depth, wanted, "the same depth as before");
  check();
  assert.deepEqual(authored(inner), [runs, follow], "the same members");
  assert.equal(follow.getAttribute("aria-pressed"), "true");
  assert.deepEqual([runs.detached, follow.detached], [0, 0]);
  assert.equal(mode(inner), "row", "kept until the new slot reports");

  // 100 + (210) + 100 + 0 for the emptied Stack, and three gaps.
  observer.deliver(slot(outer, 439), slot(inner, 439));
  assert.deepEqual([mode(outer), mode(inner)], ["column", "row"]);
  observer.deliver(slot(outer, 440), slot(inner, 210));
  assert.equal(mode(outer), "row");
});

test("a member is taken up only after the composition it left has released it", () => {
  const { coordinator, observer, group, atom, register } = setup();
  const [open, runs, alert, moving] = [atom(), atom(), atom(), atom()];
  const source = group("Switcher", open, moving);
  const lead = group("Stack", atom("span"));
  const destination = group("Switcher", lead, runs, alert);
  const from = register(source);
  const to = register(destination);
  observer.deliver(
    wide(open, 100),
    wide(moving, 100),
    gap(source, 10),
    slot(source, 300),
    wide(authored(lead)[0]!, 50),
    wide(runs, 100),
    wide(alert, 100),
    gap(lead, 10),
    gap(destination, 10),
    slot(destination, 300),
  );
  assert.deepEqual([mode(source), mode(destination)], ["row", "row"]);

  const state = () => ({
    targets: [...observer.targets],
    size: coordinator.size,
    children: [...destination.children, ...lead.children],
    attributes: [destination, lead, runs, alert].map((element) => [
      ...element.attributes,
    ]),
  });
  // The moved atom comes after a group, which a partial pass would
  // already have changed.
  destination.append(moving);
  const before = state();
  assert.throws(() => to.refresh(), /atom already belongs to another/);
  assert.deepEqual(state(), before, "the refusal changed nothing");
  observer.deliver(slot(destination, 269));
  assert.equal(mode(destination), "column", "and it still decides");
  observer.deliver(slot(destination, 300));

  from.refresh();
  to.refresh();
  assert.ok(observer.targets.has(moving));
  observer.deliver(wide(moving, 100));
  assert.equal(mode(destination), "column", "270 and 100 + 10 exceed 300");
  assert.equal(mode(source), "row");

  // A group is released the same way, and disposal releases everything.
  source.append(lead);
  assert.throws(() => from.refresh(), /group already belongs to another/);
  to.dispose();
  from.refresh();
  assert.deepEqual(authored(source), [open, lead]);
  from.dispose();
  register(destination).dispose();
});

test("text placed directly in a group is refused; white space and comments are not", () => {
  const { coordinator, observer, group, atom, register } = setup();
  const actions = group("Switcher", atom(), atom());
  actions.others.push(
    { nodeType: 3, nodeValue: "\n    " },
    { nodeType: 8, nodeValue: " the secondary actions " },
  );
  const composition = register(actions);
  assert.equal(coordinator.size, 1);

  const targets = [...observer.targets];
  const stray = { nodeType: 3 as const, nodeValue: "\n  or  \n" };
  actions.others.push(stray);
  assert.throws(() => composition.refresh(), /not text of its own: "or"/);
  assert.deepEqual([...observer.targets], targets);

  // A no-break space is not white space the browser leaves out.
  stray.nodeValue = "\u00a0";
  assert.throws(() => composition.refresh(), /not text of its own/);
  stray.nodeValue = " ";
  composition.refresh();
  composition.dispose();

  const nested = group("Stack", group("Shelf", atom()));
  nested.children[0]!.others.push({ nodeType: 3, nodeValue: "Related" });
  assert.throws(() => register(nested), /authored Shelf .* not text/);
  assert.deepEqual([...nested.attributes.keys()], ["data-axm"]);
});

test("a member inserted while hidden does not hold back a removal", () => {
  const { observer, group, atom, register } = setup();
  const [open, runs, alert] = [atom(), atom(), atom()];
  const actions = group("Switcher", open, runs, alert);
  const composition = register(actions);
  observer.deliver(
    wide(open, 180),
    wide(runs, 90),
    wide(alert, 110),
    gap(actions, 14),
    slot(actions, 300),
  );
  assert.equal(mode(actions), "column");

  // The browser never reports a box that is `display: none` from the
  // start, so nothing can wait for this one.
  const hidden = atom();
  alert.remove();
  actions.append(hidden);
  composition.refresh();
  assert.equal(mode(actions), "row", "180 + 90 + 14 fits 300");

  // Shown later, it reports and is counted.
  observer.deliver(wide(hidden, 60));
  assert.equal(mode(actions), "column");
});

test("an element that changes between atom and group stays in its composition", () => {
  const { observer, group, atom, register } = setup();
  const [open, more] = [atom(), atom()];
  const actions = group("Switcher", open, more);
  const composition = register(actions);
  observer.deliver(
    wide(open, 100),
    wide(more, 100),
    gap(actions, 10),
    slot(actions, 300),
  );

  // The atom becomes a group of two.
  more.removeAttribute("data-axm-atom");
  more.setAttribute("data-axm", "Shelf");
  const [first, second] = [atom(), atom()];
  more.append(first, second);
  composition.refresh();
  assert.throws(() => register(more), /already belongs/);
  assert.ok(!observer.targets.has(more));
  // Outermost actions keeps its slot at `actions.depth + 1`; nested targets report cleanly.
  observer.deliver(
    wide(first, 100),
    wide(second, 100),
    gap(more, 10),
    slot(actions, 319),
  );
  assert.equal(mode(actions), "column", "100 + 210 + 10 exceeds 319");

  // And back.
  first.remove();
  second.remove();
  more.setAttribute("data-axm", "");
  more.setAttribute("data-axm-atom", "");
  composition.refresh();
  assert.deepEqual(more.children, [], "its mechanical boxes are gone");
  assert.equal(more.getAttribute(level), null);
  observer.deliver(wide(more, 100), slot(actions, 210));
  assert.equal(mode(actions), "row");
  composition.dispose();
  register(group("Stack", more)).dispose();
});

test("wrapping atoms share Switcher fit measurement and invalid atom values refuse cleanly", () => {
  const { observer, group, atom, register } = setup();
  const breadcrumb = atom("ol");
  breadcrumb.setAttribute("data-axm-atom", "wrap");
  const primary = atom("a");
  primary.setAttribute("data-axm-atom", "wrap");
  const secondary = atom("a");
  secondary.setAttribute("data-axm-atom", "wrap");
  const inner = group("Switcher", primary, secondary);
  const outer = group("Switcher", breadcrumb, inner);
  const composition = register(outer);

  observer.deliver(
    wide(breadcrumb, 240),
    wide(primary, 180),
    wide(secondary, 60),
    gap(outer, 20),
    gap(inner, 16),
    slot(outer, 530),
    slot(inner, 530),
  );
  assert.equal(mode(outer), "row");
  assert.equal(mode(inner), "row");

  // Too narrow for outer row, wide enough for inner row: outer stacks while actions remain a row.
  observer.deliver(slot(outer, 400), slot(inner, 400));
  assert.equal(mode(outer), "column");
  assert.equal(mode(inner), "row");

  // Clamped in column mode below natural primary width: inner stacks and outer never re-enters row.
  observer.deliver(
    wide(breadcrumb, 200),
    wide(primary, 200),
    slot(outer, 200),
    slot(inner, 200),
  );
  assert.equal(mode(outer), "column");
  assert.equal(mode(inner), "column");

  composition.dispose();
  assert.deepEqual([...outer.attributes.keys()], ["data-axm"]);

  // Invalid data-axm-atom values throw before mutating the composition.
  const bad = atom("a");
  bad.setAttribute("data-axm-atom", "warp");
  const rejected = group("Switcher", bad);
  assert.throws(
    () => register(rejected),
    /empty, "wrap" or "container", not "warp"/,
  );
  assert.deepEqual([...rejected.attributes.keys()], ["data-axm"]);
});

test("equal allocation, nested enclosure, and container measure decide Switchers without observing container atoms", () => {
  const { observer, group, atom, register } = setup();
  const prevLabel = atom("small");
  const nextLabel = atom("small");
  const prevTitle = atom("span");
  prevTitle.setAttribute("data-axm-atom", "container");
  const nextTitle = atom("span");
  nextTitle.setAttribute("data-axm-atom", "container");
  const prevCard = group("Stack", prevLabel, prevTitle);
  const nextCard = group("Stack", nextLabel, nextTitle);
  const nav = group("Switcher", prevCard, nextCard);
  nav.setAttribute("data-axm-allocation", "equal");

  const composition = register(nav);
  assert.ok(
    !observer.targets.has(prevTitle),
    "container atoms are never observed",
  );
  assert.ok(
    !observer.targets.has(nextTitle),
    "container atoms are never observed",
  );

  const measureOf = (g: FakeElement) =>
    added(g, "ruler")!.children.find(
      (c) => c.getAttribute("data-axm-ruler") === "measure",
    )!;
  const enclosureOf = (g: FakeElement) => added(g, "enclosure")!;

  // Deliver labels + gap + enclosure, but withhold prevCard's measure: Switcher waits cleanly.
  observer.deliver(
    wide(prevLabel, 70),
    wide(nextLabel, 90),
    gap(nav, 16),
    gap(prevCard, 4),
    gap(nextCard, 4),
    [enclosureOf(prevCard), [34, 1], [34, 1]],
    [enclosureOf(nextCard), [34, 1], [34, 1]],
    [measureOf(nextCard), [190, 1], [190, 1]],
    slot(nav, 600),
  );
  assert.equal(mode(nav), null);

  // Deliver prevCard measure (190): each card start = max(label, 190) + 34 = 224.
  // Equal row needs 2 * 224 + 16 = 464.
  observer.deliver([measureOf(prevCard), [190, 1], [190, 1]]);
  assert.equal(mode(nav), "row");
  observer.deliver(slot(nav, 464));
  assert.equal(mode(nav), "row");
  observer.deliver(slot(nav, 463));
  assert.equal(mode(nav), "column");

  // Direct hidden on a container atom updates requirement on refresh (prevCard becomes max(70, 0) + 34 = 104, equal max still 224).
  nextTitle.setAttribute("hidden", "");
  nextLabel.setAttribute("data-axm-atom", "");
  observer.deliver(wide(nextLabel, 250));
  // Equal now needs 2 * (250 + 34) + 16 = 584, because nextTitle is hidden -> excluded after refresh.
  composition.refresh();
  observer.deliver(slot(nav, 584));
  assert.equal(mode(nav), "row");
  observer.deliver(slot(nav, 583));
  assert.equal(mode(nav), "column");

  // Disposal removes enclosure, measure, ruler, slot, and releases all targets.
  composition.dispose();
  assert.equal(observer.targets.size, 0);
  assert.equal(added(prevCard, "enclosure"), undefined);
  assert.equal(added(prevCard, "ruler"), undefined);
});

test("container atoms permit an independent composition inside without claim conflicts, and invalid allocations refuse cleanly", () => {
  const { observer, group, atom, register } = setup();
  const card = atom("div");
  card.setAttribute("data-axm-atom", "container");
  const innerA = atom("a");
  const innerB = atom("a");
  const innerSwitcher = group("Switcher", innerA, innerB);
  card.append(innerSwitcher);

  const outer = group("Switcher", card);
  outer.setAttribute("data-axm-allocation", "grow");

  const outerReg = register(outer);
  const innerReg = register(innerSwitcher);
  const outerMeasure = added(outer, "ruler")!.children.find(
    (c) => c.getAttribute("data-axm-ruler") === "measure",
  )!;
  observer.deliver(
    gap(outer, 16),
    [outerMeasure, [220, 1], [220, 1]],
    slot(outer, 300),
    wide(innerA, 100),
    wide(innerB, 100),
    gap(innerSwitcher, 12),
    slot(innerSwitcher, 200),
  );
  assert.equal(mode(outer), "row");
  assert.equal(
    mode(innerSwitcher),
    "column",
    "212 > 200 keeps inner Switcher independent",
  );

  outerReg.dispose();
  innerReg.dispose();
  assert.equal(observer.targets.size, 0);

  // Invalid allocation values throw before touching DOM.
  const badStack = group("Stack", atom());
  badStack.setAttribute("data-axm-allocation", "equal");
  assert.throws(
    () => register(badStack),
    /only supported on Switcher, not Stack/,
  );
  assert.equal(badStack.getAttribute(level), null);

  const badSwitcher = group("Switcher", atom());
  badSwitcher.setAttribute("data-axm-allocation", "stretch");
  assert.throws(
    () => register(badSwitcher),
    /"equal" or "grow", not "stretch"/,
  );
  assert.equal(badSwitcher.getAttribute(level), null);
});

test("container-hosted independent Switcher keeps slot deeper than enclosing nested Switcher in both registration orders", () => {
  for (const order of ["outer-first", "inner-first"] as const) {
    const { observer, group, atom, register } = setup();
    const container = atom("div");
    container.setAttribute("data-axm-atom", "container");
    const indepA = atom("a");
    const indepB = atom("a");
    const indep = group("Switcher", indepA, indepB);
    container.append(indep);

    const nested = group("Switcher", atom("span"), container);
    const deepSibling = group("Stack", group("Stack", atom("span")));
    const outer = group("Switcher", nested, deepSibling);

    const checkDepthOrder = () => {
      const slots = new Set([slotOf(outer), slotOf(nested), slotOf(indep)]);
      const outerMeasured = [...observer.targets].filter(
        (box) =>
          !slots.has(box) &&
          box !== indepA &&
          box !== indepB &&
          box !== added(indep, "ruler")!.children[0]!,
      );
      const deepestOuter = Math.max(...outerMeasured.map((b) => b.depth));
      assert.ok(slotOf(nested).depth > deepestOuter);
      assert.ok(
        slotOf(indep).depth > slotOf(nested).depth,
        `${order}: indep slot (${slotOf(indep).depth}) must sit deeper than nested slot (${slotOf(nested).depth})`,
      );
    };

    const outerReg = order === "outer-first" ? register(outer) : undefined;
    const indepReg = register(indep);
    const lateOuter = outerReg ?? register(outer);
    checkDepthOrder();

    // Growing the outer composition deeper propagates automatically into indep's slot.
    deepSibling.append(group("Stack", group("Stack", atom("span"))));
    lateOuter.refresh();
    checkDepthOrder();

    // Disposing the enclosing composition releases its depth floor so indep returns to shallow placement.
    lateOuter.dispose();
    assert.equal(slotOf(indep).depth, indep.depth + 1);
    indepReg.dispose();
    assert.equal(observer.targets.size, 0);
  }
});

test("D2 semantic attributes (attachment, divider, enclosure, readable-box) compose with enclosure probes and preserve authored marks on dispose", () => {
  const { document, observer, group, atom, register } = setup();
  const eyebrow = atom("small");
  const containerAtom = document.createElement("span");
  containerAtom.setAttribute("data-axm-atom", "container");
  const readableBox = document.createElement("span");
  readableBox.setAttribute("data-axm-readable-box", "");
  containerAtom.append(readableBox);

  const card = group("Stack", eyebrow, containerAtom);
  card.setAttribute("data-axm-enclosure", "card");
  card.setAttribute("data-axm-attachment", "tight");

  const lead = atom("span");
  const heading = group("Switcher", lead, card);
  heading.setAttribute("data-axm-attachment", "distinct");
  heading.setAttribute("data-axm-divider", "row-only");

  const registration = register(heading);
  const measureProbe = added(card, "ruler")!.children[1]!;
  const enclosureProbe = added(card, "enclosure")!;

  // lead(100) + card(eyebrow 60 vs start-measure 200 -> 200, plus enclosure 34) + row gap 36 = 370.
  observer.deliver(
    wide(lead, 100),
    wide(eyebrow, 60),
    [measureProbe, [200, 1], [200, 1]],
    [enclosureProbe, [34, 1], [34, 1]],
    gap(heading, 36),
    gap(card, 4),
    slot(heading, 370),
  );
  assert.equal(mode(heading), "row");
  observer.deliver(slot(heading, 369));
  assert.equal(mode(heading), "column");

  registration.dispose();
  assert.equal(heading.getAttribute("data-axm-attachment"), "distinct");
  assert.equal(heading.getAttribute("data-axm-divider"), "row-only");
  assert.equal(card.getAttribute("data-axm-enclosure"), "card");
  assert.equal(card.getAttribute("data-axm-attachment"), "tight");
  assert.equal(readableBox.hasAttribute("data-axm-readable-box"), true);
  assert.equal(heading.hasAttribute(level), false);
  assert.equal(heading.hasAttribute(arrangement), false);
  assert.equal(observer.targets.size, 0);
});

test("nested Switchers publish --axm-divider-inset to direct members across arbitrary depth and clean up on move or dispose", () => {
  const { observer, group, atom, register } = setup();
  const trackStyle = (el: ReturnType<typeof atom>) => {
    const props = new Map<string, string>();
    const syncAttr = () => {
      if (props.size === 0) el.setAttribute("style", "");
      else {
        el.setAttribute(
          "style",
          [...props.entries()].map(([k, v]) => `${k}: ${v}`).join("; "),
        );
      }
    };
    Object.assign(el, {
      style: {
        setProperty(name: string, value: string) {
          props.set(name, value);
          syncAttr();
        },
        removeProperty(name: string) {
          props.delete(name);
          syncAttr();
        },
        getPropertyValue(name: string) {
          return props.get(name) ?? "";
        },
      },
    });
    return {
      el,
      inset: () => props.get("--axm-divider-inset") ?? "",
    };
  };

  const innerLead = trackStyle(atom("a"));
  const innerEnd = trackStyle(atom("a"));
  const inner = trackStyle(group("Switcher", innerLead.el, innerEnd.el));
  inner.el.setAttribute("data-axm-divider", "row-only");

  const midLead = trackStyle(atom("a"));
  const middle = trackStyle(group("Switcher", midLead.el, inner.el));
  middle.el.setAttribute("data-axm-divider", "row-only");

  const outerLead = trackStyle(atom("span"));
  const outer = trackStyle(group("Switcher", outerLead.el, middle.el));
  outer.el.setAttribute("data-axm-divider", "row-only");

  const registration = register(outer.el);
  observer.deliver(
    gap(outer.el, 36),
    gap(middle.el, 27),
    gap(inner.el, 45),
    wide(outerLead.el, 50),
    wide(midLead.el, 40),
    wide(innerLead.el, 30),
    wide(innerEnd.el, 30),
    slot(outer.el, 500),
    slot(middle.el, 400),
    slot(inner.el, 200),
  );

  assert.equal(outerLead.inset(), "-18px");
  assert.equal(middle.inset(), "-18px");
  assert.equal(midLead.inset(), "-13.5px");
  assert.equal(inner.inset(), "-13.5px");
  assert.equal(innerLead.inset(), "-22.5px");
  assert.equal(innerEnd.inset(), "-22.5px");

  // Gap resize on outer updates middle without disturbing deeper levels.
  observer.deliver(gap(outer.el, 48));
  assert.equal(outerLead.inset(), "-24px");
  assert.equal(middle.inset(), "-24px");
  assert.equal(inner.inset(), "-13.5px");
  assert.equal(innerEnd.inset(), "-22.5px");

  // Moving a member from inner to outer updates its inset owner cleanly,
  // and moving a member into a non-Switcher Stack clears its inset.
  const stackMember = trackStyle(atom("span"));
  const holder = trackStyle(group("Stack", stackMember.el));
  outer.el.append(innerEnd.el, holder.el);
  holder.el.append(midLead.el);
  registration.refresh();
  assert.equal(innerEnd.inset(), "-24px");
  assert.equal(holder.inset(), "-24px");
  assert.equal(midLead.inset(), "");
  assert.equal(midLead.el.hasAttribute("style"), false);

  registration.dispose();
  for (const item of [outerLead, middle, inner, innerLead, innerEnd, holder]) {
    assert.equal(item.inset(), "");
    assert.equal(item.el.hasAttribute("style"), false);
  }
});

test("Cluster cannot be nested directly inside a Switcher or Grid without a container atom", () => {
  const { document, group, atom, register } = setup();
  const cluster = group("Cluster", atom("span"), atom("span"));
  const switcher = group("Switcher", atom("span"), cluster);
  assert.throws(
    () => register(switcher),
    /Cluster cannot be nested directly inside a Switcher or Grid/,
  );

  const clusterInGrid = group("Cluster", atom("span"));
  const grid = group("Grid", atom("span"), clusterInGrid);
  assert.throws(
    () => register(grid),
    /Cluster cannot be nested directly inside a Switcher or Grid/,
  );

  const isolated = document.createElement("div");
  isolated.setAttribute("data-axm-atom", "container");
  isolated.append(group("Cluster", atom("span"), atom("span")));
  const okSwitcher = group("Switcher", atom("span"), isolated);
  const reg = register(okSwitcher);
  reg.dispose();
});

test("refresh from Grid to PairList clears data-axm-columns", () => {
  const { document, observer, group, atom, register } = setup();
  const a = atom("div");
  const b = atom("div");
  const grid = group("Grid", a, b);
  const reg = register(grid);

  observer.deliver(gap(grid, 16), wide(a, 100), wide(b, 100), slot(grid, 400));
  assert.equal(grid.getAttribute("data-axm-columns"), "2");

  // Transition the same element in place from Grid to PairList.
  grid.setAttribute("data-axm", "PairList");
  a.remove();
  b.remove();
  const row = document.createElement("div");
  row.setAttribute("data-axm-pair-row", "");
  const dt = document.createElement("dt");
  const dd = document.createElement("dd");
  row.append(dt, dd);
  grid.append(row);

  reg.refresh();
  assert.equal(grid.hasAttribute("data-axm-columns"), false);
  assert.equal(grid.hasAttribute("data-axm-arrangement"), false);

  reg.dispose();
});

test("authored composition refuses nesting inside a sealed atom in both orders while allowing container atoms", () => {
  const { document, group, atom, register } = setup();

  for (const outerFirst of [true, false]) {
    const sealed = atom("div");
    const inner = group("Stack", atom("span"));
    sealed.append(inner);
    const outer = group("Switcher", sealed);

    if (outerFirst) {
      const outerReg = register(outer);
      assert.throws(
        () => register(inner),
        /group is inside an atom that belongs to another authored composition/,
      );
      assert.equal(inner.hasAttribute("data-axm-level"), false);
      outerReg.dispose();
      register(inner).dispose();
    } else {
      const innerReg = register(inner);
      assert.throws(
        () => register(outer),
        /atom contains another authored composition/,
      );
      assert.equal(outer.hasAttribute("data-axm-level"), false);
      innerReg.dispose();
      register(outer).dispose();
    }
  }

  for (const outerFirst of [true, false]) {
    const container = document.createElement("div");
    container.setAttribute("data-axm-atom", "container");
    const inner = group("Stack", atom("span"));
    container.append(inner);
    const outer = group("Switcher", container);

    const first = register(outerFirst ? outer : inner);
    const second = register(outerFirst ? inner : outer);
    first.refresh();
    second.refresh();
    second.dispose();
    first.dispose();
  }
});
