// More's controller against a stand-in DOM (more-dom.ts): what it decides,
// what it moves, how it finishes natively, and its lifecycle. Sizes are the
// investigation's actions in ch, used here as px. Real engines, real CSS and
// real input are qualified separately in browsers.
import { test } from "node:test";
import assert from "node:assert/strict";
import { registerAuthoredComposition } from "../packages/layout/internal/authored-elements.ts";
import {
  disclosingAttribute,
  installMore,
  partAttribute,
  signalRole,
  type RowParts,
} from "../packages/layout/internal/more.ts";
import {
  SwitcherCoordinator,
  arrangementAttribute,
} from "../packages/layout/internal/switcher-coordinator.ts";
import {
  Deliveries,
  FakeDocument,
  FakeEvent,
  settle,
  type FakeElement,
} from "./more-dom.ts";

const Observer = Deliveries as unknown as typeof ResizeObserver;
const mechanical = "data-axm-mechanical";
/** A group's rendered signal: its holder, and the box that is observed. */
const signalOf = (group: FakeElement) => {
  const holder = group.children.find(
    (child) => child.getAttribute(mechanical) === signalRole,
  );
  return holder && { holder, box: holder.children[0]! };
};
/** A group's children as the application authored them. */
const ownChildren = (group: FakeElement) =>
  group.children.filter((child) => !child.hasAttribute(mechanical));

function page() {
  const document = new FakeDocument();
  const coordinator = new SwitcherCoordinator(Observer);
  const observer = Deliveries.created.at(-1)!;
  const hidden: ((element: FakeElement) => boolean)[] = [];
  document.invisible = (element) => hidden.some((rule) => rule(element));
  const named = (tagName: string, name: string) => {
    const element = document.createElement(tagName);
    element.setAttribute("data-name", name);
    return element;
  };
  /** Somewhere to put focus that is not in any row. */
  const outside = named("button", "outside");
  document.body.append(outside);

  /** One row as an application authors it: members, trigger, panel, slot
   * and gap measure, with what `more.css` hides modelled for focus. */
  function row(...members: FakeElement[]) {
    const element = named("nav", "row");
    const trigger = named("button", "trigger");
    const panel = named("div", "panel");
    panel.setAttribute("popover", "auto");
    const slot = named("span", "slot");
    const gapMeasure = named("span", "gap");
    gapMeasure.append(document.createElement("span"));
    gapMeasure.append(document.createElement("span"));
    element.append(...members, trigger, panel, slot, gapMeasure);
    document.body.append(element);
    hidden.push(
      (each) =>
        (each === trigger && !element.hasAttribute(disclosingAttribute)) ||
        (each === panel && !panel.matches(":popover-open")),
    );
    const parts = {
      row: element,
      panel,
      trigger,
      members,
      slot,
      gapMeasure,
    } as unknown as RowParts;
    const widths = new Map<FakeElement, number>();
    /** One delivery of everything the row watches: the first frame after
     * it is installed. A member of width 0 is a rendered group with nothing
     * in it, whose own box has no size and whose signal has one. */
    const report = (offered: number, sizes: readonly number[]) => {
      members.forEach((member, index) => widths.set(member, sizes[index]!));
      observer.deliver(
        [slot, offered, 0],
        [gapMeasure, 2, 1],
        [trigger, 8, 20],
        ...members.flatMap((member) => {
          const width = widths.get(member)!;
          const signal = signalOf(member);
          return [
            [member, width, width > 0 ? 20 : 0] as const,
            ...(signal ? [[signal.box, 0, 1] as const] : []),
          ];
        }),
      );
    };
    const offer = (offered: number) => observer.deliver([slot, offered, 0]);
    const names = (parent: FakeElement) =>
      parent.children
        .filter((child) => members.includes(child))
        .map((child) => child.getAttribute("data-name"));
    return {
      element,
      trigger,
      panel,
      slot,
      gapMeasure,
      members,
      parts,
      report,
      offer,
      inRow: () => names(element),
      inPanel: () => names(panel),
      disclosing: () => element.hasAttribute(disclosingAttribute),
      install: (marked: readonly boolean[]) =>
        installMore(parts, marked, coordinator),
    };
  }
  return { document, coordinator, observer, named, outside, row };
}

/** Open, Other runs, Alert and Follow, as four members of one row. */
function investigation() {
  const context = page();
  const { named } = context;
  const open = named("a", "open"),
    runs = named("a", "runs"),
    alert = named("a", "alert"),
    follow = named("button", "follow");
  const actions = context.row(open, runs, alert, follow);
  return { ...context, ...actions, open, runs, alert, follow };
}
const sizes = [28, 12, 17, 22];
const onlyOpen = [true, false, false, false];
const openAndFollow = [true, false, false, true];
const moves = (...elements: FakeElement[]) =>
  elements.map((element) => element.detached);

// ---- The decision ------------------------------------------------------------

test("nothing moves until the slot, the gap and the trigger have all reported", () => {
  const { install, observer, slot, gapMeasure, trigger, members, inRow } =
    investigation();
  const more = install(onlyOpen);
  const reports = members.map((member, index) => [member, sizes[index]!, 20]);
  observer.deliver(...(reports as [FakeElement, number, number][]));
  observer.deliver([slot, 60, 0]);
  observer.deliver([gapMeasure, 2, 1]);
  assert.deepEqual(inRow(), ["open", "runs", "alert", "follow"]);
  observer.deliver([trigger, 8, 20]);
  assert.deepEqual(inRow(), ["open", "runs"]);
  more.dispose();
});

test("the width chooses: every member while all fit, otherwise More and the preferred members first", () => {
  const row = investigation();
  const more = row.install(openAndFollow);
  row.report(85, sizes);
  assert.deepEqual(row.inRow(), ["open", "runs", "alert", "follow"]);
  assert.equal(row.disclosing(), false);

  // 60ch skips preferred Follow and still admits Other runs.
  row.offer(60);
  assert.deepEqual(row.inRow(), ["open", "runs"]);
  assert.deepEqual(row.inPanel(), ["alert", "follow"]);
  assert.equal(row.disclosing(), true);
  // 62ch replaces Other runs with Follow. Each surface keeps authored order.
  row.offer(62);
  assert.deepEqual(row.inRow(), ["open", "follow"]);
  assert.deepEqual(row.inPanel(), ["runs", "alert"]);
  row.offer(76);
  assert.deepEqual(row.inRow(), ["open", "runs", "follow"]);
  assert.deepEqual(row.inPanel(), ["alert"]);
  row.offer(85);
  assert.deepEqual(row.inRow(), ["open", "runs", "alert", "follow"]);
  assert.equal(row.disclosing(), false);
  // The trigger and panel stay where the application put them.
  assert.deepEqual(
    row.element.children
      .slice(4)
      .map((child) => child.getAttribute("data-name")),
    ["trigger", "panel", "slot", "gap"],
  );
  more.dispose();
});

test("only a member whose surface changes is moved, and a report that changes nothing decides nothing", () => {
  const { install, report, offer, open, runs, alert, follow, element } =
    investigation();
  const more = install(openAndFollow);
  report(60, sizes);
  assert.deepEqual(moves(open, runs, alert, follow), [0, 0, 1, 1]);
  let writes = 0;
  element.attributeChanged = () => writes++;
  offer(60);
  report(61, sizes);
  assert.deepEqual(moves(open, runs, alert, follow), [0, 0, 1, 1]);
  assert.equal(writes, 0, "the published attribute is written on change only");
  offer(62);
  assert.deepEqual(moves(open, runs, alert, follow), [0, 1, 1, 2]);
  more.dispose();
});

test("a label that changes behind the closed panel changes the decision at a fixed width", () => {
  const { install, report, observer, follow, inRow, inPanel } = investigation();
  const more = install(openAndFollow);
  report(62, sizes);
  assert.deepEqual(inRow(), ["open", "follow"]);
  // Follow becomes Following, 25ch: Open, Following and More need 65ch.
  observer.deliver([follow, 25, 20]);
  assert.deepEqual(inRow(), ["open", "runs"]);
  assert.deepEqual(inPanel(), ["alert", "follow"]);
  // And back, while it is behind the closed panel.
  observer.deliver([follow, 22, 20]);
  assert.deepEqual(inRow(), ["open", "follow"]);
  more.dispose();
});

test("marks apply before mark() returns, and name this row's own members", () => {
  const { install, report, inRow } = investigation();
  const more = install(onlyOpen);
  report(62, sizes);
  assert.deepEqual(inRow(), ["open", "runs"]);
  more.mark(openAndFollow);
  assert.deepEqual(inRow(), ["open", "follow"]);
  assert.throws(() => more.mark([true]), /one mark for each member/);
  assert.deepEqual(inRow(), ["open", "follow"]);
  more.dispose();
});

// ---- Groups --------------------------------------------------------------------

/** Open, and Related actions: Other runs beside the pair Alert + Follow. */
function nested() {
  const context = page();
  const { named } = context;
  const open = named("a", "open"),
    runs = named("a", "runs"),
    alert = named("a", "alert"),
    follow = named("button", "follow");
  const inner = named("div", "inner"),
    outer = named("div", "outer");
  inner.append(alert, follow);
  outer.append(runs, inner);
  const actions = context.row(open, outer);
  return { ...context, ...actions, open, runs, alert, follow, inner, outer };
}

test("a group is one member: it moves whole, and nothing inside it is moved or re-read", () => {
  const { install, report, offer, runs, alert, follow, inner, outer, inPanel } =
    nested();
  const more = install([true, false]);
  report(86, [28, 55]);
  assert.deepEqual(inPanel(), []);
  offer(84);
  assert.deepEqual(inPanel(), ["outer"]);
  assert.deepEqual(moves(outer, inner, runs, alert, follow), [1, 0, 0, 0, 0]);
  assert.deepEqual(ownChildren(outer), [runs, inner]);
  assert.deepEqual(inner.children, [alert, follow]);
  more.dispose();
});

test("focus anywhere in a group retains the outer member; crossing an inner boundary does not release it", async () => {
  const row = nested();
  const { open, runs, alert, follow, inner, outer, outside, observer } = row;
  const more = row.install([true, false]);
  row.report(86, [28, 55]);
  follow.focus();
  await settle();
  // Follow becomes Following: the group needs 58ch, and the row 88ch.
  observer.deliver([outer, 58, 20]);
  // The group and More need 68ch; adding preferred Open would need 98ch.
  assert.deepEqual(row.inRow(), ["outer"]);
  assert.deepEqual(row.inPanel(), ["open"]);
  const settled = moves(open, outer, inner, runs, alert, follow);
  assert.deepEqual(settled, [1, 0, 0, 0, 0, 0]);

  // Follow -> Alert, inside the inner pair; then -> Other runs, outside it.
  for (const next of [alert, runs]) {
    next.focus();
    await settle();
    assert.deepEqual(row.inRow(), ["outer"]);
    assert.deepEqual(moves(open, outer, inner, runs, alert, follow), settled);
  }
  assert.deepEqual(
    [follow.focused, alert.focused, runs.focused],
    [1, 1, 1],
    "the row focused nothing itself",
  );

  // Leaving the outer group releases it to the width.
  outside.focus();
  await settle();
  assert.deepEqual(row.inRow(), ["open"]);
  assert.deepEqual(row.inPanel(), ["outer"]);
  assert.deepEqual(ownChildren(outer), [runs, inner]);
  more.dispose();
});

test("a group of one is still a group: it moves whole and is retained by focus inside it", async () => {
  const context = page();
  const { named } = context;
  const open = named("a", "open"),
    only = named("div", "only"),
    follow = named("button", "follow");
  only.append(follow);
  const row = context.row(open, only);
  const more = row.install([true, false]);
  row.report(50, [28, 22]);
  assert.deepEqual(row.inPanel(), ["only"]);
  assert.deepEqual(ownChildren(only), [follow]);
  row.offer(52);
  follow.focus();
  await settle();
  row.offer(50);
  assert.deepEqual(row.inRow(), ["only"]);
  assert.deepEqual(row.inPanel(), ["open"]);
  assert.deepEqual(moves(only, follow), [2, 0]);
  more.dispose();
});

test("a group wider than the row waits behind More alone, and stays in the row while it holds focus", async () => {
  const row = nested();
  const more = row.install([true, false]);
  row.report(50, [28, 55]);
  assert.deepEqual(row.inRow(), ["open"]);
  more.dispose();

  const focused = nested();
  const again = focused.install([true, false]);
  focused.report(86, [28, 55]);
  focused.follow.focus();
  await settle();
  focused.offer(50);
  // It overflows the 50ch row, which scrolls. Open has no room beside it.
  assert.deepEqual(focused.inRow(), ["outer"]);
  assert.equal(focused.outer.detached, 0);
  again.dispose();
});

// ---- Use -----------------------------------------------------------------------

test("the focused member keeps its surface while the others follow the width", async () => {
  const row = investigation();
  const { open, runs, alert, follow, outside, observer } = row;
  const more = row.install(onlyOpen);
  row.report(86, sizes);
  follow.focus();
  await settle();
  observer.deliver([follow, 25, 20]);
  // The width alone would send Following behind More. It stays; Alert goes.
  assert.deepEqual(row.inRow(), ["open", "runs", "follow"]);
  assert.deepEqual(row.inPanel(), ["alert"]);
  assert.equal(follow.detached, 0);
  assert.equal(follow.focused, 1, "nothing re-focused it");
  assert.equal(row.document.activeElement, follow);

  // Focus on another member of the row releases Following to the width.
  open.focus();
  await settle();
  assert.deepEqual(row.inRow(), ["open", "runs", "alert"]);
  assert.deepEqual(row.inPanel(), ["follow"]);
  assert.equal(open.detached, 0);
  outside.focus();
  await settle();
  assert.deepEqual(row.inRow(), ["open", "runs", "alert"]);
  assert.deepEqual(moves(open, runs), [0, 0]);
  more.dispose();
});

test("an open panel retains nothing: with focus on More, returning members empty and close it", async () => {
  const row = investigation();
  const { alert, follow, trigger, panel, document } = row;
  const more = row.install(onlyOpen);
  row.report(60, sizes);
  assert.deepEqual(row.inPanel(), ["alert", "follow"]);
  trigger.focus();
  panel.showPopover();
  await settle();
  assert.deepEqual(row.inPanel(), ["alert", "follow"], "opening moves nothing");

  row.offer(71);
  assert.deepEqual(row.inPanel(), ["follow"], "the open panel is not held");
  assert.equal(panel.matches(":popover-open"), true);
  assert.equal(document.activeElement, trigger);
  assert.equal(alert.focused, 0, "More is still there, and keeps focus");

  row.offer(60);
  row.offer(100);
  assert.deepEqual(row.inRow(), ["open", "runs", "alert", "follow"]);
  assert.equal(row.disclosing(), false);
  assert.equal(panel.matches(":popover-open"), false);
  // More was about to be hidden with focus on it: the first returning
  // member takes focus.
  assert.equal(document.activeElement, alert);
  assert.deepEqual([alert.focused, follow.focused], [1, 0]);
  assert.deepEqual(document.errors, []);
  more.dispose();
});

test("a member focused inside the open panel stays there while the others return, until focus leaves it", async () => {
  const row = investigation();
  const { alert, follow, trigger, panel, document } = row;
  const more = row.install(onlyOpen);
  row.report(60, sizes);
  trigger.focus();
  panel.showPopover();
  follow.focus();
  await settle();

  row.offer(100);
  assert.deepEqual(row.inRow(), ["open", "runs", "alert"]);
  assert.deepEqual(row.inPanel(), ["follow"]);
  assert.equal(row.disclosing(), true);
  assert.equal(panel.matches(":popover-open"), true);
  assert.equal(document.activeElement, follow);
  assert.deepEqual([follow.detached, follow.focused], [1, 1]);

  // Escape: the browser closes the panel and returns focus to More.
  panel.hidePopover();
  trigger.focus();
  await settle();
  assert.deepEqual(row.inRow(), ["open", "runs", "alert", "follow"]);
  assert.equal(row.disclosing(), false);
  assert.equal(document.activeElement, follow);
  assert.equal(alert.focused, 0);
  more.dispose();
});

test("an unfinished pointer press pauses the row through its completion, wherever it is released", async () => {
  const row = investigation();
  const { follow, outside, document } = row;
  const more = row.install(onlyOpen);
  row.report(86, sizes);
  document.dispatch(follow, "pointerdown");
  row.offer(60);
  assert.deepEqual(row.inRow(), ["open", "runs", "alert", "follow"]);
  document.dispatch(outside, "pointerup");
  // The browser's own click still finds the control where it was pressed.
  assert.deepEqual(row.inRow(), ["open", "runs", "alert", "follow"]);
  await settle();
  assert.deepEqual(row.inRow(), ["open", "runs"]);

  // A cancelled press ends the same way, and a secondary button is no press.
  document.dispatch(follow, "pointerdown");
  row.offer(86);
  assert.deepEqual(row.inRow(), ["open", "runs"]);
  document.dispatch(follow, "pointercancel");
  await settle();
  assert.deepEqual(row.inRow(), ["open", "runs", "alert", "follow"]);
  document.dispatch(follow, "pointerdown", { button: 2 });
  row.offer(60);
  assert.deepEqual(row.inRow(), ["open", "runs"]);
  more.dispose();
});

test("a press is recognized inside any member and on More, with no class; elsewhere in the row it is not one", async () => {
  const row = nested();
  const { alert, trigger, element, document } = row;
  const more = row.install([true, false]);
  row.report(86, [28, 55]);
  assert.equal(alert.getAttribute("class"), null);

  // Deep inside a group.
  document.dispatch(alert, "pointerdown");
  row.offer(50);
  assert.deepEqual(row.inRow(), ["open", "outer"]);
  document.dispatch(alert, "pointerup");
  await settle();
  assert.deepEqual(row.inRow(), ["open"]);

  // On More itself.
  document.dispatch(trigger, "pointerdown");
  row.offer(86);
  assert.deepEqual(row.inRow(), ["open"]);
  document.dispatch(trigger, "pointerup");
  await settle();
  assert.deepEqual(row.inRow(), ["open", "outer"]);

  // On the row's own background, or its scrollbar.
  document.dispatch(element, "pointerdown");
  row.offer(50);
  assert.deepEqual(row.inRow(), ["open"]);
  more.dispose();
});

test("held Space pauses the row until it is released, or until its target loses focus", async () => {
  const row = investigation();
  const { follow, outside, document } = row;
  const more = row.install(onlyOpen);
  row.report(86, sizes);
  follow.focus();
  await settle();

  document.dispatch(follow, "keydown", { key: " " });
  row.offer(50);
  assert.deepEqual(row.inRow(), ["open", "runs", "alert", "follow"]);
  document.dispatch(follow, "keyup", { key: " " });
  await settle();
  // Released: the focused member stays, and the others follow the width.
  // Follow and More need 32ch; Other runs fits beside them, Open does not.
  assert.deepEqual(row.inRow(), ["runs", "follow"]);

  row.offer(86);
  assert.deepEqual(row.inRow(), ["open", "runs", "alert", "follow"]);
  // Enter, a repeat, and a prevented Space are not presses.
  document.dispatch(follow, "keydown", { key: "Enter" });
  document.dispatch(follow, "keydown", { key: " ", repeat: true });
  document.dispatch(follow, "keydown", { key: " ", defaultPrevented: true });
  row.offer(84);
  assert.deepEqual(row.inRow(), ["open", "runs", "follow"]);
  // Nor is Space on a link, which scrolls and activates nothing on release.
  row.offer(86);
  row.alert.focus();
  await settle();
  document.dispatch(row.alert, "keydown", { key: " " });
  row.offer(60);
  assert.deepEqual(row.inRow(), ["open", "alert"]);
  outside.focus();
  await settle();
  row.offer(86);
  follow.focus();
  await settle();
  row.offer(84);
  assert.deepEqual(row.inRow(), ["open", "runs", "follow"]);

  // Leaving the control cancels the press: no keyup is needed.
  document.dispatch(follow, "keydown", { key: " " });
  row.offer(50);
  assert.deepEqual(row.inRow(), ["open", "runs", "follow"]);
  outside.focus();
  await settle();
  assert.deepEqual(row.inRow(), ["open"]);
  more.dispose();
});

test("a native drag keeps the press it began as until the drag ends, even with no pointerup", async () => {
  const row = investigation();
  const { alert, follow, document } = row;
  const more = row.install(onlyOpen);
  row.report(86, sizes);

  document.dispatch(alert, "pointerdown");
  document.dispatch(alert, "dragstart");
  await settle();
  row.offer(60);
  assert.deepEqual(row.inRow(), ["open", "runs", "alert", "follow"]);
  document.dispatch(alert, "dragend");
  await settle();
  assert.deepEqual(row.inRow(), ["open", "runs"]);

  // A cancelled dragstart has no dragend; the ordinary press remains.
  document.dispatch(follow, "pointerdown", { pointerId: 7 });
  document.dispatch(follow, "dragstart", { defaultPrevented: true });
  await settle();
  row.offer(86);
  assert.deepEqual(row.inRow(), ["open", "runs"]);
  document.dispatch(follow, "pointerup", { pointerId: 7 });
  await settle();
  assert.deepEqual(row.inRow(), ["open", "runs", "alert", "follow"]);
  more.dispose();
});

test("losing the window ends a press whose release never arrives", async () => {
  const row = investigation();
  const { follow, document } = row;
  const more = row.install(onlyOpen);
  row.report(86, sizes);
  document.dispatch(follow, "pointerdown");
  row.offer(60);
  assert.deepEqual(row.inRow(), ["open", "runs", "alert", "follow"]);
  document.defaultView.run(new FakeEvent("blur"), false, () => {});
  await settle();
  assert.deepEqual(row.inRow(), ["open", "runs"]);
  more.dispose();
});

// ---- Hidden, empty and absent members --------------------------------------------

test("a hidden member takes no width or gap, is never moved, and does not freeze the others", () => {
  const row = investigation();
  const { runs, alert, follow, observer } = row;
  const more = row.install(onlyOpen);
  row.report(71, sizes);
  assert.deepEqual(row.inRow(), ["open", "runs", "alert"]);

  // The application hides Other runs: the other three need exactly 71ch.
  observer.deliver([runs, 0, 0]);
  assert.deepEqual(row.inRow(), ["open", "runs", "alert", "follow"]);
  assert.equal(row.disclosing(), false);
  row.offer(60);
  assert.deepEqual(row.inRow(), ["open", "runs", "alert"]);
  assert.equal(runs.detached, 0);

  // Shown again, it is decided like any member.
  observer.deliver([runs, 12, 20]);
  assert.deepEqual(row.inRow(), ["open", "runs"]);
  assert.deepEqual(row.inPanel(), ["alert", "follow"]);
  assert.deepEqual(moves(runs, alert, follow), [0, 1, 3]);
  more.dispose();
});

test("members hidden behind More do not keep More, and are found again when shown", async () => {
  const row = investigation();
  const { alert, follow, trigger, document, observer } = row;
  const more = row.install(onlyOpen);
  row.report(60, sizes);
  trigger.focus();
  await settle();
  observer.deliver([alert, 0, 0], [follow, 0, 0]);
  // Nothing rendered is behind More, so More goes. They stay where they are.
  assert.equal(row.disclosing(), false);
  assert.deepEqual(row.inPanel(), ["alert", "follow"]);
  assert.deepEqual(moves(alert, follow), [1, 1]);
  // Nothing returned; continue to More's nearest eligible inline predecessor.
  assert.equal(document.activeElement, row.runs);
  assert.deepEqual([alert.focused, follow.focused], [0, 0]);

  observer.deliver([follow, 22, 20]);
  assert.equal(row.disclosing(), true);
  assert.deepEqual(row.inPanel(), ["alert", "follow"]);
  assert.deepEqual(moves(alert, follow), [1, 1]);
  more.dispose();
});

test("a rendered group with nothing in it is a member: no width, its gap, and it moves", () => {
  const context = page();
  const open = context.named("a", "open"),
    empty = context.named("div", "empty"),
    alert = context.named("a", "alert");
  const row = context.row(open, empty, alert);
  const more = row.install([true, false, false]);
  // Its own box has no size; its signal says it is rendered. 28 + 0 + 17
  // and two gaps.
  row.report(49, [28, 0, 17]);
  assert.deepEqual(row.inRow(), ["open", "empty", "alert"]);
  // One gap short. Open and More need 38ch; the empty group fits at 40ch.
  row.offer(48);
  assert.deepEqual(row.inRow(), ["open", "empty"]);
  row.offer(39);
  assert.deepEqual(row.inRow(), ["open"]);
  assert.deepEqual(row.inPanel(), ["empty", "alert"]);
  assert.equal(empty.detached, 1);
  // The signal travelled with the group, and is all that was added to it.
  assert.equal(signalOf(empty)!.holder.parentNode, empty);
  assert.deepEqual(ownChildren(empty), []);

  // Hidden, the same group takes neither width nor gap, and stays put.
  context.observer.deliver([signalOf(empty)!.box, 0, 0], [alert, 0, 0]);
  assert.equal(row.disclosing(), false);
  assert.deepEqual(row.inPanel(), ["empty", "alert"]);
  more.dispose();
});

test("a hidden group without an initial report is told from an empty one", () => {
  // Two rows that differ only in whether the middle group is rendered.
  // Neither group's own box is ever reported: both are 0x0 from the start.
  for (const rendered of [true, false]) {
    const context = page();
    const open = context.named("a", "open"),
      middle = context.named("div", "middle"),
      alert = context.named("a", "alert");
    const row = context.row(open, middle, alert);
    const more = row.install([true, false, false]);
    const { observer } = context;
    observer.deliver(
      [row.slot, 48, 0],
      [row.gapMeasure, 2, 1],
      [row.trigger, 8, 20],
      [open, 28, 20],
      [alert, 17, 20],
      // Exercise the permitted absence of an initially hidden box's report.
      ...(rendered ? [[signalOf(middle)!.box, 0, 1] as const] : []),
    );
    // Open and Alert need 47ch. With a rendered group between them, 49ch.
    assert.deepEqual(
      row.inRow(),
      rendered ? ["open", "middle"] : ["open", "middle", "alert"],
    );
    assert.equal(row.disclosing(), rendered);
    assert.equal(middle.detached, 0);
    more.dispose();
  }
});

test("until the row's own boxes report, a missing member report is not taken for a hidden member", () => {
  const context = page();
  const open = context.named("a", "open"),
    alert = context.named("a", "alert");
  const row = context.row(open, alert);
  const more = row.install([true, false]);
  // Only Open has reported. Alert is unknown, not hidden: nothing moves.
  context.observer.deliver([open, 28, 20], [row.slot, 30, 0]);
  assert.deepEqual(row.inRow(), ["open", "alert"]);
  context.observer.deliver([row.gapMeasure, 2, 1]);
  assert.deepEqual(row.inRow(), ["open", "alert"]);
  assert.equal(row.disclosing(), false);
  // The row's own boxes arrive, with Alert in the same delivery. Open and
  // More need 38ch of the 30ch; Alert and More need 27ch.
  context.observer.deliver([row.trigger, 8, 20], [alert, 17, 20]);
  assert.deepEqual(row.inRow(), ["alert"]);
  assert.deepEqual(row.inPanel(), ["open"]);
  more.dispose();
});

test("a group the application empties wholesale gets its signal back, and is counted again when it reports", () => {
  const context = page();
  const open = context.named("a", "open"),
    tools = context.named("div", "tools"),
    save = context.named("button", "save"),
    alert = context.named("a", "alert");
  tools.append(save);
  const row = context.row(open, tools, alert);
  const more = row.install([true, false, false]);
  row.report(62, [28, 13, 17]);
  assert.deepEqual(row.inRow(), ["open", "tools", "alert"]);
  const { holder, box } = signalOf(tools)!;

  // As `replaceChildren()` does: everything goes, the signal included.
  for (const child of [...tools.children]) child.remove();
  context.observer.deliver([tools, 0, 0], [box, 0, 0]);
  assert.equal(holder.parentNode, tools, "put back at the next decision");
  assert.deepEqual(ownChildren(tools), []);
  // Now rendered and empty: Open, the group and Alert need 49ch.
  context.observer.deliver([box, 0, 1]);
  row.offer(48);
  assert.deepEqual(row.inRow(), ["open", "tools"]);
  assert.deepEqual(row.inPanel(), ["alert"]);
  more.dispose();
  assert.equal(holder.parentNode, null);
});

test("mark after same-task child replacement uses the last attached reports synchronously", () => {
  const context = page();
  const open = context.named("a", "open");
  const tools = context.named("div", "tools");
  const alert = context.named("a", "alert");
  tools.append(context.named("button", "save"));
  const row = context.row(open, tools, alert);
  const more = row.install([true, false, false]);
  row.report(48, [28, 13, 17]);
  assert.deepEqual(row.inRow(), ["open"]);
  const { holder, box } = signalOf(tools)!;
  for (const child of [...tools.children]) child.remove();
  tools.append(context.named("button", "new-save"));
  more.mark([false, true, false]);
  assert.equal(holder.parentNode, tools);
  assert.deepEqual(row.inRow(), ["tools", "alert"]);
  assert.equal(
    context.observer.observations.filter((target) => target === box).length,
    1,
    "an attached report is still held; no detached report requires a restart",
  );
  more.dispose();
});

for (const hide of [false, true])
  test(`repairing a replaced signal waits for an attached report (${hide ? "hidden" : "empty"} group)`, async () => {
    const context = page();
    const open = context.named("a", "open");
    const tools = context.named("div", "tools");
    const save = context.named("button", "save");
    const alert = context.named("a", "alert");
    tools.append(save);
    const row = context.row(open, tools, alert);
    const more = row.install([true, false, false]);
    row.report(48, [28, 13, 17]);
    row.trigger.focus();
    row.panel.showPopover();
    await settle();
    const { holder, box } = signalOf(tools)!;
    const detached = tools.detached;
    for (const child of [...tools.children]) child.remove();
    tools.hidden = hide;

    context.observer.deliver([tools, 0, 0], [box, 0, 0]);
    assert.equal(holder.parentNode, tools);
    assert.equal(
      context.observer.observations.filter((target) => target === box).length,
      2,
      "the repaired box must be reobserved to obtain a fresh attached report",
    );
    assert.deepEqual(
      row.inRow(),
      ["open"],
      "a detached report cannot decide visibility",
    );
    assert.equal(
      context.document.activeElement?.getAttribute("data-name"),
      "trigger",
    );
    assert.equal(row.panel.matches(":popover-open"), true);

    // Re-observation supplies fresh attached evidence, including a zero box.
    context.observer.deliver([box, 0, hide ? 0 : 1]);
    if (hide) {
      assert.equal(tools.detached, detached, "hidden member never moves");
      assert.deepEqual(row.inRow(), ["open", "alert"]);
      assert.equal(
        context.document.activeElement?.getAttribute("data-name"),
        "alert",
      );
    } else {
      assert.deepEqual(row.inRow(), ["open", "tools"]);
      assert.equal(
        context.document.activeElement?.getAttribute("data-name"),
        "trigger",
      );
      assert.equal(row.panel.matches(":popover-open"), true);
    }
    more.dispose();
    assert.equal(context.observer.targets.size, 0);
  });

test("an initially hidden member need not report and does not hold the row back", () => {
  const { install, observer, slot, gapMeasure, trigger, open, runs, alert } =
    investigation();
  const more = install(onlyOpen);
  // Exercise no initial report for Follow, hidden when the row was installed.
  observer.deliver(
    [slot, 52, 0],
    [gapMeasure, 2, 1],
    [trigger, 8, 20],
    [open, 28, 20],
    [runs, 12, 20],
    [alert, 17, 20],
  );
  assert.deepEqual(moves(open, runs, alert), [0, 0, 1]);
  more.dispose();
});

test("a member the application removed or put elsewhere is absent: left where it is, and the others are decided", () => {
  const row = investigation();
  const { runs, alert, follow, outside, document } = row;
  const more = row.install(onlyOpen);
  row.report(60, sizes);
  assert.deepEqual(row.inPanel(), ["alert", "follow"]);

  // Removed from the panel, and moved out of the row, with no report yet.
  alert.remove();
  document.body.insertBefore(runs, outside);
  row.offer(61);
  // Open and Follow are all that is left, and need 52ch with no More.
  assert.deepEqual(row.inRow(), ["open", "follow"]);
  assert.equal(row.disclosing(), false);
  row.offer(40);
  assert.deepEqual(row.inRow(), ["open"]);
  assert.deepEqual(row.inPanel(), ["follow"]);
  assert.equal(alert.parentNode, null);
  assert.equal(runs.parentNode, document.body);
  more.dispose();
  assert.equal(alert.parentNode, null);
  assert.equal(runs.parentNode, document.body);
  assert.equal(follow.parentNode, row.element);
});

// ---- Focus when More goes away ---------------------------------------------------

test("focus continues to the first returning element the browser will focus, not to a first child", async () => {
  const context = page();
  const { named } = context;
  const open = named("a", "open"),
    empty = named("div", "empty"),
    tools = named("div", "tools"),
    label = named("span", "label"),
    off = named("button", "off"),
    scripted = named("button", "scripted"),
    save = named("button", "save");
  off.disabled = true;
  // Reachable by script only, like the inactive items of a roving tabindex.
  scripted.tabIndex = -1;
  scripted.setAttribute("tabindex", "-1");
  tools.append(label, off, scripted, save);
  const row = context.row(open, empty, tools);
  const more = row.install([true, false, false]);
  // Open and More need 38ch; the empty group's gap would make it 40ch.
  row.report(39, [28, 0, 30]);
  assert.deepEqual(row.inPanel(), ["empty", "tools"]);
  row.trigger.focus();
  await settle();

  row.offer(100);
  assert.deepEqual(row.inRow(), ["open", "empty", "tools"]);
  assert.equal(context.document.activeElement, save);
  assert.equal(off.focused, 1, "the browser was asked, and declined");
  assert.equal(scripted.focused, 0);
  assert.deepEqual(context.document.errors, []);
  more.dispose();
});

test("an application handler that sends focus on from the returning control is not overruled", async () => {
  const row = investigation();
  const { alert, follow, trigger, outside, document } = row;
  const more = row.install(onlyOpen);
  row.report(60, sizes);
  trigger.focus();
  await settle();
  // No mark, no dispose: the application only chooses where focus goes.
  alert.addEventListener("focusin", () => outside.focus());

  row.offer(100);
  assert.deepEqual(row.inRow(), ["open", "runs", "alert", "follow"]);
  assert.equal(document.activeElement, outside);
  assert.deepEqual([alert.focused, follow.focused], [1, 0]);
  assert.deepEqual(document.errors, []);
  more.dispose();
});

test("when no returning member can take focus, the nearest inline predecessor takes focus", async () => {
  const context = page();
  const { named } = context;
  const open = named("a", "open"),
    empty = named("div", "empty"),
    tools = named("div", "tools"),
    off = named("button", "off");
  off.disabled = true;
  tools.append(off);
  const row = context.row(open, empty, tools);
  const more = row.install([true, false, false]);
  row.report(39, [28, 0, 30]);
  assert.deepEqual(row.inPanel(), ["empty", "tools"]);
  row.trigger.focus();
  row.panel.showPopover();
  await settle();

  // An empty group and a group of disabled buttons return.
  row.offer(100);
  assert.deepEqual(row.inRow(), ["open", "empty", "tools"]);
  assert.equal(row.disclosing(), false);
  assert.equal(row.panel.matches(":popover-open"), false);
  assert.equal(off.focused, 1, "the browser was asked, and declined");
  assert.equal(open.focused, 1);
  assert.equal(context.document.activeElement, open);
  assert.deepEqual(context.document.errors, []);
  more.dispose();
});

test("the inline fallback searches backwards and respects an application's focus redirect", async () => {
  const row = investigation();
  const { alert, follow, runs, open, trigger, outside, document } = row;
  alert.disabled = follow.disabled = true;
  const more = row.install(onlyOpen);
  row.report(60, sizes);
  trigger.focus();
  await settle();
  runs.addEventListener("focusin", () => outside.focus());
  row.offer(100);
  assert.equal(document.activeElement, outside);
  assert.deepEqual([runs.focused, open.focused], [1, 0]);
  assert.equal(row.element.hasAttribute("tabindex"), false);
  assert.equal(row.disclosing(), false);
  assert.deepEqual(document.errors, []);
  more.dispose();
});

for (const authored of [undefined, "-1", "0", "2"])
  test(`with no eligible control, row focus preserves authored tabindex ${authored ?? "absence"}`, async () => {
    const row = investigation();
    for (const member of row.members) member.disabled = true;
    if (authored !== undefined) row.element.setAttribute("tabindex", authored);
    const more = row.install(onlyOpen);
    row.report(60, sizes);
    row.trigger.focus();
    await settle();
    row.offer(100);
    assert.equal(row.document.activeElement, row.element);
    assert.equal(row.element.getAttribute("tabindex"), authored ?? "-1");
    row.outside.focus();
    assert.equal(row.element.getAttribute("tabindex"), authored ?? null);
    assert.equal(row.document.activeElement, row.outside);
    more.dispose();
  });

test("temporary row focus yields to an application handler and leaves no tabindex behind", async () => {
  const row = investigation();
  for (const member of row.members) member.disabled = true;
  const more = row.install(onlyOpen);
  row.report(60, sizes);
  row.trigger.focus();
  await settle();
  row.element.addEventListener("focusin", (event) => {
    if (event.target === row.element) row.outside.focus();
  });
  row.offer(100);
  assert.equal(row.document.activeElement, row.outside);
  assert.equal(row.element.hasAttribute("tabindex"), false);
  assert.deepEqual(row.document.errors, []);
  more.dispose();
});

test("row fallback does not overrule focus redirected by a tabindex reaction", async () => {
  const row = investigation();
  for (const member of row.members) member.disabled = true;
  const more = row.install(onlyOpen);
  row.report(60, sizes);
  row.trigger.focus();
  await settle();
  row.element.attributeChanged = (name) => {
    if (name === "tabindex") row.outside.focus();
  };
  row.offer(100);
  assert.equal(row.document.activeElement, row.outside);
  assert.equal(row.element.focused, 0);
  assert.equal(row.element.hasAttribute("tabindex"), false);
  more.dispose();
});

test("disposal cleans up temporary row focus but preserves a later author change", async () => {
  for (const authored of [undefined, "0"]) {
    const row = investigation();
    for (const member of row.members) member.disabled = true;
    const more = row.install(onlyOpen);
    row.report(60, sizes);
    row.trigger.focus();
    await settle();
    row.offer(100);
    if (authored !== undefined) row.element.setAttribute("tabindex", authored);
    more.dispose();
    assert.equal(row.element.getAttribute("tabindex"), authored ?? null);
  }
});

// ---- Installation ----------------------------------------------------------------

/** Everything an installation adds to the page and the shared runtime. */
function footprint(row: ReturnType<typeof investigation>) {
  const parts = [
    row.element,
    row.panel,
    row.trigger,
    row.slot,
    row.gapMeasure,
    ...row.members,
  ];
  return {
    observed: parts.filter((part) => row.observer.targets.has(part)).length,
    named: parts.filter((part) => part.hasAttribute(partAttribute)).length,
    listening:
      row.element.listening +
      row.panel.listening +
      row.document.listening +
      row.document.defaultView.listening,
  };
}
const nothing = { observed: 0, named: 0, listening: 0 };

test("installing names the parts, observes through the one shared observer, and reads the partition from the page", () => {
  const before = Deliveries.created.length;
  const row = investigation();
  assert.equal(Deliveries.created.length, before + 1);
  // A previous arrangement left Follow in the panel.
  row.panel.append(row.follow);
  const more = row.install(onlyOpen);
  assert.equal(Deliveries.created.length, before + 1, "no second observer");
  assert.deepEqual(
    [row.element, row.panel, row.trigger, row.slot, row.gapMeasure].map(
      (part) => part.getAttribute(partAttribute),
    ),
    ["row", "panel", "trigger", "slot", "gap"],
  );
  assert.ok(
    row.members.every((part) => part.getAttribute(partAttribute) === "member"),
  );
  // Slot, gap measure, trigger and four members. Not the row or the panel.
  assert.equal(footprint(row).observed, 7);
  assert.equal(row.follow.detached, 1, "installing moves nothing");
  row.report(100, sizes);
  assert.deepEqual(row.inRow(), ["open", "runs", "alert", "follow"]);
  more.dispose();
  assert.deepEqual(footprint(row), nothing);
});

test("each group gets one inert signal and each action none; disposal and a refused installation remove them", () => {
  const row = nested();
  const { coordinator, observer, open, outer, inner, alert } = row;
  const more = row.install([true, false]);
  const signal = signalOf(outer)!;
  assert.deepEqual(
    ["aria-hidden", "inert"].map((name) => signal.holder.getAttribute(name)),
    ["true", ""],
  );
  assert.equal(outer.children.at(-1), signal.holder, "appended, after members");
  // Not in an action, and not in a group that is not this row's member.
  assert.equal(signalOf(open), undefined);
  assert.equal(signalOf(inner), undefined);
  // Slot, gap measure, trigger, two members and the one signal.
  assert.equal(observer.targets.size, 6);
  more.dispose();
  assert.equal(signalOf(outer), undefined);
  assert.deepEqual(outer.children, [row.runs, inner]);
  assert.equal(observer.targets.size, 0);

  // Refused after the signal was added: the group is as it was.
  const stop = coordinator.measure(row.trigger as unknown as Element, () => {});
  assert.throws(() => row.install([true, false]), /already observed/);
  assert.equal(signalOf(outer), undefined);
  assert.deepEqual(inner.children, [alert, row.follow]);
  assert.deepEqual([...observer.targets], [row.trigger]);
  stop();
});

test("a row that is not one row is refused before anything changes", () => {
  const row = investigation();
  const { parts, coordinator, document, outside } = row;
  const refused = (changed: Partial<RowParts>, marked: readonly boolean[]) =>
    assert.throws(() =>
      installMore({ ...parts, ...changed } as RowParts, marked, coordinator),
    );
  const stray = document.createElement("div") as unknown as HTMLElement;

  refused({}, [true]);
  refused({ slot: parts.gapMeasure! }, onlyOpen);
  refused({ members: [...parts.members, parts.members[0]!] }, [
    ...onlyOpen,
    false,
  ]);
  refused({ slot: stray }, onlyOpen);
  refused({ gapMeasure: stray }, onlyOpen);
  refused({ panel: stray }, onlyOpen);
  refused({ members: [...parts.members, outside as unknown as HTMLElement] }, [
    ...onlyOpen,
    false,
  ]);
  row.panel.removeAttribute("popover");
  refused({}, onlyOpen);
  row.panel.setAttribute("popover", "auto");

  assert.deepEqual(footprint(row), nothing);
  // Nothing was claimed either: the same parts install cleanly.
  const more = row.install(onlyOpen);
  row.report(60, sizes);
  assert.deepEqual(row.inRow(), ["open", "runs"]);
  more.dispose();
});

test("an installation refused part-way releases everything it had acquired", () => {
  const row = investigation();
  const { coordinator, observer, alert } = row;
  // Something else in the runtime already observes one member's box.
  const stop = coordinator.measure(alert as unknown as Element, () => {});
  assert.throws(() => row.install(onlyOpen), /already observed/);
  assert.deepEqual(footprint(row), { ...nothing, observed: 1 });
  assert.deepEqual([...observer.targets], [alert]);
  // No decision of the failed installation is left to conclude.
  row.report(60, sizes);
  assert.deepEqual(row.inRow(), ["open", "runs", "alert", "follow"]);

  stop();
  const more = row.install(onlyOpen);
  row.report(60, sizes);
  assert.deepEqual(row.inRow(), ["open", "runs"]);
  more.dispose();
  assert.deepEqual(footprint(row), nothing);
});

// ---- Disposal ------------------------------------------------------------------

test("two More registrations cannot assign different roles to the same element, in either order", () => {
  for (const outerFirst of [false, true]) {
    const context = page();
    const inner = context.row(context.named("button", "inner-action"));
    const outer = context.row(inner.element);
    const first = outerFirst ? outer.install([false]) : inner.install([false]);
    const role = inner.element.getAttribute(partAttribute);
    const targets = [...context.observer.targets];
    assert.throws(
      () => (outerFirst ? inner.install([false]) : outer.install([false])),
      /More part/,
    );
    assert.equal(inner.element.getAttribute(partAttribute), role);
    assert.deepEqual([...context.observer.targets], targets);
    first.dispose();
    const retry = outerFirst ? inner.install([false]) : outer.install([false]);
    retry.dispose();
    assert.equal(context.observer.targets.size, 0);
  }
});

test("disposal returns the members behind More in authored order and touches nothing already in the row", () => {
  const row = investigation();
  const { open, runs, alert, follow } = row;
  const more = row.install(openAndFollow);
  row.report(62, sizes);
  assert.deepEqual(row.inRow(), ["open", "follow"]);
  const before = moves(open, runs, alert, follow);

  more.dispose();
  assert.deepEqual(row.inRow(), ["open", "runs", "alert", "follow"]);
  assert.deepEqual(row.inPanel(), []);
  assert.deepEqual(moves(open, runs, alert, follow), [
    before[0],
    before[1]! + 1,
    before[2]! + 1,
    before[3],
  ]);
  assert.deepEqual(
    row.element.children.map((child) => child.getAttribute("data-name")),
    ["open", "runs", "alert", "follow", "trigger", "panel", "slot", "gap"],
  );
  assert.equal(row.disclosing(), false);
  assert.deepEqual(footprint(row), nothing);

  // Again does nothing, and later reports and marks reach nothing.
  more.dispose();
  more.mark(onlyOpen);
  row.report(40, sizes);
  assert.deepEqual(row.inRow(), ["open", "runs", "alert", "follow"]);
});

test("disposal re-focuses a control it returns from the open panel, then closes the panel", async () => {
  const row = investigation();
  const { follow, trigger, panel, document } = row;
  const more = row.install(onlyOpen);
  row.report(60, sizes);
  trigger.focus();
  panel.showPopover();
  follow.focus();
  await settle();
  const heard: string[] = [];
  follow.addEventListener("focusin", () => heard.push("focusin"));

  more.dispose();
  assert.deepEqual(row.inRow(), ["open", "runs", "alert", "follow"]);
  assert.equal(document.activeElement, follow);
  assert.deepEqual(heard, ["focusin"]);
  assert.equal(panel.matches(":popover-open"), false);
  assert.deepEqual(document.errors, []);
});

test("disposal does not take focus back from where the application put it during the return", async () => {
  const row = investigation();
  const { follow, trigger, panel, outside, document } = row;
  const more = row.install(onlyOpen);
  row.report(60, sizes);
  trigger.focus();
  panel.showPopover();
  follow.focus();
  await settle();
  // As a custom element's connected callback might, when it is moved.
  follow.connected = () => outside.focus();

  more.dispose();
  assert.deepEqual(row.inRow(), ["open", "runs", "alert", "follow"]);
  assert.equal(document.activeElement, outside);
  assert.equal(follow.focused, 1, "focused once, by the person");
  assert.equal(panel.matches(":popover-open"), false);
});

test("disposal follows an application's redirect to another member that must still return", async () => {
  const row = investigation();
  const { follow, alert, trigger, panel, document } = row;
  const more = row.install(onlyOpen);
  row.report(60, sizes);
  trigger.focus();
  panel.showPopover();
  follow.focus();
  await settle();
  follow.connected = () => alert.focus();
  more.dispose();
  assert.equal(document.activeElement, alert);
  assert.deepEqual([follow.focused, alert.focused], [1, 2]);
  assert.equal(panel.matches(":popover-open"), false);
});

test("disposal respects focus inside a shadow tree even when its document host is body", async () => {
  const row = investigation();
  const { follow, outside, document, trigger, panel } = row;
  const more = row.install(onlyOpen);
  row.report(60, sizes);
  trigger.focus();
  panel.showPopover();
  follow.focus();
  await settle();
  let active = follow;
  Object.defineProperty(row.element, "getRootNode", {
    value: () => ({
      get activeElement() {
        return active;
      },
    }),
  });
  follow.connected = () => {
    outside.focus();
    active = outside;
    document.activeElement = document.body;
  };
  more.dispose();
  assert.equal(follow.focused, 1, "does not steal the deliberate shadow focus");
  assert.equal(document.activeElement, document.body);
});

test("removing a Space-pressed button without focusout does not keep other members paused", async () => {
  const row = investigation();
  const more = row.install(onlyOpen);
  row.report(100, sizes);
  row.follow.focus();
  await settle();
  row.document.dispatch(row.follow, "keydown", { key: " " });
  row.follow.remove();
  row.offer(40);
  assert.deepEqual(row.inPanel(), ["runs", "alert"]);
  assert.equal(row.follow.parentNode, null);
  more.dispose();
});

test("disposal leaves focus alone when the focused control did not move", async () => {
  const row = investigation();
  const { open, trigger, document } = row;
  const more = row.install(onlyOpen);
  row.report(60, sizes);
  open.focus();
  await settle();
  more.dispose();
  assert.equal(document.activeElement, open);
  assert.deepEqual([open.focused, open.detached], [1, 0]);

  const again = row.install(onlyOpen);
  row.report(60, sizes);
  trigger.focus();
  await settle();
  again.dispose();
  // The trigger is the application's button again, and keeps its focus.
  assert.equal(document.activeElement, trigger);
});

test("a row can be disposed and installed again, from whatever state it was left in", async () => {
  const row = investigation();
  const first = row.install(onlyOpen);
  row.report(60, sizes);
  row.document.dispatch(row.follow, "pointerdown");
  first.dispose();
  // The unfinished press went with the installation that saw it.
  await settle();

  const second = row.install(openAndFollow);
  assert.equal(footprint(row).observed, 7);
  row.report(62, sizes);
  assert.deepEqual(row.inRow(), ["open", "follow"]);
  second.dispose();
  assert.deepEqual(footprint(row), nothing);
  assert.deepEqual(row.document.errors, []);
});

test("a row disposed during a delivery does not conclude in it", () => {
  const row = investigation();
  const { coordinator, observer, slot, outside } = row;
  const more = row.install(onlyOpen);
  row.report(86, sizes);
  const stop = coordinator.measure(outside as unknown as Element, () =>
    more.dispose(),
  );
  observer.deliver([slot, 40, 0], [outside, 1, 1]);
  assert.deepEqual(row.inRow(), ["open", "runs", "alert", "follow"]);
  assert.deepEqual(footprint(row), nothing);
  stop();
});

// ---- Ownership -------------------------------------------------------------------

test("two rows cannot share a part", () => {
  const row = investigation();
  const more = row.install(onlyOpen);
  assert.throws(
    () => row.install(onlyOpen),
    /row already belongs to a More row\. Dispose that one first/,
  );
  const other = row.row(row.named("a", "docs"));
  assert.throws(
    () =>
      installMore(
        { ...other.parts, members: [row.parts.members[0]!] },
        [false],
        row.coordinator,
      ),
    /child of the row or of its panel/,
  );
  // A member left in the first row's panel is still that row's.
  row.report(40, sizes);
  other.panel.append(row.follow);
  assert.throws(
    () =>
      installMore(
        {
          ...other.parts,
          members: [row.follow as unknown as HTMLElement],
        },
        [false],
        row.coordinator,
      ),
    /member already belongs to a More row/,
  );
  more.dispose();
  const after = installMore(
    { ...other.parts, members: [row.follow as unknown as HTMLElement] },
    [false],
    row.coordinator,
  );
  after.dispose();
});

test("a row the authored adapter arranges is refused, in either order of registration", () => {
  for (const authoredFirst of [true, false]) {
    const row = investigation();
    const { element, coordinator } = row;
    element.setAttribute("data-axm", "Shelf");
    for (const member of row.members) member.setAttribute("data-axm-atom", "");
    for (const part of [row.trigger, row.panel, row.slot, row.gapMeasure])
      part.setAttribute("data-axm-mechanical", "");
    const authored = () =>
      registerAuthoredComposition(
        element as unknown as HTMLElement,
        coordinator,
      );
    if (authoredFirst) {
      const composition = authored();
      assert.throws(
        () => row.install(onlyOpen),
        /row already belongs to another authored composition\. Refresh or dispose that one first/,
      );
      assert.deepEqual(footprint(row), nothing);
      composition.dispose();
      row.install(onlyOpen).dispose();
    } else {
      const more = row.install(onlyOpen);
      assert.throws(
        authored,
        /group already belongs to a More row\. Dispose that one first/,
      );
      assert.equal(element.hasAttribute("data-axm-level"), false);
      more.dispose();
      authored().dispose();
    }
  }
});

test("a member still held by an authored composition is refused until that composition releases it", () => {
  const row = investigation();
  const { follow, coordinator, document, named } = row;
  const shelf = named("div", "shelf");
  shelf.setAttribute("data-axm", "Shelf");
  const badge = named("button", "badge");
  badge.setAttribute("data-axm-atom", "");
  shelf.append(badge);
  document.body.append(shelf);
  const composition = registerAuthoredComposition(
    shelf as unknown as HTMLElement,
    coordinator,
  );

  // The application moves the atom into the row without a refresh.
  row.element.insertBefore(badge, row.trigger);
  const parts = {
    ...row.parts,
    members: [...row.parts.members, badge as unknown as HTMLElement],
  };
  const marked = [...onlyOpen, false];
  assert.throws(
    () => installMore(parts, marked, coordinator),
    /member already belongs to another authored composition/,
  );
  assert.deepEqual(footprint(row), nothing);
  composition.refresh();
  const more = installMore(parts, marked, coordinator);

  // And the other way: the composition cannot take a member back.
  shelf.append(follow);
  follow.setAttribute("data-axm-atom", "");
  assert.throws(
    () => composition.refresh(),
    /atom already belongs to a More row/,
  );
  more.dispose();
  composition.refresh();
  composition.dispose();
});

test("a row inside an authored atom is refused, in either order of registration", () => {
  for (const authoredFirst of [true, false]) {
    const row = investigation();
    const { element, coordinator, document, named } = row;
    // The adapter never looks inside an atom, so it cannot see the row.
    const card = named("div", "card"),
      atom = named("div", "atom"),
      wrapper = named("div", "wrapper");
    card.setAttribute("data-axm", "Stack");
    atom.setAttribute("data-axm-atom", "");
    card.append(atom);
    atom.append(wrapper);
    wrapper.append(element);
    document.body.append(card);
    const authored = () =>
      registerAuthoredComposition(card as unknown as HTMLElement, coordinator);
    if (authoredFirst) {
      const composition = authored();
      assert.throws(
        () => row.install(onlyOpen),
        /row is inside an atom that belongs to another authored composition/,
      );
      assert.deepEqual(footprint(row), nothing);
      composition.dispose();
      row.install(onlyOpen).dispose();
    } else {
      const more = row.install(onlyOpen);
      assert.throws(authored, /atom contains a More row\. Dispose that one/);
      assert.equal(card.hasAttribute("data-axm-level"), false);
      more.dispose();
      authored().dispose();
    }
  }
});

test("a More row inside a container atom succeeds in either order of registration", () => {
  for (const authoredFirst of [true, false]) {
    const row = investigation();
    const { element, coordinator, document, named } = row;
    const card = named("div", "card");
    const atom = named("div", "atom");
    card.setAttribute("data-axm", "Stack");
    atom.setAttribute("data-axm-atom", "container");
    card.append(atom);
    atom.append(element);
    document.body.append(card);
    const authored = () =>
      registerAuthoredComposition(card as unknown as HTMLElement, coordinator);
    const composition = authoredFirst ? authored() : undefined;
    const more = row.install(onlyOpen);
    const late = composition ?? authored();

    row.report(40, sizes);
    assert.deepEqual(row.inPanel(), ["runs", "alert", "follow"]);
    late.refresh();
    more.dispose();
    late.dispose();
  }
});

test("an authored group is not refused by name: a member may be a composition's outermost group", () => {
  for (const authoredFirst of [true, false]) {
    const context = page();
    const { named, coordinator } = context;
    const open = named("a", "open"),
      related = named("div", "related"),
      runs = named("a", "runs"),
      pair = named("div", "pair"),
      alert = named("a", "alert"),
      follow = named("button", "follow");
    related.setAttribute("data-axm", "Shelf");
    pair.setAttribute("data-axm", "Stack");
    for (const atom of [runs, alert, follow])
      atom.setAttribute("data-axm-atom", "");
    pair.append(alert, follow);
    related.append(runs, pair);
    const row = context.row(open, related);
    const authored = () =>
      registerAuthoredComposition(
        related as unknown as HTMLElement,
        coordinator,
      );
    const composition = authoredFirst ? authored() : undefined;
    const more = row.install([true, false]);
    const late = composition ?? authored();

    // The composition arranges inside the member, and More places it.
    assert.equal(related.getAttribute("data-axm-level"), "2");
    row.report(84, [28, 55]);
    assert.deepEqual(row.inPanel(), ["related"]);
    late.refresh();
    assert.deepEqual(ownChildren(related), [runs, pair]);
    more.dispose();
    assert.deepEqual(row.inRow(), ["open", "related"]);
    assert.equal(related.getAttribute("data-axm-level"), "2");
    late.dispose();
  }
});

// ---- Application code that runs during a decision ---------------------------------

test("a focus handler can mark the row while More goes away, and the newer decision stands", async () => {
  const row = investigation();
  const { alert, trigger, document } = row;
  const more = row.install(onlyOpen);
  row.report(60, sizes);
  trigger.focus();
  await settle();
  let marked = 0;
  alert.addEventListener("focusin", () => {
    marked++;
    more.mark(openAndFollow);
  });

  row.offer(100);
  assert.equal(marked, 1);
  assert.deepEqual(document.errors, []);
  assert.deepEqual(row.inRow(), ["open", "runs", "alert", "follow"]);
  assert.equal(document.activeElement, alert);
  // The marks were not lost: they decide the next width.
  row.outside.focus();
  await settle();
  row.offer(62);
  assert.deepEqual(row.inRow(), ["open", "follow"]);
  more.dispose();
});

test("a handler that narrows the answer while More goes away is not overwritten by the interrupted decision", async () => {
  const row = investigation();
  const { alert, follow, trigger, panel, document, observer } = row;
  const more = row.install(onlyOpen);
  row.report(60, sizes);
  trigger.focus();
  panel.showPopover();
  await settle();
  // The application's handler makes a label longer as focus arrives.
  alert.addEventListener("focusin", () => {
    observer.deliver([follow, 60, 20]);
  });

  row.offer(100);
  assert.deepEqual(document.errors, []);
  // Open, Other runs and focused Alert stay; Follow no longer fits.
  assert.deepEqual(row.inRow(), ["open", "runs", "alert"]);
  assert.deepEqual(row.inPanel(), ["follow"]);
  assert.equal(row.disclosing(), true, "More is in use again");
  assert.equal(panel.matches(":popover-open"), true, "and was not closed");
  more.dispose();
});

test("a reaction to a move can mark the row, and the interrupted write does not finish over the newer one", () => {
  const row = investigation();
  const { alert, follow, document } = row;
  const more = row.install(onlyOpen);
  row.report(86, sizes);
  // As a custom element's connected callback would, when Follow is moved.
  let reacted = 0;
  follow.connected = () => {
    if (reacted++ === 0) more.mark(openAndFollow);
  };

  // By the old marks Follow and Alert go behind More, Follow first. Its
  // reaction prefers it, and the newer decision returns it at once.
  row.offer(62);
  assert.deepEqual(document.errors, []);
  assert.deepEqual(row.inRow(), ["open", "follow"]);
  assert.deepEqual(row.inPanel(), ["runs", "alert"]);
  assert.equal(row.disclosing(), true);
  assert.deepEqual(moves(alert, follow), [1, 2]);
  more.dispose();
});

test("a member that takes focus while the decision is being written is not moved by it", async () => {
  const row = investigation();
  const { alert, follow, document } = row;
  const more = row.install(onlyOpen);
  row.report(86, sizes);
  // As a custom element's connected callback might, when Follow is moved.
  follow.connected = () => alert.focus();

  // The width sends Alert and Follow behind More, Follow first.
  row.offer(60);
  assert.equal(alert.detached, 0);
  assert.equal(document.activeElement, alert);
  // The focus change then decides again, with Alert retained in the row.
  await settle();
  assert.deepEqual(row.inRow(), ["open", "alert"]);
  assert.deepEqual(row.inPanel(), ["runs", "follow"]);
  assert.deepEqual([alert.detached, alert.focused], [0, 1]);
  assert.deepEqual(document.errors, []);
  more.dispose();
});

test("focus directed into a panel member during a return keeps that panel open", async () => {
  const row = investigation();
  const { alert, follow, trigger, panel, document } = row;
  const more = row.install(onlyOpen);
  row.report(60, sizes);
  trigger.focus();
  panel.showPopover();
  await settle();
  follow.connected = () => alert.focus();

  row.offer(100);
  assert.equal(document.activeElement, alert);
  assert.equal(alert.parentNode, panel);
  assert.equal(panel.matches(":popover-open"), true);
  assert.equal(row.disclosing(), true);
  await settle();
  assert.deepEqual(row.inPanel(), ["alert"]);
  assert.equal(panel.matches(":popover-open"), true);
  assert.deepEqual(document.errors, []);
  follow.connected = undefined;
  more.dispose();
});

test("a member removed by a reaction to an earlier move is not brought back", async () => {
  const row = investigation();
  const more = row.install(onlyOpen);
  row.report(60, sizes);
  row.follow.connected = () => row.alert.remove();
  row.offer(100);
  assert.equal(row.alert.parentNode, null);
  assert.equal(row.disclosing(), false);
  row.follow.connected = undefined;
  more.dispose();
  assert.equal(row.alert.parentNode, null);
});

test("a handler can dispose the row while More goes away", async () => {
  const row = investigation();
  const { alert, trigger, panel, document } = row;
  const more = row.install(onlyOpen);
  row.report(60, sizes);
  trigger.focus();
  panel.showPopover();
  await settle();
  alert.addEventListener("focusin", () => more.dispose());

  row.offer(100);
  assert.deepEqual(document.errors, []);
  assert.deepEqual(row.inRow(), ["open", "runs", "alert", "follow"]);
  assert.equal(panel.matches(":popover-open"), false);
  assert.deepEqual(footprint(row), nothing);
});

test("a handler can mark the row as its emptied panel closes", async () => {
  const row = investigation();
  const { trigger, panel, document, outside } = row;
  const more = row.install(onlyOpen);
  row.report(60, sizes);
  trigger.focus();
  panel.showPopover();
  outside.focus();
  await settle();
  let heard = 0;
  panel.addEventListener("beforetoggle", () => {
    heard++;
    more.mark(openAndFollow);
  });

  row.offer(100);
  assert.equal(heard, 1);
  assert.deepEqual(document.errors, []);
  assert.equal(panel.matches(":popover-open"), false);
  row.offer(62);
  assert.deepEqual(row.inRow(), ["open", "follow"]);
  more.dispose();
});

/** A flat authored Switcher of two actions, and the box its slot reports. */
function authoredSwitcher(context: ReturnType<typeof page>) {
  const { named, document, coordinator } = context;
  const group = named("div", "switcher");
  group.setAttribute("data-axm", "Switcher");
  const first = named("a", "first"),
    second = named("a", "second");
  for (const atom of [first, second]) {
    atom.setAttribute("data-axm-atom", "");
    group.append(atom);
  }
  document.body.append(group);
  const composition = registerAuthoredComposition(
    group as unknown as HTMLElement,
    coordinator,
  );
  const mechanical = (role: string) =>
    group.children.find(
      (child) => child.getAttribute("data-axm-mechanical") === role,
    )!;
  let slot = mechanical("slot");
  while (slot.children[0]) slot = slot.children[0];
  const ruler = mechanical("ruler").children[0]!;
  return { group, first, second, composition, slot, ruler };
}

test("a handler can refresh a composition whose Switcher already concluded in this delivery", async () => {
  const row = investigation();
  const { alert, trigger, document, observer } = row;
  const switcher = authoredSwitcher(row);
  const more = row.install(onlyOpen);
  row.report(60, sizes);
  observer.deliver(
    [switcher.slot, 100, 0],
    [switcher.ruler, 10, 1],
    [switcher.first, 60, 20],
    [switcher.second, 60, 20],
  );
  assert.equal(switcher.group.getAttribute(arrangementAttribute), "column");
  trigger.focus();
  await settle();
  // The application removes an action when Alert takes focus, and says so.
  let seen: string | null = null;
  alert.addEventListener("focusin", () => {
    switcher.second.remove();
    switcher.composition.refresh();
    seen = switcher.group.getAttribute(arrangementAttribute);
  });

  // One delivery: the Switcher concludes, and then the row.
  observer.deliver([switcher.slot, 110, 0], [row.slot, 100, 0]);
  assert.deepEqual(document.errors, []);
  assert.equal(seen, "row", "the refresh finished before it returned");
  assert.equal(document.activeElement, alert);
  assert.deepEqual(row.inRow(), ["open", "runs", "alert", "follow"]);
  more.dispose();
  switcher.composition.dispose();
});

test("work still due in the delivery is concluded after a handler ran during the row's decision", async () => {
  const row = investigation();
  const { alert, trigger, coordinator, observer, outside } = row;
  const more = row.install(onlyOpen);
  row.report(60, sizes);
  trigger.focus();
  await settle();
  alert.addEventListener("focusin", () => more.mark(openAndFollow));
  let later = 0;
  const decision = coordinator.decide(() => later++);
  const stop = coordinator.measure(outside as unknown as Element, () =>
    decision.invalidate(),
  );

  // The row concludes first, and the other decision is still due.
  observer.deliver([row.slot, 100, 0], [outside, 1, 1]);
  assert.equal(later, 1);
  assert.deepEqual(row.document.errors, []);
  decision.stop();
  stop();
  more.dispose();
});

test("a Switcher's arrangement reaction can mark a row that already concluded in this delivery", () => {
  const row = investigation();
  const { observer, document } = row;
  const switcher = authoredSwitcher(row);
  const more = row.install(onlyOpen);
  row.report(62, sizes);
  assert.deepEqual(row.inRow(), ["open", "runs"]);
  switcher.group.attributeChanged = (name) => {
    if (name === arrangementAttribute) more.mark(openAndFollow);
  };

  // The row's slot is reported first, so the row concludes first.
  observer.deliver(
    [row.slot, 62.5, 0],
    [switcher.slot, 200, 0],
    [switcher.ruler, 10, 1],
    [switcher.first, 60, 20],
    [switcher.second, 60, 20],
  );
  assert.equal(switcher.group.getAttribute(arrangementAttribute), "row");
  assert.deepEqual(row.inRow(), ["open", "follow"]);
  assert.deepEqual(document.errors, []);
  more.dispose();
  switcher.composition.dispose();
});

// ---- When the row is decided ---------------------------------------------------------

/** A press that leaves the row asked and unanswered until it is released. */
function heldPress(row: ReturnType<typeof investigation>, pointerId = 1) {
  row.document.dispatch(row.follow, "pointerdown", { pointerId });
  return () => row.document.dispatch(row.outside, "pointerup", { pointerId });
}
/** A signal whose listeners a test can count. */
function countedSignal() {
  const listeners = new Set<() => void>();
  const signal = {
    aborted: false,
    addEventListener: (_: string, listener: () => void) =>
      listeners.add(listener),
    removeEventListener: (_: string, listener: () => void) =>
      listeners.delete(listener),
  };
  return {
    signal: signal as unknown as AbortSignal,
    listeners,
    abort() {
      signal.aborted = true;
      for (const listener of [...listeners]) listener();
    },
  };
}

test("an unknown row is not decided; its first decision continues once, though it moves nothing", () => {
  const row = investigation();
  const { observer, members, open, runs, alert, follow } = row;
  const more = row.install(onlyOpen);
  let continued = 0;
  more.whenDecided(() => continued++);
  assert.equal(continued, 0, "nothing has reported");
  const reports = members.map((member, index) => [member, sizes[index]!, 20]);
  observer.deliver(...(reports as [FakeElement, number, number][]));
  assert.equal(continued, 0, "the row's own boxes have not reported");

  row.report(85, sizes);
  assert.equal(continued, 1);
  assert.deepEqual(moves(open, runs, alert, follow), [0, 0, 0, 0]);
  // Once: a later decision is not the one that was waited for.
  row.offer(60);
  assert.equal(continued, 1);
  more.dispose();
});

test("a decided row continues before whenDecided returns, with nothing decided in between", () => {
  const row = investigation();
  const { open, runs, alert, follow } = row;
  const more = row.install(onlyOpen);
  row.report(60, sizes);
  const before = moves(open, runs, alert, follow);
  let continued = 0;
  more.whenDecided(() => continued++);
  assert.equal(continued, 1);
  // A mark that changes no member's surface is answered all the same.
  more.mark([true, true, false, false]);
  more.whenDecided(() => continued++);
  assert.equal(continued, 2);
  assert.deepEqual(moves(open, runs, alert, follow), before);
  more.dispose();
});

test("a press holds the answer: nothing continues until it completes, and then once", async () => {
  const row = investigation();
  const { follow, document } = row;
  const more = row.install(onlyOpen);
  row.report(62, sizes);
  const release = heldPress(row);
  more.mark(openAndFollow);
  const seen: (string | null)[][] = [];
  more.whenDecided(() => seen.push(row.inRow()));
  assert.deepEqual(seen, [], "the row is paused");
  release();
  assert.deepEqual(seen, [], "the browser's own click is still to come");
  await settle();
  assert.deepEqual(seen, [["open", "follow"]]);
  row.offer(85);
  assert.equal(seen.length, 1);

  // Space held on a button is the same pause.
  follow.focus();
  await settle();
  document.dispatch(follow, "keydown", { key: " " });
  more.mark(onlyOpen);
  let continued = 0;
  more.whenDecided(() => continued++);
  document.dispatch(follow, "keyup", { key: " " });
  assert.equal(continued, 0);
  await settle();
  assert.equal(continued, 1);
  more.dispose();
});

test("a press that begins on a decided row pauses it, though nothing has been asked since", async () => {
  const row = investigation();
  const more = row.install(onlyOpen);
  row.report(62, sizes);
  const release = heldPress(row);
  let continued = 0;
  // No mark and no report: only the press stands between the row and an
  // answer, and a continuation must not run inside the browser's activation.
  more.whenDecided(() => continued++);
  assert.equal(continued, 0);
  release();
  assert.equal(continued, 0);
  await settle();
  assert.equal(continued, 1);
  more.dispose();
});

test("a press that completes with nothing to move still continues", async () => {
  const row = investigation();
  const { open, runs, alert, follow } = row;
  const more = row.install(onlyOpen);
  row.report(85, sizes);
  const release = heldPress(row);
  // Every member fits whichever is preferred.
  more.mark(openAndFollow);
  let continued = 0;
  more.whenDecided(() => continued++);
  release();
  await settle();
  assert.equal(continued, 1);
  assert.deepEqual(moves(open, runs, alert, follow), [0, 0, 0, 0]);
  more.dispose();
});

test("focus that has moved is not answered until the decision that follows it", async () => {
  const row = investigation();
  const { follow } = row;
  const more = row.install(onlyOpen);
  row.report(86, sizes);
  follow.focus();
  let continued = 0;
  more.whenDecided(() => continued++);
  assert.equal(continued, 0, "the row has not read the new focus");
  await settle();
  assert.equal(continued, 1);
  more.dispose();
});

test("continuations run oldest first, and one that marks the row leaves the next to the newer decision", async () => {
  const row = investigation();
  const { document } = row;
  const more = row.install(onlyOpen);
  row.report(62, sizes);
  const release = heldPress(row);
  more.mark(onlyOpen);
  const seen: [string, (string | null)[]][] = [];
  more.whenDecided(() => {
    seen.push(["first", row.inRow()]);
    more.mark(openAndFollow);
  });
  more.whenDecided(() => seen.push(["second", row.inRow()]));
  release();
  await settle();
  assert.deepEqual(seen, [
    ["first", ["open", "runs"]],
    ["second", ["open", "follow"]],
  ]);
  assert.deepEqual(document.errors, []);
  more.dispose();
});

test("a continuation that moves focus leaves the next waiting for the decision that reads it", async () => {
  const row = investigation();
  const { open, document } = row;
  const more = row.install(onlyOpen);
  const seen: (string | null)[] = [];
  more.whenDecided(() => open.focus());
  more.whenDecided(() =>
    seen.push(document.activeElement?.getAttribute("data-name") ?? null),
  );
  row.report(60, sizes);
  assert.deepEqual(seen, [], "the decision that was written did not read it");
  await settle();
  assert.deepEqual(seen, ["open"]);
  more.dispose();
});

test("an interrupted decision continues nothing: the newer one does, once", async () => {
  const row = investigation();
  const { follow, document } = row;
  const more = row.install(onlyOpen);
  row.report(86, sizes);
  let reacted = 0;
  follow.connected = () => {
    if (reacted++ === 0) more.mark(openAndFollow);
  };
  const release = heldPress(row);
  row.offer(62);
  const seen: (string | null)[][] = [];
  more.whenDecided(() => seen.push(row.inRow()));
  release();
  await settle();
  assert.deepEqual(seen, [["open", "follow"]]);
  assert.deepEqual(document.errors, []);
  follow.connected = undefined;
  more.dispose();
});

test("marks that arrive during a write and are then paused keep that write from continuing", async () => {
  const row = investigation();
  const { open, follow, outside, document } = row;
  const more = row.install(onlyOpen);
  row.report(86, sizes);
  let reacted = 0;
  follow.connected = () => {
    if (reacted++ !== 0) return;
    document.dispatch(open, "pointerdown", { pointerId: 2 });
    more.mark(openAndFollow);
  };
  const release = heldPress(row);
  row.offer(62);
  const seen: (string | null)[][] = [];
  more.whenDecided(() => seen.push(row.inRow()));
  release();
  await settle();
  // The write finished by the marks it began with. They are not the row's
  // marks any more, so it is not an answer.
  assert.deepEqual(row.inRow(), ["open", "runs"]);
  assert.deepEqual(seen, []);
  document.dispatch(outside, "pointerup", { pointerId: 2 });
  await settle();
  assert.deepEqual(seen, [["open", "follow"]]);
  follow.connected = undefined;
  more.dispose();
});

test("a decision that a reaction kept from being written in full is not an answer", async () => {
  const row = investigation();
  const { alert, follow, observer } = row;
  const more = row.install(onlyOpen);
  row.report(60, sizes);
  follow.connected = () => alert.remove();
  const release = heldPress(row);
  row.offer(100);
  let continued = 0;
  more.whenDecided(() => continued++);
  release();
  await settle();
  assert.equal(alert.parentNode, null);
  assert.equal(continued, 0, "Alert is not where that decision put it");
  // The browser reports the removed box, and the row decides without it.
  observer.deliver([alert, 0, 0]);
  assert.equal(continued, 1);
  follow.connected = undefined;
  more.dispose();
});

test("a continuation can mark the row and refresh a composition that concluded in the same delivery", () => {
  const row = investigation();
  const { observer, document } = row;
  const switcher = authoredSwitcher(row);
  const more = row.install(onlyOpen);
  observer.deliver(
    [switcher.slot, 100, 0],
    [switcher.ruler, 10, 1],
    [switcher.first, 60, 20],
    [switcher.second, 60, 20],
  );
  let seen: string | null = null;
  more.whenDecided(() => {
    more.mark(openAndFollow);
    switcher.second.remove();
    switcher.composition.refresh();
    seen = switcher.group.getAttribute(arrangementAttribute);
  });

  // One delivery: the Switcher concludes, and then the row for the first time.
  observer.deliver(
    [switcher.slot, 110, 0],
    [row.slot, 62, 0],
    [row.gapMeasure, 2, 1],
    [row.trigger, 8, 20],
    ...row.members.map((member, index) => [member, sizes[index]!, 20] as const),
  );
  assert.equal(seen, "row", "the refresh finished before it returned");
  assert.deepEqual(row.inRow(), ["open", "follow"]);
  assert.deepEqual(document.errors, []);
  more.dispose();
  switcher.composition.dispose();
});

test("a wait that is aborted, or whose row is disposed, is never continued and keeps nothing", () => {
  const row = investigation();
  const more = row.install(onlyOpen);
  let continued = 0;
  const aborted = countedSignal(),
    answered = countedSignal(),
    disposed = countedSignal();
  more.whenDecided(() => continued++, aborted.signal);
  more.whenDecided(() => continued++, answered.signal);
  assert.deepEqual([aborted.listeners.size, answered.listeners.size], [1, 1]);
  aborted.abort();
  assert.equal(aborted.listeners.size, 0);
  row.report(60, sizes);
  assert.equal(continued, 1, "only the wait that was not aborted");
  assert.equal(answered.listeners.size, 0, "a continued wait keeps nothing");
  // A signal that has already aborted asks for nothing, even of a decided row.
  more.whenDecided(() => continued++, aborted.signal);
  assert.deepEqual([continued, aborted.listeners.size], [1, 0]);

  const release = heldPress(row);
  more.mark(openAndFollow);
  more.whenDecided(() => continued++, disposed.signal);
  more.dispose();
  release();
  assert.deepEqual([continued, disposed.listeners.size], [1, 0]);
  more.whenDecided(() => continued++);
  assert.equal(continued, 1, "a disposed row is never decided");
  assert.deepEqual(footprint(row), nothing);
});

test("a continuation can dispose the row, and nothing after it is continued", async () => {
  const row = investigation();
  const { document } = row;
  const more = row.install(onlyOpen);
  let later = 0;
  more.whenDecided(() => more.dispose());
  more.whenDecided(() => later++);
  row.report(60, sizes);
  await settle();
  assert.equal(later, 0);
  assert.deepEqual(row.inRow(), ["open", "runs", "alert", "follow"]);
  assert.deepEqual(document.errors, []);
  assert.deepEqual(footprint(row), nothing);
});

test("a decided row asked from inside a delivery it has concluded in continues at the publication boundary", () => {
  const row = investigation();
  const { coordinator, observer, outside, document } = row;
  const more = row.install(onlyOpen);
  row.report(60, sizes);
  // Another decision, later in the same delivery, asks the row and marks it.
  let continued = 0;
  const later = coordinator.decide(() =>
    more.whenDecided(() => {
      continued++;
      more.mark(openAndFollow);
    }),
  );
  const stop = coordinator.measure(outside as unknown as Element, () =>
    later.invalidate(),
  );

  // The row concludes first. Without the boundary the mark would meet the
  // already-concluded guard.
  observer.deliver([row.slot, 62, 0], [outside, 1, 1]);
  assert.equal(continued, 1);
  assert.deepEqual(row.inRow(), ["open", "follow"]);
  assert.deepEqual(document.errors, []);
  stop();
  later.stop();
  more.dispose();
});

test("a continuation that throws is the caller's error, is not repeated, and leaves the row deciding", () => {
  const row = investigation();
  const more = row.install(onlyOpen);
  const failure = new Error("the application's own");
  let thrown = 0,
    behind = 0;
  const fail = () => {
    thrown++;
    throw failure;
  };
  // Asked of an unknown row, it leaves through the delivery that decides.
  more.whenDecided(fail);
  more.whenDecided(() => behind++);
  assert.throws(() => row.report(62, sizes), failure);
  assert.deepEqual([thrown, behind], [1, 0]);
  // The decision itself was written, and the row goes on deciding. What
  // waited behind the error is continued then, and the error is not.
  assert.deepEqual(row.inRow(), ["open", "runs"]);
  row.offer(85);
  assert.deepEqual(row.inRow(), ["open", "runs", "alert", "follow"]);
  assert.deepEqual([thrown, behind], [1, 1]);

  // Asked of a decided row, it leaves through the call that asked.
  assert.throws(() => more.whenDecided(fail), failure);
  assert.equal(thrown, 2);
  more.mark(openAndFollow);
  assert.equal(thrown, 2);
  more.dispose();
  assert.deepEqual(footprint(row), nothing);
});

test("a group waiting on a repaired rendered signal is not decided until the attached report arrives", () => {
  const context = page();
  const open = context.named("a", "open"),
    tools = context.named("div", "tools"),
    save = context.named("button", "save"),
    alert = context.named("a", "alert");
  tools.append(save);
  const row = context.row(open, tools, alert);
  const more = row.install([true, false, false]);
  row.report(62, [28, 13, 17]);
  const { holder, box } = signalOf(tools)!;

  // Emptying the group removes its signal; the detached zero report leaves the
  // row waiting for a fresh attached report before deciding again.
  for (const child of [...tools.children]) child.remove();
  context.observer.deliver([tools, 0, 0], [box, 0, 0]);
  assert.equal(holder.parentNode, tools);

  let continued = 0;
  more.whenDecided(() => continued++);
  assert.equal(
    continued,
    0,
    "waiting for the repaired signal's attached report",
  );
  more.mark([true, false, true]);
  assert.equal(continued, 0, "marks cannot answer while the signal is pending");

  context.observer.deliver([box, 0, 1]);
  assert.equal(continued, 1);
  more.dispose();
  assert.equal(holder.parentNode, null);
});

test("trailing attribute and popover-close reactions supersede a write, and a wait can abort another", async () => {
  // Trailing attribute write: removing disclosingAttribute re-enters with a
  // narrower width that keeps disclosure open, so the interrupted write must
  // stop before hidePopover() and must not clobber answered.
  const attrRow = investigation();
  const moreAttr = attrRow.install(onlyOpen);
  attrRow.report(60, sizes);
  attrRow.trigger.focus();
  attrRow.panel.showPopover();
  attrRow.outside.focus();
  await settle();
  let attrReacted = 0;
  attrRow.element.attributeChanged = (name) => {
    if (name === disclosingAttribute && attrReacted === 0) {
      attrReacted++;
      attrRow.offer(62);
    }
  };
  const releaseAttr = heldPress(attrRow);
  attrRow.offer(100);
  const attrSeen: (string | null)[][] = [];
  moreAttr.whenDecided(() => attrSeen.push(attrRow.inRow()));
  releaseAttr();
  await settle();
  assert.equal(attrReacted, 1);
  assert.deepEqual(attrSeen, [["open", "runs"]]);
  assert.equal(
    attrRow.panel.matches(":popover-open"),
    true,
    "the interrupted write stopped before hidePopover()",
  );
  let attrNow = 0;
  moreAttr.whenDecided(() => attrNow++);
  assert.equal(attrNow, 1, "outer conclude() did not clobber answered");
  assert.deepEqual(attrRow.document.errors, []);
  attrRow.element.attributeChanged = undefined;
  moreAttr.dispose();

  // Trailing popover close: beforetoggle on hidePopover() re-enters with mark().
  // Run synchronously (no settle yet) so any clobbered answered is caught
  // before hidePopover()'s toggle microtask runs another decision.
  const popRow = investigation();
  const morePop = popRow.install(onlyOpen);
  popRow.report(60, sizes);
  popRow.trigger.focus();
  popRow.panel.showPopover();
  popRow.outside.focus();
  await settle();
  let popReacted = 0;
  const popSeen: (string | null)[][] = [];
  popRow.panel.addEventListener("beforetoggle", () => {
    if (popReacted === 0) {
      popReacted++;
      morePop.whenDecided(() => popSeen.push(popRow.inRow()));
      morePop.mark(openAndFollow);
    }
  });
  popRow.offer(100);
  assert.equal(popReacted, 1);
  assert.deepEqual(popSeen, [["open", "runs", "alert", "follow"]]);
  assert.equal(popRow.panel.matches(":popover-open"), false);
  let popNow = 0;
  morePop.whenDecided(() => popNow++);
  assert.equal(popNow, 1, "outer conclude() did not clobber answered");
  assert.deepEqual(popRow.document.errors, []);
  popRow.offer(62);
  assert.deepEqual(popRow.inRow(), ["open", "follow"]);
  morePop.dispose();

  // Cross-wait abort inside proceed(): an earlier wait cancels a later one.
  const abortRow = investigation();
  const moreAbort = abortRow.install(onlyOpen);
  const second = countedSignal();
  let firstCalled = 0,
    secondCalled = 0;
  moreAbort.whenDecided(() => {
    firstCalled++;
    second.abort();
  });
  moreAbort.whenDecided(() => secondCalled++, second.signal);
  abortRow.report(60, sizes);
  assert.deepEqual(
    [firstCalled, secondCalled, second.listeners.size],
    [1, 0, 0],
  );
  moreAbort.dispose();
});

test("when disappearing More hands focus to a returning control, whenDecided waits for the focus confirmation pass", async () => {
  const row = investigation();
  const { trigger, alert, document } = row;
  const more = row.install(onlyOpen);
  row.report(60, sizes);

  // Settle focus on More first so zero setup microtasks remain queued.
  trigger.focus();
  await settle();

  // Queue the wait as Alert returns to the row, right before
  // continueFromTrigger() hands focus from More to Alert inside write().
  const seen: (string | null)[] = [];
  alert.connected = () => {
    alert.connected = undefined;
    more.whenDecided(() =>
      seen.push(document.activeElement?.getAttribute("data-name") ?? null),
    );
  };

  // Widening to 100 returns Alert and Follow and hands focus from More to Alert
  // inside write(). Because focus moved during that write, answered.focus still
  // names More until continueFromTrigger()'s own focus microtask confirms it.
  row.offer(100);
  assert.equal(document.activeElement, alert);
  assert.deepEqual(seen, [], "deferred until focus confirmation runs");

  await settle();
  assert.deepEqual(seen, ["alert"]);
  assert.deepEqual(document.errors, []);
  more.dispose();
});

test("closed popover panel manages inert across install, open, close, and dispose without clearing focus during beforetoggle", async () => {
  const {
    document,
    observer,
    coordinator,
    named,
    row: makeRow,
    outside,
  } = page();
  const a = named("a", "a");
  const b = named("a", "b");
  const r = makeRow(a, b);

  // Missing panel is rejected.
  assert.throws(
    () =>
      installMore(
        {
          row: r.element,
          trigger: r.trigger,
          slot: r.slot,
          gapMeasure: r.gapMeasure,
          members: [a, b],
        } as unknown as RowParts,
        [false, false],
        coordinator,
      ),
    /requires a panel/,
  );

  // Closed panel receives inert while installed; opening removes inert
  // synchronously in beforetoggle; closing keeps inert OFF during beforetoggle
  // (so native focusPreviousElement can inspect focus inside the popover) and
  // restores inert on the queued toggle event.
  const more = installMore(r.parts, [true, false], coordinator);
  assert.equal(r.panel.hasAttribute("inert"), true);

  observer.deliver(
    [r.slot, 30, 0],
    [r.gapMeasure, 2, 1],
    [r.trigger, 8, 20],
    [a, 14, 20],
    [b, 20, 20],
  );
  assert.equal(b.parentNode, r.panel);

  // Parked member inside closed panel declines focus because panel is inert.
  outside.focus();
  b.focus();
  assert.equal(document.activeElement, outside);

  // Opening removes inert synchronously before showPopover completes.
  let inertDuringOpenBeforeToggle: boolean | undefined;
  let inertDuringCloseBeforeToggle: boolean | undefined;
  r.panel.addEventListener("beforetoggle", (e) => {
    if (e.newState === "open") {
      inertDuringOpenBeforeToggle = r.panel.hasAttribute("inert");
    } else if (e.newState === "closed") {
      inertDuringCloseBeforeToggle = r.panel.hasAttribute("inert");
    }
  });
  r.panel.showPopover();
  assert.equal(inertDuringOpenBeforeToggle, false);
  assert.equal(r.panel.hasAttribute("inert"), false);
  b.focus();
  assert.equal(document.activeElement, b);

  // Closing leaves inert false during beforetoggle, then sets inert in toggle.
  r.panel.hidePopover();
  assert.equal(inertDuringCloseBeforeToggle, false);
  assert.equal(r.panel.hasAttribute("inert"), false);
  await settle();
  assert.equal(r.panel.hasAttribute("inert"), true);

  // Disposing restores absence of authored inert.
  more.dispose();
  assert.equal(r.panel.hasAttribute("inert"), false);

  // Pre-authored inert is preserved on disposal.
  r.panel.setAttribute("inert", "");
  const more2 = installMore(r.parts, [true, false], coordinator);
  assert.equal(r.panel.hasAttribute("inert"), true);
  more2.dispose();
  assert.equal(r.panel.hasAttribute("inert"), true);
  assert.deepEqual(document.errors, []);
});

test("place() feature-detects ParentNode.moveBefore() and list containers get <li> mechanical boxes", () => {
  const { document, observer, coordinator, named } = page();
  const row = named("ul", "list-row");
  const groupA = named("ul", "group-a");
  const itemA = named("li", "item-a");
  groupA.append(itemA);
  const b = named("li", "item-b");
  const trigger = named("button", "trigger");
  const panel = named("div", "panel");
  panel.setAttribute("popover", "auto");
  row.append(groupA, b, trigger, panel);
  document.body.append(row);

  let moveBeforeCalls = 0;
  const attachMoveBefore = (el: typeof row) => {
    (
      el as unknown as {
        moveBefore?: (node: typeof row, child: typeof row | null) => void;
      }
    ).moveBefore = function (node, child) {
      moveBeforeCalls++;
      el.insertBefore(node, child);
    };
  };
  attachMoveBefore(row);
  attachMoveBefore(panel);

  const more = installMore(
    { row, trigger, panel, members: [groupA, b] } as unknown as RowParts,
    [true, false],
    coordinator,
  );

  // Auto-created slot and gap inside <ul> use <li>, not <div>.
  const autoSlot = row.children.find(
    (c) => c.getAttribute(partAttribute) === "slot",
  )!;
  const autoGap = row.children.find(
    (c) => c.getAttribute(partAttribute) === "gap",
  )!;
  assert.equal(autoSlot.localName, "li");
  assert.equal(autoGap.localName, "li");

  // Rendered signal inside <ul> group member uses <li>, not <div>.
  const groupSignal = groupA.children.find(
    (c) => c.getAttribute(mechanical) === "rendered",
  )!;
  assert.equal(groupSignal.localName, "li");

  const signalBox = groupSignal.children[0]!;
  observer.deliver(
    [autoSlot, 30, 0],
    [autoGap, 2, 1],
    [trigger, 8, 20],
    [groupA, 14, 20],
    [signalBox, 1, 1],
    [b, 20, 20],
  );
  assert.equal(b.parentNode, panel);
  assert.ok(
    moveBeforeCalls >= 1,
    `expected place() to call moveBefore() when supported, got ${moveBeforeCalls}`,
  );

  more.dispose();
  assert.deepEqual(document.errors, []);
});

test("omitting slot and gapMeasure auto-creates inert measurement boxes and removes only created boxes on disposal", async () => {
  const { document, observer, coordinator, named } = page();
  const a = named("a", "a");
  const b = named("a", "b");
  const row = named("nav", "row");
  const trigger = named("button", "trigger");
  const panel = named("div", "panel");
  panel.setAttribute("popover", "auto");
  row.append(a, b, trigger, panel);
  document.body.append(row);

  const more = installMore(
    { row, trigger, panel, members: [a, b] } as unknown as RowParts,
    [true, false],
    coordinator,
  );
  const autoSlot = row.children.find(
    (child) => child.getAttribute(partAttribute) === "slot",
  )!;
  const autoGap = row.children.find(
    (child) => child.getAttribute(partAttribute) === "gap",
  )!;
  assert.ok(autoSlot, "auto-created slot should be appended to row");
  assert.ok(autoGap, "auto-created gap should be appended to row");
  assert.equal(autoSlot.getAttribute(mechanical), "slot");
  assert.equal(autoSlot.getAttribute("aria-hidden"), "true");
  assert.equal(autoSlot.hasAttribute("inert"), true);
  assert.equal(autoGap.getAttribute(mechanical), "gap");
  assert.equal(autoGap.getAttribute("aria-hidden"), "true");
  assert.equal(autoGap.hasAttribute("inert"), true);
  assert.equal(autoGap.children.length, 2);

  observer.deliver(
    [autoSlot, 20, 0],
    [autoGap, 2, 1],
    [trigger, 8, 20],
    [a, 10, 20],
    [b, 12, 20],
  );
  assert.equal(a.parentNode === row, true);
  assert.equal(b.parentNode === panel, true);
  assert.equal(row.hasAttribute(disclosingAttribute), true);

  observer.deliver([autoSlot, 30, 0]);
  assert.equal(a.parentNode, row);
  assert.equal(b.parentNode, row);
  assert.equal(row.hasAttribute(disclosingAttribute), false);

  more.dispose();
  assert.deepEqual(row.children, [a, b, trigger, panel]);
  assert.equal(observer.targets.size, 0);
  assert.deepEqual(document.errors, []);

  // Partial omission: app-supplied slot remains in DOM; omitted gapMeasure is removed.
  const appSlot = named("span", "app-slot");
  row.append(appSlot);
  const partial = installMore(
    {
      row,
      trigger,
      panel,
      members: [a, b],
      slot: appSlot,
    } as unknown as RowParts,
    [false, false],
    coordinator,
  );
  const partialGap = row.children.find(
    (child) => child.getAttribute(partAttribute) === "gap",
  )!;
  assert.equal(appSlot.getAttribute(partAttribute), "slot");
  assert.equal(partialGap.getAttribute(mechanical), "gap");
  partial.dispose();
  assert.deepEqual(row.children, [a, b, trigger, panel, appSlot]);
  assert.equal(appSlot.hasAttribute(partAttribute), false);
  assert.equal(observer.targets.size, 0);
});

test("invalid install with omitted slot and gapMeasure leaves row untouched", () => {
  const { document, coordinator, named } = page();
  const a = named("a", "a");
  const row = named("nav", "row");
  const trigger = named("button", "trigger");
  const panel = named("div", "panel");
  panel.setAttribute("popover", "auto");
  row.append(a, trigger, panel);
  document.body.append(row);

  assert.throws(
    () =>
      installMore(
        { row, trigger, panel, members: [a] } as unknown as RowParts,
        [],
        coordinator,
      ),
    /one mark for each member/,
  );
  assert.deepEqual(row.children, [a, trigger, panel]);
});

test("Switcher > Switcher > container > More pads More slot deeper than inner Switcher slot in both orders and for app-supplied slots", () => {
  const domDepth = (el: FakeElement | null): number => {
    let depth = 0;
    for (let each = el?.parentElement ?? null; each; each = each.parentElement)
      depth++;
    return depth;
  };

  for (const outerFirst of [true, false]) {
    for (const supplySlot of [false, true]) {
      const { document, observer, coordinator, named } = page();
      const outer = document.createElement("div");
      outer.setAttribute("data-axm", "Switcher");
      const inner = document.createElement("div");
      inner.setAttribute("data-axm", "Switcher");
      const container = document.createElement("div");
      container.setAttribute("data-axm-atom", "container");
      // Deep Stack chain pushes `lastDeepest` past `moreSlotHolder`'s depth so `neededBelow > 1`.
      let deepBranch: FakeElement = named("a", "sibling");
      deepBranch.setAttribute("data-axm-atom", "");
      for (let i = 0; i < 4; i++) {
        const stack = document.createElement("div");
        stack.setAttribute("data-axm", "Stack");
        stack.append(deepBranch);
        deepBranch = stack;
      }

      const row = named("nav", "row");
      const a = named("a", "a");
      const b = named("a", "b");
      const trigger = named("button", "trigger");
      const panel = document.createElement("div");
      panel.setAttribute("popover", "auto");
      const appSlot = supplySlot ? named("span", "app-slot") : undefined;
      row.append(a, b, trigger, panel, ...(appSlot ? [appSlot] : []));
      container.append(row);
      inner.append(container);
      outer.append(inner, deepBranch);
      document.body.append(outer);

      const parts = (appSlot
        ? { row, trigger, panel, members: [a, b], slot: appSlot }
        : { row, trigger, panel, members: [a, b] }) as unknown as RowParts;

      let comp: ReturnType<typeof registerAuthoredComposition> | undefined;
      let more: ReturnType<typeof installMore> | undefined;
      if (outerFirst) {
        comp = registerAuthoredComposition(
          outer as unknown as HTMLElement,
          coordinator,
        );
        more = installMore(parts, [true, false], coordinator);
      } else {
        more = installMore(parts, [true, false], coordinator);
        comp = registerAuthoredComposition(
          outer as unknown as HTMLElement,
          coordinator,
        );
      }

      const innerSlotHolder = inner.children.find(
        (c) => c.getAttribute(mechanical) === "slot",
      )!;
      const innerSlotTarget =
        innerSlotHolder.querySelectorAll("*").at(-1) ?? innerSlotHolder;
      const moreSlotHolder =
        appSlot ??
        row.children.find((c) => c.getAttribute(partAttribute) === "slot")!;
      const currentMoreTarget = () =>
        [...observer.targets].find(
          (t) => t === moreSlotHolder || moreSlotHolder.contains(t),
        )!;

      assert.equal(
        moreSlotHolder.children.length,
        1,
        `expected More slot wrapper padding [outerFirst=${outerFirst}, supplySlot=${supplySlot}]`,
      );
      assert.ok(
        domDepth(currentMoreTarget()) > domDepth(innerSlotTarget),
        `expected More slot (${domDepth(currentMoreTarget())}) deeper than inner Switcher slot (${domDepth(innerSlotTarget)}) [outerFirst=${outerFirst}, supplySlot=${supplySlot}]`,
      );

      // refresh() preserves ordering.
      comp.refresh();
      assert.equal(moreSlotHolder.children.length, 1);
      assert.ok(domDepth(currentMoreTarget()) > domDepth(innerSlotTarget));

      // Disposing enclosing composition unpads More slot back to the holder itself.
      comp.dispose();
      assert.equal(moreSlotHolder.children.length, 0);
      assert.equal(currentMoreTarget(), moreSlotHolder);

      more.dispose();
      assert.equal(observer.targets.size, 0);
      assert.deepEqual(
        row.children,
        appSlot ? [a, b, trigger, panel, appSlot] : [a, b, trigger, panel],
      );
      if (appSlot) assert.equal(appSlot.hasAttribute(partAttribute), false);
      assert.deepEqual(document.errors, []);
    }
  }
});

test("open-panel stretch/wrap reports do not overwrite cached row widths, and closing re-syncs", async () => {
  const {
    install,
    report,
    offer,
    observer,
    panel,
    alert,
    follow,
    inRow,
    inPanel,
  } = investigation();
  const more = install(openAndFollow);
  report(60, sizes);
  assert.deepEqual(inRow(), ["open", "runs"]);
  assert.deepEqual(inPanel(), ["alert", "follow"]);

  // Open panel: stretching/wrapping reports for alert/follow must not alter
  // cached row widths (e.g., shrinking follow from 22 -> 10 while open must not
  // falsely admit follow into the 60ch row).
  panel.showPopover();
  observer.deliver([alert, 40, 20], [follow, 10, 44]);
  assert.deepEqual(inRow(), ["open", "runs"]);
  assert.deepEqual(inPanel(), ["alert", "follow"]);

  // Hiding and re-showing a member while the panel stays open must not seed
  // its row requirement from the stretched open-panel width (40ch): when the
  // slot widens to 62ch, Follow still uses its cached 22ch row width and is
  // admitted back into the row.
  observer.deliver([follow, 0, 0]);
  observer.deliver([follow, 40, 20]);
  offer(62);
  assert.deepEqual(inRow(), ["open", "follow"]);
  assert.deepEqual(inPanel(), ["runs", "alert"]);
  offer(60);
  assert.deepEqual(inRow(), ["open", "runs"]);
  assert.deepEqual(inPanel(), ["alert", "follow"]);

  // Closing the panel re-observes closed-panel members on toggle so a label
  // change reflected back in max-content layout updates row admission
  // (preferred follow at 10ch now fits beside open + More in 60ch, replacing runs).
  panel.hidePopover();
  await settle();
  observer.deliver([follow, 10, 20]);
  assert.deepEqual(inRow(), ["open", "follow"]);
  assert.deepEqual(inPanel(), ["runs", "alert"]);
  more.dispose();
});

test("opening beforetoggle flushes a completed trigger press so blurred members move before paint", async () => {
  const { document, install, report, trigger, panel, open, inRow, inPanel } =
    investigation();
  const more = install(onlyOpen);
  // 20ch cannot fit Open (28ch) + More (8ch), so Open overflows unless focused.
  report(20, sizes);
  assert.deepEqual(inRow(), []);
  assert.deepEqual(inPanel(), ["open", "runs", "alert", "follow"]);

  // Widen so Open returns, focus Open, then narrow back to 20ch so Open stays
  // retained in the row beside More.
  report(85, sizes);
  open.focus();
  await settle();
  report(20, sizes);
  assert.deepEqual(inRow(), ["open"]);

  // Press More: pointerdown blurs Open -> focuses trigger while pausing row.
  document.dispatch(trigger, "pointerdown");
  trigger.focus();
  await settle();
  assert.deepEqual(inRow(), ["open"], "held press pauses admission");

  // pointerup completes the press (normally waiting 1 task in afterGesture),
  // then native popovertarget calls showPopover() -> beforetoggle flushes
  // admission synchronously BEFORE :popover-open paints.
  document.dispatch(trigger, "pointerup");
  let rowDuringBeforeToggle: (string | null)[] | undefined;
  panel.addEventListener("beforetoggle", () => {
    rowDuringBeforeToggle = inRow();
  });
  panel.showPopover();
  assert.deepEqual(rowDuringBeforeToggle, []);
  assert.deepEqual(inRow(), []);
  assert.deepEqual(inPanel(), ["open", "runs", "alert", "follow"]);
  more.dispose();
});
