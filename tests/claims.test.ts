// The shared ledger of what each registration relies on. The adapters'
// own tests cover how they use it; this covers which claims exclude which.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  claim,
  conflict,
  release,
  type Claimant,
  type Reliance,
} from "../packages/layout/internal/claims.ts";

const element = () => ({}) as Element;
const claimant = (name: string): Claimant => ({ name, remedy: "Release it" });
const every: Reliance[] = ["children", "place", "sealed", "within"];

test("two registrations cannot rely on the same thing about an element, except that it is not sealed", () => {
  const first = claimant("first"),
    second = claimant("second");
  for (const held of every)
    for (const wanted of every) {
      const box = element();
      claim(first, box, [held]);
      const refused = conflict(second, box, [wanted]);
      const expected =
        held === "sealed" ||
        wanted === "sealed" ||
        (held === wanted && held !== "within");
      assert.equal(refused !== undefined, expected, `${held} then ${wanted}`);
      if (refused) assert.deepEqual(refused, { holder: first, held: [held] });
    }
});

test("different aspects of one element can belong to different registrations", () => {
  const authored = claimant("a composition"),
    more = claimant("a row");
  const group = element();
  // One arranges what is inside it; the other places it.
  claim(authored, group, ["children"]);
  assert.equal(conflict(more, group, ["place"]), undefined);
  claim(more, group, ["place"]);
  assert.equal(conflict(authored, group, ["children"]), undefined);
  // A third cannot take either.
  const third = claimant("third");
  assert.equal(conflict(third, group, ["children"])?.holder, authored);
  assert.equal(conflict(third, group, ["place"])?.holder, more);
  assert.equal(conflict(third, group, ["children", "place"])?.holder, authored);
});

test("a registration never conflicts with itself, and a claim replaces its earlier one", () => {
  const owner = claimant("owner"),
    other = claimant("other");
  const box = element();
  claim(owner, box, ["sealed"]);
  assert.equal(conflict(owner, box, every), undefined);
  // The same element becomes a group in the same registration.
  claim(owner, box, ["children"]);
  assert.equal(conflict(other, box, ["place"]), undefined);
  assert.equal(conflict(other, box, ["children"])?.holder, owner);
});

test("asking changes nothing, and a release is complete and repeatable", () => {
  const owner = claimant("owner"),
    other = claimant("other");
  const box = element();
  assert.equal(conflict(owner, box, ["sealed"]), undefined);
  assert.equal(conflict(other, box, ["sealed"]), undefined, "not yet claimed");
  claim(owner, box, ["children", "place"]);
  claim(other, box, ["within"]);
  release(owner, box);
  release(owner, box);
  assert.equal(conflict(claimant("third"), box, ["children"]), undefined);
  assert.equal(conflict(owner, box, ["sealed"])?.holder, other);
  release(other, box);
  release(other, element());
  assert.equal(conflict(owner, box, ["sealed"]), undefined);
});
