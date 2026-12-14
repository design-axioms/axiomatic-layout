import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  balancedOrphanFreeColumns,
  gridColumnsFor,
  parseMaxColumns,
} from "../packages/layout/internal/grid.ts";

describe("balancedOrphanFreeColumns", () => {
  it("produces expected orphan-free step-down sequences for N = 1..12", () => {
    const distinct = (n: number) => {
      const seen: number[] = [];
      for (let fit = n; fit >= 1; fit--) {
        const k = balancedOrphanFreeColumns(n, fit);
        if (seen.at(-1) !== k) seen.push(k);
      }
      return seen;
    };

    assert.deepEqual(distinct(1), [1]);
    assert.deepEqual(distinct(2), [2, 1]);
    assert.deepEqual(distinct(3), [3, 1]);
    assert.deepEqual(distinct(4), [4, 2, 1]);
    assert.deepEqual(distinct(5), [5, 3, 1]);
    assert.deepEqual(distinct(6), [6, 3, 2, 1]);
    assert.deepEqual(distinct(7), [7, 4, 1]);
    assert.deepEqual(distinct(8), [8, 4, 3, 2, 1]);
    assert.deepEqual(distinct(9), [9, 5, 3, 1]);
    assert.deepEqual(distinct(10), [10, 5, 4, 2, 1]);
    assert.deepEqual(distinct(11), [11, 6, 4, 3, 1]);
    assert.deepEqual(distinct(12), [12, 6, 4, 3, 2, 1]);
  });

  it("never produces a single-item orphan row and is strictly monotone in kFit (N = 1..200)", () => {
    for (let n = 1; n <= 200; n++) {
      let prev = 1;
      for (let fit = 1; fit <= n; fit++) {
        const k = balancedOrphanFreeColumns(n, fit);
        assert.ok(k >= 1 && k <= fit, `n=${n} fit=${fit} k=${k} out of range`);
        assert.ok(
          k >= prev,
          `n=${n} fit=${fit}: non-monotone drop from ${prev} to ${k}`,
        );
        if (k > 1) {
          assert.notEqual(
            n % k,
            1,
            `n=${n} fit=${fit} k=${k} produced a 1-item orphan row`,
          );
        }
        prev = k;
      }
    }
  });
});

describe("gridColumnsFor", () => {
  it("guards N = 0, N = 1, and zero widths without NaN", () => {
    assert.equal(gridColumnsFor(0, 100, 16, 800), 1);
    assert.equal(gridColumnsFor(1, 100, 16, 800), 1);
    assert.equal(gridColumnsFor(4, 0, 0, 0), 4);
    assert.equal(gridColumnsFor(4, 100, 16, 0), 1);
  });

  it("caps column counts at 12 to match primitives.css rules for N > 12", () => {
    for (let n = 13; n <= 24; n++) {
      const cols = gridColumnsFor(n, 50, 8, 5000);
      assert.ok(cols >= 1 && cols <= 12, `n=${n} cols=${cols} exceeded 12`);
      if (cols > 1) assert.notEqual(n % cols, 1, `n=${n} cols=${cols} orphan`);
    }
    assert.equal(gridColumnsFor(13, 50, 8, 5000), 7);
    assert.equal(gridColumnsFor(14, 50, 8, 5000), 7);
  });

  it("applies maxColumns cap before balancing", () => {
    assert.equal(gridColumnsFor(8, 100, 16, 2000, 4), 4);
    assert.equal(gridColumnsFor(6, 100, 16, 2000, 3), 3);
    assert.equal(gridColumnsFor(6, 100, 16, 2000, 2), 2);
    assert.equal(gridColumnsFor(4, 100, 16, 2000, 1), 1);
  });

  it("steps 4 items cleanly from 4 -> 2 -> 1 without 3+1", () => {
    // w = 100, gap = 16: 4 cols need 448, 3 cols need 332, 2 cols need 216
    assert.equal(gridColumnsFor(4, 100, 16, 448), 4);
    assert.equal(gridColumnsFor(4, 100, 16, 447), 2);
    assert.equal(gridColumnsFor(4, 100, 16, 350), 2);
    assert.equal(gridColumnsFor(4, 100, 16, 216), 2);
    assert.equal(gridColumnsFor(4, 100, 16, 215), 1);
  });

  it("scales tolerance per track for k >= 5", () => {
    // 6 * 100 + 5 * 16 = 680; 6 * (1/64) = 0.09375 < 6 * (1/16) = 0.375
    assert.equal(gridColumnsFor(6, 100, 16, 680 - 0.1), 6);
  });
});

describe("parseMaxColumns", () => {
  it("parses positive integers in 1..12 and rejects invalid values", () => {
    assert.equal(parseMaxColumns(null), undefined);
    assert.equal(parseMaxColumns(""), undefined);
    assert.equal(parseMaxColumns("3"), 3);
    assert.equal(parseMaxColumns("12"), 12);
    assert.throws(() => parseMaxColumns("0"));
    assert.throws(() => parseMaxColumns("13"));
    assert.throws(() => parseMaxColumns("-2"));
    assert.throws(() => parseMaxColumns("2.5"));
    assert.throws(() => parseMaxColumns("abc"));
  });
});
