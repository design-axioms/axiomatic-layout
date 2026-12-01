// More's selection as a pure function, with no browser. Sizes are in ch, as
// the investigation's actions measured in the accepted specimens.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  admit,
  rowNeeds,
  type Requirements,
  type Retained,
} from "../packages/layout/internal/more-admission.ts";

// Open, Other runs, Alert, Follow.
const sizes = (follow = 22): Requirements => ({
  members: [28, 12, 17, follow],
  gap: 2,
  trigger: 8,
});
// Open, Other runs, and Alert with Follow as one Shelf group.
const grouped = (follow = 22): Requirements => ({
  members: [28, 12, 17 + 2 + follow],
  gap: 2,
  trigger: 8,
});
const onlyOpen = [true, false, false, false];
const openAndFollow = [true, false, false, true];
const focusOn = (member: number, on: "row" | "panel"): Retained => ({
  member,
  on,
});
/** The members in the row, for a list of those behind More. */
const row = (behind: readonly number[], count = 4) =>
  Array.from({ length: count }, (_, member) => member).filter(
    (member) => !behind.includes(member),
  );

test("every member is shown, and More takes no room, exactly while all of them fit", () => {
  assert.equal(rowNeeds([0, 1, 2, 3], false, sizes()), 85);
  assert.deepEqual(admit(85, sizes(), onlyOpen), []);
  assert.deepEqual(admit(200, sizes(), onlyOpen), []);
  // One layout unit of disagreement between two boxes is noise.
  assert.deepEqual(admit(85 - 1 / 64, sizes(), onlyOpen), []);
  assert.deepEqual(admit(84, sizes(), onlyOpen), [3]);
});

test("a preference is soft: admission continues after a skip, and widening can replace a member", () => {
  // 60ch: Open and More need 38ch. Preferred Follow would need 62ch and is
  // skipped; Other runs still fits at 52ch; Alert would need 71ch.
  assert.deepEqual(row(admit(60, sizes(), openAndFollow)), [0, 1]);
  // 62ch: Follow now fits, and takes the room Other runs had.
  assert.deepEqual(row(admit(62, sizes(), openAndFollow)), [0, 3]);
  // 76ch: Other runs is admitted again, in its authored place.
  assert.deepEqual(row(admit(76, sizes(), openAndFollow)), [0, 1, 3]);
  assert.deepEqual(row(admit(85, sizes(), openAndFollow)), [0, 1, 2, 3]);
});

test("nothing is guaranteed a place: a preferred member wider than the space waits behind More", () => {
  assert.deepEqual(admit(30, sizes(), onlyOpen), [0, 2, 3]);
  assert.deepEqual(admit(8, sizes(), onlyOpen), [0, 1, 2, 3]);
});

test("a group is one member, and a preference inside it is not the group's", () => {
  // Members: Open, Other runs, [Alert + Follow]. Follow's own mark is not
  // one of this row's marks, so the group is tried last.
  const marks = [true, false, false];
  assert.deepEqual(admit(85, grouped(), marks), []);
  assert.deepEqual(admit(84, grouped(), marks), [2]);
  // Marking the group itself is a different statement, and is honored.
  assert.deepEqual(admit(84, grouped(), [true, false, true]), [1]);
});

test("a label change at a fixed width changes the answer: Follow becomes Following at 86ch", () => {
  assert.equal(rowNeeds([0, 1, 2, 3], false, sizes(25)), 88);
  assert.deepEqual(admit(86, sizes(), onlyOpen), []);
  assert.deepEqual(admit(86, sizes(25), onlyOpen), [3]);
  assert.equal(rowNeeds([0, 1, 2], true, sizes(25)), 71);
});

test("a retained member keeps the row, and the others are admitted into what is left", () => {
  const behind = admit(86, sizes(25), onlyOpen, focusOn(3, "row"));
  // Following's 25ch and its gap come first; Open and Other runs fit beside
  // More in the remaining 59ch; Alert would need 71ch of it.
  assert.deepEqual(row(behind), [0, 1, 3]);
  assert.equal(rowNeeds([0, 1, 3], true, sizes(25)), 79);
});

test("the same width and the same member give two arrangements, by the surface it is retained on", () => {
  // Follow, 22ch, at 86ch: the width alone shows every member.
  assert.deepEqual(admit(86, sizes(), onlyOpen, focusOn(3, "row")), []);
  // Retained in the panel it stays, More stays for it, and the others are
  // tried beside More in all 86ch.
  assert.deepEqual(admit(86, sizes(), onlyOpen, focusOn(3, "panel")), [3]);
  // Released, both converge on the width answer.
  assert.deepEqual(admit(86, sizes(), onlyOpen), []);
});

test("a member retained in the panel stays while a later one returns around it", () => {
  const at = (offered: number) =>
    row(admit(offered, sizes(), onlyOpen, focusOn(2, "panel")));
  assert.deepEqual(at(60), [0, 1]);
  assert.deepEqual(at(71), [0, 1], "the width alone would return Alert here");
  assert.deepEqual(at(76), [0, 1, 3], "Follow returns; Alert stays");
  assert.deepEqual(at(100), [0, 1, 3]);
});

test("retention outranks a preference: a focused group can send preferred Open behind More", () => {
  // Members: Open and one outer group of Other runs with [Alert + Following].
  const nested: Requirements = {
    members: [28, 12 + 2 + 17 + 2 + 25],
    gap: 2,
    trigger: 8,
  };
  assert.equal(nested.members[1], 58);
  assert.deepEqual(admit(86, nested, [true, false]), [1]);
  // The group and More need 68ch; adding Open would need 98ch.
  assert.deepEqual(admit(86, nested, [true, false], focusOn(1, "row")), [0]);
});

test("a retained member that leaves no room still keeps the row, which then scrolls", () => {
  const onlyFollow = [false, false, false, true];
  assert.deepEqual(row(admit(33, sizes(), onlyFollow)), [3]);
  assert.deepEqual(row(admit(33, sizes(25), onlyFollow)), [1]);
  assert.deepEqual(
    row(admit(33, sizes(25), onlyFollow, focusOn(3, "row"))),
    [3],
  );
  assert.equal(rowNeeds([3], true, sizes(25)), 35);
});

test("a member that is not rendered takes no width and no gap, and is never chosen", () => {
  // Other runs is hidden. The other three and their two gaps need 71ch.
  const hidden: Requirements = { ...sizes(), members: [28, undefined, 17, 22] };
  assert.equal(rowNeeds([0, 2, 3], false, hidden), 71);
  assert.deepEqual(admit(71, hidden, onlyOpen), []);
  for (let offered = 4; offered <= 110; offered += 0.5)
    assert.ok(!admit(offered, hidden, onlyOpen).includes(1));
  // Retaining it means nothing: it cannot be in use.
  assert.deepEqual(admit(71, hidden, onlyOpen, focusOn(1, "panel")), []);
});

test("a rendered member with nothing in it needs no width and still takes its gap", () => {
  const empty: Requirements = { ...sizes(), members: [28, 0, 17, 22] };
  assert.equal(rowNeeds([0, 1, 2, 3], false, empty), 73);
  assert.deepEqual(admit(73, empty, onlyOpen), []);
  // One gap short of everything: the empty member is tried like any other.
  // Open, the empty member, Alert and More need 59ch; Follow would need 83ch.
  assert.deepEqual(admit(72, empty, onlyOpen), [3]);
  assert.equal(rowNeeds([0, 1, 2], true, empty), 59);
});

test("whatever is retained, authored order holds, the retained member stays, and a row that can fit does", () => {
  for (let bits = 0; bits < 16; bits++) {
    const marked = [0, 1, 2, 3].map((member) => Boolean(bits & (1 << member)));
    for (let offered = 4; offered <= 110; offered += 1.5) {
      const free = admit(offered, sizes(), marked);
      assert.deepEqual(
        free,
        free.toSorted((a, b) => a - b),
      );
      // The row the width alone chooses always fits, unless nothing does.
      assert.ok(
        rowNeeds(row(free), free.length > 0, sizes()) <= offered + 1 / 16 ||
          free.length === 4,
      );
      for (let member = 0; member < 4; member++)
        for (const on of ["row", "panel"] as const) {
          const behind = admit(offered, sizes(), marked, { member, on });
          assert.deepEqual(
            behind,
            behind.toSorted((a, b) => a - b),
          );
          assert.equal(behind.includes(member), on === "panel");
          // Retention is the width answer wherever the two agree.
          if (free.includes(member) === (on === "panel"))
            assert.deepEqual(behind, free);
          // Around a member kept in the row, the row fits whenever that
          // member and More fit by themselves.
          if (on === "row" && rowNeeds([member], true, sizes()) <= offered)
            assert.ok(
              rowNeeds(row(behind), behind.length > 0, sizes()) <=
                offered + 1 / 16,
              `${bits} ${member} ${offered}`,
            );
        }
    }
  }
});
